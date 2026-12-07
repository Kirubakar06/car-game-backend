import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email().max(320).transform((value) => value.trim().toLowerCase()),
  password: z.string().min(1).max(128)
}).strict();

export const refreshTokenSchema = z.object({
  refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/)
}).strict();

export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
