import { GameType, LeaderboardPeriod } from "@prisma/client";
import { z } from "zod";

export const leaderboardQuerySchema = z.object({
  period: z.nativeEnum(LeaderboardPeriod).default(LeaderboardPeriod.ALL_TIME)
}).strict();

export const leaderboardGameTypeSchema = z.nativeEnum(GameType);

export const friendRequestSchema = z.object({
  username: z.string().trim().min(3).max(32)
}).strict();

export const socialIdSchema = z.string().uuid();

export const notificationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25)
}).strict();
