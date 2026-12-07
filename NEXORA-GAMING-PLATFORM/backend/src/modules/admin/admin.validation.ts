import { GameType, RewardType, UserStatus } from "@prisma/client";
import { z } from "zod";

export const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(100).optional(),
  status: z.nativeEnum(UserStatus).optional()
}).strict();

export const userStatusSchema = z.object({
  status: z.enum([UserStatus.ACTIVE, UserStatus.SUSPENDED])
}).strict();

export const carInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.string().trim().min(1).max(40),
  speed: z.number().int().min(1).max(1000),
  acceleration: z.number().int().min(1).max(1000),
  handling: z.number().int().min(1).max(1000),
  braking: z.number().int().min(1).max(1000)
}).strict();

export const bikeInputSchema = carInputSchema;

export const trackInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  gameTypes: z.array(z.nativeEnum(GameType)).min(1).max(3),
  distanceM: z.number().int().min(100).max(100_000),
  checkpoints: z.array(z.string().trim().min(1).max(64)).min(1).max(64)
}).strict().refine((value) => new Set(value.gameTypes).size === value.gameTypes.length, "Game types must be unique");

export const activeStateSchema = z.object({ isActive: z.boolean() }).strict();

export const achievementInputSchema = z.object({
  code: z.string().trim().regex(/^[A-Z0-9_]{2,64}$/),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(500),
  xpReward: z.number().int().min(0).max(1_000_000).default(0),
  isActive: z.boolean().default(true)
}).strict();

export const rewardInputSchema = z.object({
  code: z.string().trim().regex(/^[A-Z0-9_]{2,64}$/),
  name: z.string().trim().min(1).max(100),
  type: z.nativeEnum(RewardType),
  amount: z.number().int().min(0).max(1_000_000),
  isActive: z.boolean().default(true)
}).strict();

export const adminIdSchema = z.string().uuid();
