import { z } from "zod";

export const racingGameTypeSchema = z.enum(["CAR_RACING", "BIKE_RACING"]);

export const createRaceSchema = z.object({
  gameType: racingGameTypeSchema,
  trackId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  maxPlayers: z.number().int().min(1).max(16).default(8)
}).strict();

export const joinRaceSchema = z.object({
  vehicleId: z.string().uuid()
}).strict();

export const raceListQuerySchema = z.object({
  gameType: racingGameTypeSchema.optional()
}).strict();

export const raceIdSchema = z.string().uuid();

export const advanceCheckpointSchema = z.object({
  checkpoint: z.number().int().min(1)
}).strict();

export const chessMoveSchema = z.object({
  from: z.string().regex(/^[a-h][1-8]$/),
  to: z.string().regex(/^[a-h][1-8]$/),
  promotion: z.enum(["q", "r", "b", "n"]).optional()
}).strict();

export type CreateRaceInput = z.infer<typeof createRaceSchema>;
