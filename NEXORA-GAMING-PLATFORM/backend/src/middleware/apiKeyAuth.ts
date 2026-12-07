import type { RequestHandler } from "express";
import { UserStatus } from "@prisma/client";
import { prisma } from "../config/database.js";
import { redis } from "../config/redis.js";
import { logger } from "../config/logger.js";
import { ApiError } from "../utils/ApiError.js";
import { sendError } from "../utils/apiResponse.js";
import { apiKeyMatches, hashApiKey } from "../modules/api-keys/apiKey.crypto.js";

const incrementWindowScript = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
end
return count
`;

export const apiKeyAuth: RequestHandler = async (request, response, next) => {
  const rawKey = request.header("x-api-key");
  if (!rawKey || rawKey.length > 128 || !rawKey.startsWith("nexora_live_")) {
    sendError(response, "A valid API key is required", "API_KEY_INVALID", 401);
    return;
  }

  const key = await prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(rawKey) },
    include: { user: { select: { id: true, role: true, status: true } } }
  });
  const now = new Date();
  if (
    !key ||
    !apiKeyMatches(rawKey, key.keyHash) ||
    key.revokedAt ||
    (key.expiresAt && key.expiresAt <= now) ||
    key.user.status !== UserStatus.ACTIVE
  ) {
    sendError(response, "A valid API key is required", "API_KEY_INVALID", 401);
    return;
  }

  const requestIp = request.ip ?? request.socket.remoteAddress ?? "";
  if (key.ipAllowlist.length > 0 && !key.ipAllowlist.includes(requestIp)) {
    sendError(response, "This API key is not allowed from this IP address", "API_KEY_IP_DENIED", 403);
    return;
  }

  if (!redis) {
    sendError(response, "API key rate limiting is unavailable", "RATE_LIMITER_UNAVAILABLE", 503);
    return;
  }

  try {
    if (redis.status === "wait") await redis.connect();
    const minuteBucket = Math.floor(now.getTime() / 60_000);
    const rateKey = `nexora:api-key-rate:${key.id}:${minuteBucket}`;
    const usage = Number(await redis.eval(incrementWindowScript, 1, rateKey, 120));
    if (usage > key.rateLimitPerMinute) {
      response.setHeader("Retry-After", String(60 - (Math.floor(now.getTime() / 1000) % 60)));
      sendError(response, "API key rate limit exceeded", "API_KEY_RATE_LIMITED", 429);
      return;
    }
    const updated = await prisma.apiKey.updateMany({
      where: {
        id: key.id,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]
      },
      data: { lastUsedAt: now, usageCount: { increment: 1 } }
    });
    if (updated.count !== 1) {
      sendError(response, "A valid API key is required", "API_KEY_INVALID", 401);
      return;
    }
  } catch (error) {
    logger.error({ err: error, apiKeyId: key.id }, "API key rate limiting or usage tracking failed");
    sendError(response, "API key verification is temporarily unavailable", "API_KEY_CHECK_UNAVAILABLE", 503);
    return;
  }

  request.auth = { userId: key.user.id, role: key.user.role };
  request.apiKey = {
    id: key.id,
    userId: key.user.id,
    scopes: key.scopes,
    rateLimitPerMinute: key.rateLimitPerMinute
  };
  next();
};

export function requireApiKeyScope(scope: string): RequestHandler {
  return (request, _response, next) => {
    if (!request.apiKey) {
      next(new ApiError(401, "API_KEY_REQUIRED", "API key authentication is required"));
      return;
    }
    if (!request.apiKey.scopes.includes(scope)) {
      next(new ApiError(403, "API_KEY_SCOPE_DENIED", "The API key does not have the required scope"));
      return;
    }
    next();
  };
}
