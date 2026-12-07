import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";
import type { CreateApiKeyInput, UpdateApiKeyInput } from "./apiKey.validation.js";
import { apiKeyPrefix, generateApiKey, hashApiKey } from "./apiKey.crypto.js";

const safeApiKeySelect = {
  id: true,
  userId: true,
  name: true,
  keyPrefix: true,
  scopes: true,
  ipAllowlist: true,
  rateLimitPerMinute: true,
  expiresAt: true,
  revokedAt: true,
  lastUsedAt: true,
  usageCount: true,
  createdAt: true,
  updatedAt: true
} as const;

function toSafeApiKey<T extends { usageCount: bigint }>(key: T) {
  return { ...key, usageCount: key.usageCount.toString() };
}

export async function createApiKey(userId: string, input: CreateApiKeyInput) {
  const rawKey = generateApiKey();
  const key = await prisma.apiKey.create({
    data: {
      userId,
      name: input.name,
      keyPrefix: apiKeyPrefix(rawKey),
      keyHash: hashApiKey(rawKey),
      scopes: input.scopes,
      ipAllowlist: input.ipAllowlist,
      rateLimitPerMinute: input.rateLimitPerMinute,
      ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {})
    },
    select: safeApiKeySelect
  });
  return { apiKey: rawKey, record: toSafeApiKey(key) };
}

export async function listApiKeys(userId: string) {
  const keys = await prisma.apiKey.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: safeApiKeySelect
  });
  return keys.map(toSafeApiKey);
}

export async function getApiKey(userId: string, id: string) {
  const key = await prisma.apiKey.findFirst({
    where: { id, userId },
    select: safeApiKeySelect
  });
  if (!key) throw new ApiError(404, "API_KEY_NOT_FOUND", "API key was not found");
  return toSafeApiKey(key);
}

export async function updateApiKey(userId: string, id: string, input: UpdateApiKeyInput) {
  const current = await prisma.apiKey.findFirst({ where: { id, userId } });
  if (!current) throw new ApiError(404, "API_KEY_NOT_FOUND", "API key was not found");
  if (current.revokedAt) throw new ApiError(409, "API_KEY_REVOKED", "A revoked API key cannot be changed");

  const data = {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.scopes !== undefined ? { scopes: input.scopes } : {}),
    ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
    ...(input.ipAllowlist !== undefined ? { ipAllowlist: input.ipAllowlist } : {}),
    ...(input.rateLimitPerMinute !== undefined
      ? { rateLimitPerMinute: input.rateLimitPerMinute }
      : {})
  };
  const key = await prisma.apiKey.update({
    where: { id },
    data,
    select: safeApiKeySelect
  });
  return toSafeApiKey(key);
}

export async function revokeApiKey(userId: string, id: string) {
  const result = await prisma.apiKey.updateMany({
    where: { id, userId, revokedAt: null },
    data: { revokedAt: new Date() }
  });
  if (result.count === 0) {
    const exists = await prisma.apiKey.findFirst({ where: { id, userId }, select: { id: true } });
    if (!exists) throw new ApiError(404, "API_KEY_NOT_FOUND", "API key was not found");
    throw new ApiError(409, "API_KEY_REVOKED", "API key is already revoked");
  }
}

export async function rotateApiKey(userId: string, id: string) {
  return prisma.$transaction(async (transaction) => {
    const current = await transaction.apiKey.findFirst({ where: { id, userId } });
    if (!current) throw new ApiError(404, "API_KEY_NOT_FOUND", "API key was not found");
    if (current.revokedAt) throw new ApiError(409, "API_KEY_REVOKED", "A revoked API key cannot be rotated");

    const revoked = await transaction.apiKey.updateMany({
      where: { id, userId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    if (revoked.count !== 1) {
      throw new ApiError(409, "API_KEY_ROTATION_CONFLICT", "API key changed during rotation");
    }

    const rawKey = generateApiKey();
    const replacement = await transaction.apiKey.create({
      data: {
        userId,
        name: current.name,
        keyPrefix: apiKeyPrefix(rawKey),
        keyHash: hashApiKey(rawKey),
        scopes: current.scopes,
        ipAllowlist: current.ipAllowlist,
        rateLimitPerMinute: current.rateLimitPerMinute,
        expiresAt: current.expiresAt
      },
      select: safeApiKeySelect
    });
    return { apiKey: rawKey, record: toSafeApiKey(replacement) };
  });
}
