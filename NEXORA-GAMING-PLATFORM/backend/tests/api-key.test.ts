import request from "supertest";
import { UserRole } from "@prisma/client";
import { app } from "../src/app.js";
import { createAccessToken } from "../src/config/jwt.js";
import { apiKeyMatches, generateApiKey, hashApiKey } from "../src/modules/api-keys/apiKey.crypto.js";
import { createApiKeySchema } from "../src/modules/api-keys/apiKey.validation.js";

describe("API key security primitives", () => {
  it("generates a high-entropy key and stores only its one-way hash", () => {
    const rawKey = generateApiKey();
    const storedHash = hashApiKey(rawKey);

    expect(rawKey).toMatch(/^nexora_live_[A-Za-z0-9_-]{43}$/);
    expect(storedHash).not.toContain(rawKey);
    expect(storedHash).toHaveLength(64);
    expect(apiKeyMatches(rawKey, storedHash)).toBe(true);
    expect(apiKeyMatches(`${rawKey}x`, storedHash)).toBe(false);
  });

  it("rejects malformed, empty-scope, and already-expired key requests", () => {
    expect(createApiKeySchema.safeParse({
      name: "integration key",
      scopes: [],
      rateLimitPerMinute: 60
    }).success).toBe(false);

    expect(createApiKeySchema.safeParse({
      name: "integration key",
      scopes: ["games:read"],
      expiresAt: "2000-01-01T00:00:00.000Z",
      rateLimitPerMinute: 60
    }).success).toBe(false);
  });
});

describe("API key admin endpoint access control", () => {
  it("requires a bearer token before key management", async () => {
    const response = await request(app).get("/api/v1/admin/api-keys");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("denies player tokens access to admin key management", async () => {
    const token = createAccessToken("c41a73ef-2a7f-4b56-8e14-8f472ef1978b", UserRole.PLAYER);
    const response = await request(app)
      .get("/api/v1/admin/api-keys")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("validates login input before any database operation", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "not-an-email", password: "" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
