import { Chess } from "chess.js";
import {
  ChessResult,
  ChessStatus,
  GameType,
  RaceStatus,
  UserStatus
} from "@prisma/client";
import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";
import { grantAchievements } from "../social/progression.js";
import type { CreateRaceInput } from "./game.validation.js";

const STARTING_FEN = new Chess().fen();

function isPrismaUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function normalizeRaceError(error: unknown, fallback: string): never {
  if (isPrismaUniqueViolation(error)) {
    throw new ApiError(409, "RACE_CONFLICT", fallback);
  }
  throw error;
}

async function activeVehicle(gameType: GameType, vehicleId: string): Promise<void> {
  const vehicle = gameType === GameType.CAR_RACING
    ? await prisma.car.findFirst({ where: { id: vehicleId, isActive: true }, select: { id: true } })
    : await prisma.bike.findFirst({ where: { id: vehicleId, isActive: true }, select: { id: true } });
  if (!vehicle) {
    throw new ApiError(404, "VEHICLE_NOT_FOUND", "An active vehicle was not found");
  }
}

export async function listVehicles(gameType: GameType) {
  return gameType === GameType.CAR_RACING
    ? prisma.car.findMany({ where: { isActive: true }, orderBy: { name: "asc" } })
    : prisma.bike.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
}

export async function listTracks(gameType: GameType) {
  return prisma.track.findMany({
    where: { isActive: true, gameTypes: { has: gameType } },
    orderBy: { name: "asc" }
  });
}

export async function listRaces(gameType?: GameType) {
  return prisma.race.findMany({
    where: {
      status: { in: [RaceStatus.WAITING, RaceStatus.IN_PROGRESS] },
      ...(gameType ? { gameType } : {})
    },
    include: {
      host: { select: { id: true, username: true } },
      track: { select: { id: true, name: true, distanceM: true, checkpoints: true } },
      players: { include: { user: { select: { id: true, username: true } } } }
    },
    orderBy: { createdAt: "desc" },
    take: 50
  });
}

export async function createRace(userId: string, input: CreateRaceInput) {
  const gameType = input.gameType as GameType;
  const track = await prisma.track.findFirst({
    where: { id: input.trackId, isActive: true, gameTypes: { has: gameType } },
    select: { id: true }
  });
  if (!track) {
    throw new ApiError(404, "TRACK_NOT_FOUND", "An active track for this game was not found");
  }
  await activeVehicle(gameType, input.vehicleId);

  return prisma.$transaction(async (transaction) => {
    const race = await transaction.race.create({
      data: {
        gameType,
        hostId: userId,
        trackId: track.id,
        maxPlayers: input.maxPlayers
      }
    });
    await transaction.racePlayer.create({
      data: {
        raceId: race.id,
        userId,
        ...(gameType === GameType.CAR_RACING
          ? { carId: input.vehicleId }
          : { bikeId: input.vehicleId })
      }
    });
    return race;
  });
}

export async function joinRace(raceId: string, userId: string, vehicleId: string) {
  const race = await prisma.race.findUnique({
    where: { id: raceId },
    include: { _count: { select: { players: true } } }
  });
  if (!race) throw new ApiError(404, "RACE_NOT_FOUND", "Race was not found");
  if (race.status !== RaceStatus.WAITING) {
    throw new ApiError(409, "RACE_NOT_JOINABLE", "Race is no longer waiting for players");
  }
  if (race._count.players >= race.maxPlayers) {
    throw new ApiError(409, "RACE_FULL", "Race has reached its player limit");
  }
  await activeVehicle(race.gameType, vehicleId);

  try {
    return await prisma.racePlayer.create({
      data: {
        raceId,
        userId,
        ...(race.gameType === GameType.CAR_RACING ? { carId: vehicleId } : { bikeId: vehicleId })
      },
      include: { user: { select: { id: true, username: true } } }
    });
  } catch (error) {
    normalizeRaceError(error, "Player already joined this race or the race changed");
  }
}

export async function startRace(raceId: string, hostId: string) {
  const race = await prisma.race.findUnique({
    where: { id: raceId },
    include: { _count: { select: { players: true } } }
  });
  if (!race) throw new ApiError(404, "RACE_NOT_FOUND", "Race was not found");
  if (race.hostId !== hostId) throw new ApiError(403, "RACE_HOST_REQUIRED", "Only the race host can start it");
  if (race.status !== RaceStatus.WAITING || race._count.players < 1) {
    throw new ApiError(409, "RACE_NOT_STARTABLE", "Race cannot be started in its current state");
  }
  const startedAt = new Date();
  const result = await prisma.race.updateMany({
    where: { id: raceId, hostId, status: RaceStatus.WAITING },
    data: { status: RaceStatus.IN_PROGRESS, startedAt }
  });
  if (result.count !== 1) throw new ApiError(409, "RACE_CONFLICT", "Race changed while starting");
  return prisma.race.findUniqueOrThrow({
    where: { id: raceId },
    include: { track: true, players: { include: { user: { select: { id: true, username: true } } } } }
  });
}

export async function advanceRaceCheckpoint(
  raceId: string,
  userId: string,
  checkpoint: number
) {
  const [race, player] = await Promise.all([
    prisma.race.findUnique({ where: { id: raceId }, include: { track: { select: { checkpoints: true } } } }),
    prisma.racePlayer.findUnique({ where: { raceId_userId: { raceId, userId } } })
  ]);
  if (!race) throw new ApiError(404, "RACE_NOT_FOUND", "Race was not found");
  if (race.status !== RaceStatus.IN_PROGRESS || !race.startedAt) {
    throw new ApiError(409, "RACE_NOT_IN_PROGRESS", "Race is not in progress");
  }
  if (!player) throw new ApiError(403, "RACE_PLAYER_REQUIRED", "Join this race before playing");
  const checkpointList = Array.isArray(race.track.checkpoints) ? race.track.checkpoints : [];
  if (checkpointList.length === 0) {
    throw new ApiError(409, "TRACK_HAS_NO_CHECKPOINTS", "Track has no configured checkpoints");
  }
  if (checkpoint !== player.checkpoint + 1 || checkpoint > checkpointList.length) {
    throw new ApiError(409, "CHECKPOINT_OUT_OF_ORDER", "Checkpoints must be reached in order");
  }

  const updated = await prisma.racePlayer.updateMany({
    where: { id: player.id, checkpoint: player.checkpoint },
    data: { checkpoint }
  });
  if (updated.count !== 1) throw new ApiError(409, "RACE_PROGRESS_CONFLICT", "Race progress changed");
  return { raceId, checkpoint, totalCheckpoints: checkpointList.length };
}

export async function finishRace(raceId: string, userId: string) {
  const [race, player, previousResult] = await Promise.all([
    prisma.race.findUnique({
      where: { id: raceId },
      include: { track: { select: { checkpoints: true } }, _count: { select: { players: true } } }
    }),
    prisma.racePlayer.findUnique({ where: { raceId_userId: { raceId, userId } } }),
    prisma.raceResult.findUnique({ where: { raceId_userId: { raceId, userId } }, select: { id: true } })
  ]);
  if (!race) throw new ApiError(404, "RACE_NOT_FOUND", "Race was not found");
  if (!player) throw new ApiError(403, "RACE_PLAYER_REQUIRED", "Join this race before playing");
  if (previousResult) throw new ApiError(409, "RACE_ALREADY_FINISHED", "Player already finished this race");
  if (race.status !== RaceStatus.IN_PROGRESS || !race.startedAt) {
    throw new ApiError(409, "RACE_NOT_IN_PROGRESS", "Race is not in progress");
  }
  const checkpointCount = Array.isArray(race.track.checkpoints) ? race.track.checkpoints.length : 0;
  if (checkpointCount === 0 || player.checkpoint < checkpointCount) {
    throw new ApiError(409, "RACE_INCOMPLETE", "Reach every track checkpoint before finishing");
  }

  const finishTimeMs = Math.max(1, Date.now() - race.startedAt.getTime());
  try {
    return await prisma.$transaction(async (transaction) => {
      const placement = await transaction.raceResult.count({ where: { raceId } }) + 1;
      const score = Math.max(100, 1000 - (placement - 1) * 100);
      const result = await transaction.raceResult.create({
        data: { raceId, userId, placement, finishTimeMs, score }
      });
      await transaction.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          xp: BigInt(score),
          totalMatches: 1,
          ...(placement === 1 ? { totalWins: 1 } : {})
        },
        update: {
          xp: { increment: BigInt(score) },
          totalMatches: { increment: 1 },
          ...(placement === 1 ? { totalWins: { increment: 1 } } : {})
        }
      });
      await grantAchievements(
        transaction,
        userId,
        placement === 1 ? ["FIRST_RACE", "FIRST_RACE_WIN"] : ["FIRST_RACE"]
      );
      const finishedCount = await transaction.raceResult.count({ where: { raceId } });
      if (finishedCount >= race._count.players) {
        await transaction.race.updateMany({
          where: { id: raceId, status: RaceStatus.IN_PROGRESS },
          data: { status: RaceStatus.COMPLETED, finishedAt: new Date() }
        });
      }
      return result;
    });
  } catch (error) {
    normalizeRaceError(error, "Race result conflicts with an existing result");
  }
}

export async function createChessMatch(userId: string) {
  return prisma.chessMatch.create({
    data: {
      whitePlayerId: userId,
      fen: STARTING_FEN,
      whiteTimeMs: 600_000,
      blackTimeMs: 600_000
    }
  });
}

export async function listWaitingChessMatches() {
  return prisma.chessMatch.findMany({
    where: { status: ChessStatus.WAITING, blackPlayerId: null },
    include: { whitePlayer: { select: { id: true, username: true } } },
    orderBy: { createdAt: "asc" },
    take: 50
  });
}

export async function joinChessMatch(matchId: string, userId: string) {
  const match = await prisma.chessMatch.findUnique({ where: { id: matchId } });
  if (!match) throw new ApiError(404, "CHESS_MATCH_NOT_FOUND", "Chess match was not found");
  if (match.whitePlayerId === userId) throw new ApiError(409, "CHESS_SELF_JOIN", "You cannot join your own match");
  const updated = await prisma.chessMatch.updateMany({
    where: { id: matchId, status: ChessStatus.WAITING, blackPlayerId: null },
    data: { blackPlayerId: userId, status: ChessStatus.IN_PROGRESS, startedAt: new Date(), turnStartedAt: new Date() }
  });
  if (updated.count !== 1) throw new ApiError(409, "CHESS_MATCH_NOT_JOINABLE", "Match is no longer available");
  return prisma.chessMatch.findUniqueOrThrow({
    where: { id: matchId },
    include: { whitePlayer: { select: { id: true, username: true } }, blackPlayer: { select: { id: true, username: true } } }
  });
}

export async function playChessMove(
  matchId: string,
  userId: string,
  moveInput: { from: string; to: string; promotion?: "q" | "r" | "b" | "n" }
) {
  const match = await prisma.chessMatch.findUnique({
    where: { id: matchId },
    include: { moves: { orderBy: { ply: "asc" } } }
  });
  if (!match) throw new ApiError(404, "CHESS_MATCH_NOT_FOUND", "Chess match was not found");
  const whitePlayerId = match.whitePlayerId;
  const blackPlayerId = match.blackPlayerId;
  if (match.status !== ChessStatus.IN_PROGRESS || !blackPlayerId || !whitePlayerId) {
    throw new ApiError(409, "CHESS_MATCH_NOT_IN_PROGRESS", "Chess match is not in progress");
  }
  const game = new Chess();
  try {
    for (const previousMove of match.moves) {
      game.move({
        from: previousMove.from,
        to: previousMove.to,
        ...(previousMove.promotion ? { promotion: previousMove.promotion } : {})
      });
    }
  } catch {
    throw new ApiError(500, "CHESS_STATE_INVALID", "Stored chess moves are inconsistent");
  }
  if (game.fen() !== match.fen) {
    throw new ApiError(409, "CHESS_STATE_CONFLICT", "Chess match state changed; reload before moving");
  }
  const expectedPlayerId = game.turn() === "w" ? whitePlayerId : blackPlayerId;
  if (expectedPlayerId !== userId) throw new ApiError(403, "CHESS_TURN_DENIED", "It is not your turn");

  let playedMove;
  try {
    playedMove = game.move({
      from: moveInput.from,
      to: moveInput.to,
      ...(moveInput.promotion ? { promotion: moveInput.promotion } : {})
    });
  } catch {
    throw new ApiError(400, "ILLEGAL_CHESS_MOVE", "The requested chess move is illegal");
  }
  if (!playedMove) throw new ApiError(400, "ILLEGAL_CHESS_MOVE", "The requested chess move is illegal");

  const finished = game.isGameOver();
  const result = finished
    ? game.isDraw()
      ? ChessResult.DRAW
      : game.turn() === "w"
        ? ChessResult.BLACK_WIN
        : ChessResult.WHITE_WIN
    : null;
  const now = new Date();

  try {
    return await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.chessMatch.updateMany({
        where: { id: matchId, status: ChessStatus.IN_PROGRESS, fen: match.fen },
        data: {
          fen: game.fen(),
          pgn: game.pgn(),
          turnStartedAt: now,
          ...(finished ? { status: ChessStatus.COMPLETED, result, finishedAt: now } : {})
        }
      });
      if (claimed.count !== 1) {
        throw new ApiError(409, "CHESS_MOVE_CONFLICT", "Match changed while submitting the move");
      }
      const move = await transaction.chessMove.create({
        data: {
          matchId,
          playerId: userId,
          ply: match.moves.length + 1,
          san: playedMove.san,
          from: playedMove.from,
          to: playedMove.to,
          promotion: playedMove.promotion ?? null,
          fenAfter: game.fen()
        }
      });

      if (finished && result) {
        const winnerId = result === ChessResult.WHITE_WIN ? whitePlayerId : result === ChessResult.BLACK_WIN ? blackPlayerId : null;
        const loserId = winnerId === whitePlayerId ? blackPlayerId : winnerId === blackPlayerId ? whitePlayerId : null;
        const whiteDelta = result === ChessResult.WHITE_WIN ? 16 : result === ChessResult.BLACK_WIN ? -16 : 0;
        const blackDelta = result === ChessResult.BLACK_WIN ? 16 : result === ChessResult.WHITE_WIN ? -16 : 0;
        const ratingUpdates = [
          transaction.chessRating.upsert({
            where: { userId: whitePlayerId },
            create: { userId: whitePlayerId, rating: 1200 + whiteDelta, gamesPlayed: 1 },
            update: {
              ...(whiteDelta !== 0 ? { rating: { increment: whiteDelta } } : {}),
              gamesPlayed: { increment: 1 }
            }
          }),
          transaction.chessRating.upsert({
            where: { userId: blackPlayerId },
            create: { userId: blackPlayerId, rating: 1200 + blackDelta, gamesPlayed: 1 },
            update: {
              ...(blackDelta !== 0 ? { rating: { increment: blackDelta } } : {}),
              gamesPlayed: { increment: 1 }
            }
          }),
          transaction.userProfile.upsert({
            where: { userId: whitePlayerId },
            create: {
              userId: whitePlayerId,
              totalMatches: 1,
              ...(winnerId === whitePlayerId ? { totalWins: 1 } : {}),
              ...(loserId === whitePlayerId ? { totalLosses: 1 } : {})
            },
            update: {
              totalMatches: { increment: 1 },
              ...(winnerId === whitePlayerId ? { totalWins: { increment: 1 } } : {}),
              ...(loserId === whitePlayerId ? { totalLosses: { increment: 1 } } : {})
            }
          }),
          transaction.userProfile.upsert({
            where: { userId: blackPlayerId },
            create: {
              userId: blackPlayerId,
              totalMatches: 1,
              ...(winnerId === blackPlayerId ? { totalWins: 1 } : {}),
              ...(loserId === blackPlayerId ? { totalLosses: 1 } : {})
            },
            update: {
              totalMatches: { increment: 1 },
              ...(winnerId === blackPlayerId ? { totalWins: { increment: 1 } } : {}),
              ...(loserId === blackPlayerId ? { totalLosses: { increment: 1 } } : {})
            }
          })
        ];
        await Promise.all(ratingUpdates);
        await Promise.all([
          grantAchievements(transaction, whitePlayerId, ["FIRST_CHESS_GAME"]),
          grantAchievements(transaction, blackPlayerId, ["FIRST_CHESS_GAME"]),
          ...(winnerId ? [grantAchievements(transaction, winnerId, ["FIRST_CHESS_WIN"])] : [])
        ]);
      }
      return { move, fen: game.fen(), pgn: game.pgn(), status: finished ? ChessStatus.COMPLETED : ChessStatus.IN_PROGRESS, result };
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    normalizeRaceError(error, "Chess match changed while submitting the move");
  }
}

export async function getChessMatch(matchId: string) {
  const match = await prisma.chessMatch.findUnique({
    where: { id: matchId },
    include: {
      whitePlayer: { select: { id: true, username: true } },
      blackPlayer: { select: { id: true, username: true } },
      moves: { orderBy: { ply: "asc" } }
    }
  });
  if (!match) throw new ApiError(404, "CHESS_MATCH_NOT_FOUND", "Chess match was not found");
  return match;
}

export async function ensureActivePlayer(userId: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { id: userId, status: UserStatus.ACTIVE },
    select: { id: true }
  });
  if (!user) throw new ApiError(403, "ACTIVE_PLAYER_REQUIRED", "An active player account is required");
}
