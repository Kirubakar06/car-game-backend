import type { RequestHandler } from "express";
import { GameType } from "@prisma/client";
import { ApiError } from "../../utils/ApiError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import {
  advanceCheckpointSchema,
  chessMoveSchema,
  createRaceSchema,
  joinRaceSchema,
  raceIdSchema,
  raceListQuerySchema
} from "./game.validation.js";
import * as games from "./game.service.js";

function authenticatedUserId(userId: string | undefined): string {
  if (!userId) throw new ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return userId;
}

function parseGameType(value: string): GameType {
  if (value !== GameType.CAR_RACING && value !== GameType.BIKE_RACING) {
    throw new ApiError(400, "INVALID_GAME_TYPE", "A car or bike racing game type is required");
  }
  return value;
}

function parseId(value: unknown): string {
  return raceIdSchema.parse(value);
}

export const listCarsController: RequestHandler = async (_request, response) => {
  sendSuccess(response, "Cars retrieved", await games.listVehicles(GameType.CAR_RACING));
};

export const listBikesController: RequestHandler = async (_request, response) => {
  sendSuccess(response, "Bikes retrieved", await games.listVehicles(GameType.BIKE_RACING));
};

export const listTracksController: RequestHandler = async (request, response) => {
  const gameType = parseGameType(String(request.query.gameType ?? ""));
  sendSuccess(response, "Tracks retrieved", await games.listTracks(gameType));
};

export const listRacesController: RequestHandler = async (request, response) => {
  const query = raceListQuerySchema.parse(request.query);
  sendSuccess(response, "Races retrieved", await games.listRaces(query.gameType as GameType | undefined));
};

export const createRaceController: RequestHandler = async (request, response) => {
  const input = createRaceSchema.parse(request.body);
  const race = await games.createRace(authenticatedUserId(request.auth?.userId), input);
  sendSuccess(response, "Race created", race, 201);
};

export const joinRaceController: RequestHandler = async (request, response) => {
  const input = joinRaceSchema.parse(request.body);
  const player = await games.joinRace(
    parseId(request.params.id),
    authenticatedUserId(request.auth?.userId),
    input.vehicleId
  );
  sendSuccess(response, "Joined race", player, 201);
};

export const startRaceController: RequestHandler = async (request, response) => {
  const race = await games.startRace(parseId(request.params.id), authenticatedUserId(request.auth?.userId));
  sendSuccess(response, "Race started", race);
};

export const advanceCheckpointController: RequestHandler = async (request, response) => {
  const input = advanceCheckpointSchema.parse(request.body);
  const progress = await games.advanceRaceCheckpoint(
    parseId(request.params.id),
    authenticatedUserId(request.auth?.userId),
    input.checkpoint
  );
  sendSuccess(response, "Checkpoint recorded", progress);
};

export const finishRaceController: RequestHandler = async (request, response) => {
  const result = await games.finishRace(
    parseId(request.params.id),
    authenticatedUserId(request.auth?.userId)
  );
  sendSuccess(response, "Race result recorded", result);
};

export const listChessMatchesController: RequestHandler = async (_request, response) => {
  sendSuccess(response, "Waiting chess matches retrieved", await games.listWaitingChessMatches());
};

export const createChessMatchController: RequestHandler = async (request, response) => {
  const match = await games.createChessMatch(authenticatedUserId(request.auth?.userId));
  sendSuccess(response, "Chess match created", match, 201);
};

export const joinChessMatchController: RequestHandler = async (request, response) => {
  const match = await games.joinChessMatch(
    parseId(request.params.id),
    authenticatedUserId(request.auth?.userId)
  );
  sendSuccess(response, "Joined chess match", match);
};

export const getChessMatchController: RequestHandler = async (request, response) => {
  const match = await games.getChessMatch(parseId(request.params.id));
  sendSuccess(response, "Chess match retrieved", match);
};

export const playChessMoveController: RequestHandler = async (request, response) => {
  const input = chessMoveSchema.parse(request.body);
  const result = await games.playChessMove(
    parseId(request.params.id),
    authenticatedUserId(request.auth?.userId),
    {
      from: input.from,
      to: input.to,
      ...(input.promotion ? { promotion: input.promotion } : {})
    }
  );
  sendSuccess(response, "Chess move accepted", result);
};
