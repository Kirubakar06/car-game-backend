import { z } from "zod";

const allowedScopes = [
  "games:read",
  "races:write",
  "chess:play",
  "profile:read"
] as const;

const futureDate = z.string().datetime().transform((value) => new Date(value))
  .refine((value) => value.getTime() > Date.now(), "Expiration must be in the future");
const ipAddress = z.ipv4().or(z.ipv6());

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(allowedScopes)).min(1).max(allowedScopes.length),
  expiresAt: futureDate.nullable().optional(),
  ipAllowlist: z.array(ipAddress).max(32).default([]),
  rateLimitPerMinute: z.number().int().min(1).max(600)
}).strict();

export const updateApiKeySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  scopes: z.array(z.enum(allowedScopes)).min(1).max(allowedScopes.length).optional(),
  expiresAt: futureDate.nullable().optional(),
  ipAllowlist: z.array(ipAddress).max(32).optional(),
  rateLimitPerMinute: z.number().int().min(1).max(600).optional()
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field must be provided");

export const apiKeyIdSchema = z.string().uuid();

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
export type UpdateApiKeyInput = z.infer<typeof updateApiKeySchema>;
