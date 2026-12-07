jest.mock("../src/config/database.js", () => ({
  checkDatabaseConnection: jest.fn().mockRejectedValue(new Error("test database unavailable"))
}));

jest.mock("../src/config/redis.js", () => ({
  checkRedisConnection: jest.fn().mockRejectedValue(new Error("test redis unavailable"))
}));

import express from "express";
import request from "supertest";
import { healthRouter } from "../src/routes/health.routes.js";

const app = express().use("/api/v1/health", healthRouter);

describe("dependency health endpoints", () => {
  it("returns 503 when PostgreSQL is unavailable", async () => {
    const response = await request(app).get("/api/v1/health/database");

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("DATABASE_UNAVAILABLE");
  });

  it("returns 503 when Redis is unavailable", async () => {
    const response = await request(app).get("/api/v1/health/redis");

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("REDIS_UNAVAILABLE");
  });
});
