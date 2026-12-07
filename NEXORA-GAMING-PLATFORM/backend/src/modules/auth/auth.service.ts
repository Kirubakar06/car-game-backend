import { randomUUID } from "node:crypto";
import { verify } from "@node-rs/argon2";
import { UserStatus } from "@prisma/client";
import { prisma } from "../../config/database.js";
import { environment } from "../../config/environment.js";
import { createAccessToken } from "../../config/jwt.js";
import { ApiError } from "../../utils/ApiError.js";
import { generateRefreshToken, hashRefreshToken } from "./auth.crypto.js";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

type SessionMetadata = {
  ipAddress?: string;
  userAgent?: string;
};

function createTokenResponse(
  userId: string,
  role: Parameters<typeof createAccessToken>[1],
  refreshToken: string,
  refreshExpiresAt: Date
) {
  return {
    accessToken: createAccessToken(userId, role),
    tokenType: "Bearer" as const,
    expiresIn: environment.JWT_ACCESS_TTL_SECONDS,
    refreshToken,
    refreshTokenExpiresIn: Math.max(0, Math.floor((refreshExpiresAt.getTime() - Date.now()) / 1000))
  };
}

function invalidRefreshToken(): ApiError {
  return new ApiError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired");
}

async function revokeSession(sessionId: string, now: Date): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    await transaction.refreshToken.updateMany({
      where: { sessionId, revokedAt: null },
      data: { revokedAt: now }
    });
    await transaction.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: now }
    });
  });
}

export async function login(email: string, password: string, metadata: SessionMetadata = {}) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      role: true,
      status: true,
      passwordHash: true,
      failedLoginCount: true,
      lockedUntil: true
    }
  });

  const now = new Date();
  const locked = user?.lockedUntil !== null &&
    user?.lockedUntil !== undefined &&
    user.lockedUntil.getTime() > now.getTime();
  const validPassword = user ? await verify(user.passwordHash, password) : false;

  if (!user || !validPassword || user.status !== UserStatus.ACTIVE || locked) {
    if (user && !locked && !validPassword) {
      const attempts = user.failedLoginCount + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: attempts >= MAX_FAILED_ATTEMPTS ? 0 : attempts,
          lockedUntil: attempts >= MAX_FAILED_ATTEMPTS
            ? new Date(now.getTime() + LOCK_DURATION_MS)
            : null
        }
      });
    }
    throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null }
  });

  const sessionCreatedAt = new Date();
  const refreshExpiresAt = new Date(sessionCreatedAt.getTime() + environment.JWT_REFRESH_TTL_SECONDS * 1000);
  const refreshToken = generateRefreshToken();
  const familyId = randomUUID();

  await prisma.$transaction(async (transaction) => {
    const session = await transaction.session.create({
      data: {
        userId: user.id,
        ipAddress: metadata.ipAddress ?? null,
        userAgent: metadata.userAgent ?? null,
        expiresAt: refreshExpiresAt
      },
      select: { id: true }
    });

    await transaction.refreshToken.create({
      data: {
        userId: user.id,
        sessionId: session.id,
        familyId,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: refreshExpiresAt
      }
    });
  });

  return createTokenResponse(user.id, user.role, refreshToken, refreshExpiresAt);
}

export async function refresh(refreshToken: string) {
  const token = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(refreshToken) },
    include: {
      user: { select: { id: true, role: true, status: true } },
      session: { select: { id: true, expiresAt: true, revokedAt: true } }
    }
  });

  if (!token) {
    throw invalidRefreshToken();
  }

  const now = new Date();
  if (
    token.revokedAt ||
    token.replacedAt ||
    token.expiresAt.getTime() <= now.getTime() ||
    token.session.revokedAt ||
    token.session.expiresAt.getTime() <= now.getTime() ||
    token.user.status !== UserStatus.ACTIVE
  ) {
    await revokeSession(token.sessionId, now);
    throw invalidRefreshToken();
  }

  const replacementToken = generateRefreshToken();
  const rotated = await prisma.$transaction(async (transaction) => {
    const claimed = await transaction.refreshToken.updateMany({
      where: {
        id: token.id,
        revokedAt: null,
        replacedAt: null,
        expiresAt: { gt: now }
      },
      data: { revokedAt: now, replacedAt: now }
    });

    if (claimed.count !== 1) {
      return false;
    }

    await transaction.refreshToken.create({
      data: {
        userId: token.userId,
        sessionId: token.sessionId,
        familyId: token.familyId,
        tokenHash: hashRefreshToken(replacementToken),
        expiresAt: token.session.expiresAt
      }
    });
    return true;
  });

  if (!rotated) {
    await revokeSession(token.sessionId, now);
    throw invalidRefreshToken();
  }

  return createTokenResponse(token.user.id, token.user.role, replacementToken, token.session.expiresAt);
}

export async function logout(refreshToken: string): Promise<void> {
  const token = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(refreshToken) },
    select: { sessionId: true }
  });

  if (token) {
    await revokeSession(token.sessionId, new Date());
  }
}
