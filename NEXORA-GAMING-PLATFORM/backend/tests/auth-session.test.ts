import request from "supertest";
import { UserRole, UserStatus } from "@prisma/client";

const mockUserFindUnique = jest.fn();
const mockUserUpdate = jest.fn();
const mockRefreshTokenFindUnique = jest.fn();
const mockRefreshTokenUpdateMany = jest.fn();
const mockRefreshTokenCreate = jest.fn();
const mockSessionCreate = jest.fn();
const mockSessionUpdateMany = jest.fn();
const mockTransaction = jest.fn();
const mockVerifyPassword = jest.fn();

jest.mock("../src/config/database.js", () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
      update: mockUserUpdate
    },
    refreshToken: {
      findUnique: mockRefreshTokenFindUnique,
      updateMany: mockRefreshTokenUpdateMany,
      create: mockRefreshTokenCreate
    },
    session: {
      create: mockSessionCreate,
      updateMany: mockSessionUpdateMany
    },
    $transaction: mockTransaction
  }
}));

jest.mock("../src/config/jwt.js", () => ({
  createAccessToken: jest.fn(() => "test-access-token")
}));

jest.mock("@node-rs/argon2", () => ({
  verify: mockVerifyPassword
}));

import { app } from "../src/app.js";
import { generateRefreshToken, hashRefreshToken } from "../src/modules/auth/auth.crypto.js";
import { login, refresh } from "../src/modules/auth/auth.service.js";
import { refreshTokenSchema } from "../src/modules/auth/auth.validation.js";

type MockTransactionClient = {
  refreshToken: {
    updateMany: jest.Mock;
    create: jest.Mock;
  };
  session: {
    create: jest.Mock;
    updateMany: jest.Mock;
  };
};

function activeRefreshToken(overrides: Record<string, unknown> = {}) {
  const expiresAt = new Date(Date.now() + 60_000);
  return {
    id: "refresh-token-id",
    userId: "c41a73ef-2a7f-4b56-8e14-8f472ef1978b",
    sessionId: "session-id",
    familyId: "family-id",
    tokenHash: "stored-hash",
    expiresAt,
    revokedAt: null,
    replacedAt: null,
    session: { id: "session-id", expiresAt, revokedAt: null },
    user: { id: "c41a73ef-2a7f-4b56-8e14-8f472ef1978b", role: UserRole.PLAYER, status: UserStatus.ACTIVE },
    ...overrides
  };
}

describe("refresh token lifecycle", () => {
  beforeEach(() => {
    mockUserFindUnique.mockReset();
    mockUserUpdate.mockReset();
    mockRefreshTokenFindUnique.mockReset();
    mockRefreshTokenUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mockRefreshTokenCreate.mockReset().mockResolvedValue({ id: "replacement-id" });
    mockSessionCreate.mockReset();
    mockSessionUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mockVerifyPassword.mockReset();
    mockTransaction.mockReset().mockImplementation(
      async (callback: (transaction: MockTransactionClient) => Promise<unknown>) =>
        callback({
          refreshToken: {
            updateMany: mockRefreshTokenUpdateMany,
            create: mockRefreshTokenCreate
          },
          session: {
            create: mockSessionCreate,
            updateMany: mockSessionUpdateMany
          }
        })
    );
  });

  it("creates a session at login and persists only a refresh-token hash", async () => {
    mockVerifyPassword.mockResolvedValue(true);
    mockUserFindUnique.mockResolvedValue({
      id: "c41a73ef-2a7f-4b56-8e14-8f472ef1978b",
      role: UserRole.PLAYER,
      status: UserStatus.ACTIVE,
      passwordHash: "argon-hash",
      failedLoginCount: 0,
      lockedUntil: null
    });
    mockUserUpdate.mockResolvedValue({});
    mockSessionCreate.mockResolvedValue({ id: "session-id" });

    const result = await login("player@example.com", "password", {
      ipAddress: "127.0.0.1",
      userAgent: "test-agent"
    });
    const createCall = mockRefreshTokenCreate.mock.calls[0][0] as {
      data: { tokenHash: string; userId: string; sessionId: string };
    };

    expect(result.accessToken).toBe("test-access-token");
    expect(result.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(createCall.data.tokenHash).toBe(hashRefreshToken(result.refreshToken));
    expect(createCall.data.tokenHash).not.toBe(result.refreshToken);
    expect(mockSessionCreate).toHaveBeenCalledWith({
      data: {
        userId: "c41a73ef-2a7f-4b56-8e14-8f472ef1978b",
        ipAddress: "127.0.0.1",
        userAgent: "test-agent",
        expiresAt: expect.any(Date)
      },
      select: { id: true }
    });
  });

  it("rotates a valid token and stores only the replacement hash", async () => {
    const rawToken = generateRefreshToken();
    mockRefreshTokenFindUnique.mockResolvedValue(activeRefreshToken());

    const result = await refresh(rawToken);
    const createCall = mockRefreshTokenCreate.mock.calls[0][0] as {
      data: { tokenHash: string; familyId: string; sessionId: string };
    };

    expect(result.accessToken).toBe("test-access-token");
    expect(result.refreshToken).not.toBe(rawToken);
    expect(createCall.data.tokenHash).toBe(hashRefreshToken(result.refreshToken));
    expect(createCall.data.tokenHash).not.toBe(result.refreshToken);
    expect(createCall.data.familyId).toBe("family-id");
    expect(createCall.data.sessionId).toBe("session-id");
  });

  it("revokes the session when a previously rotated token is reused", async () => {
    const rawToken = generateRefreshToken();
    mockRefreshTokenFindUnique.mockResolvedValue(activeRefreshToken({
      revokedAt: new Date(),
      replacedAt: new Date()
    }));

    await expect(refresh(rawToken)).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_REFRESH_TOKEN"
    });

    expect(mockRefreshTokenUpdateMany).toHaveBeenCalledWith({
      where: { sessionId: "session-id", revokedAt: null },
      data: { revokedAt: expect.any(Date) }
    });
    expect(mockSessionUpdateMany).toHaveBeenCalledWith({
      where: { id: "session-id", revokedAt: null },
      data: { revokedAt: expect.any(Date) }
    });
  });

  it("accepts only a well-formed opaque refresh token", async () => {
    expect(refreshTokenSchema.safeParse({ refreshToken: generateRefreshToken() }).success).toBe(true);
    expect(refreshTokenSchema.safeParse({ refreshToken: "short" }).success).toBe(false);
    expect(refreshTokenSchema.safeParse({ refreshToken: generateRefreshToken(), extra: true }).success).toBe(false);
  });

  it("rejects malformed refresh requests before database access", async () => {
    const response = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: "not-a-token" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
