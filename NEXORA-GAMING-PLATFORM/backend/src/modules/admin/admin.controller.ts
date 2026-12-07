import type { RequestHandler } from "express";
import { UserRole } from "@prisma/client";
import { ApiError } from "../../utils/ApiError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as admin from "./admin.service.js";
import {
  activeStateSchema,
  achievementInputSchema,
  adminIdSchema,
  bikeInputSchema,
  carInputSchema,
  rewardInputSchema,
  trackInputSchema,
  userListQuerySchema,
  userStatusSchema
} from "./admin.validation.js";

function auth(request: Parameters<RequestHandler>[0]) {
  if (!request.auth) throw new ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return request.auth;
}

function id(value: unknown): string {
  return adminIdSchema.parse(value);
}

export const listUsersController: RequestHandler = async (request, response) => {
  sendSuccess(response, "Users retrieved", await admin.listUsers(userListQuerySchema.parse(request.query)));
};

export const changeUserStatusController: RequestHandler = async (request, response) => {
  const current = auth(request);
  const data = await admin.changeUserStatus(
    id(request.params.id),
    current.userId,
    current.role,
    userStatusSchema.parse(request.body),
    request.ip
  );
  sendSuccess(response, "User status updated", data);
};

export const createCarController: RequestHandler = async (request, response) =>
  sendSuccess(response, "Car created", await admin.createCar(carInputSchema.parse(request.body)), 201);

export const createBikeController: RequestHandler = async (request, response) =>
  sendSuccess(response, "Bike created", await admin.createBike(bikeInputSchema.parse(request.body)), 201);

export const createTrackController: RequestHandler = async (request, response) =>
  sendSuccess(response, "Track created", await admin.createTrack(trackInputSchema.parse(request.body)), 201);

export const setCarActiveController: RequestHandler = async (request, response) => {
  const body = activeStateSchema.parse(request.body);
  sendSuccess(response, "Car status updated", await admin.setCarActive(id(request.params.id), body.isActive));
};

export const setBikeActiveController: RequestHandler = async (request, response) => {
  const body = activeStateSchema.parse(request.body);
  sendSuccess(response, "Bike status updated", await admin.setBikeActive(id(request.params.id), body.isActive));
};

export const setTrackActiveController: RequestHandler = async (request, response) => {
  const body = activeStateSchema.parse(request.body);
  sendSuccess(response, "Track status updated", await admin.setTrackActive(id(request.params.id), body.isActive));
};

export const createAchievementController: RequestHandler = async (request, response) =>
  sendSuccess(response, "Achievement created", await admin.createAchievement(achievementInputSchema.parse(request.body)), 201);

export const setAchievementActiveController: RequestHandler = async (request, response) => {
  const body = activeStateSchema.parse(request.body);
  sendSuccess(response, "Achievement status updated", await admin.setAchievementActive(id(request.params.id), body.isActive));
};

export const createRewardController: RequestHandler = async (request, response) =>
  sendSuccess(response, "Reward created", await admin.createReward(rewardInputSchema.parse(request.body)), 201);

export const setRewardActiveController: RequestHandler = async (request, response) => {
  const body = activeStateSchema.parse(request.body);
  sendSuccess(response, "Reward status updated", await admin.setRewardActive(id(request.params.id), body.isActive));
};

