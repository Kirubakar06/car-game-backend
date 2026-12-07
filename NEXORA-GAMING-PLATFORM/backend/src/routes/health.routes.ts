import { Router } from "express";
import { checkDatabaseConnection } from "../config/database.js";
import { logger } from "../config/logger.js";
import { checkRedisConnection } from "../config/redis.js";
import { sendError, sendSuccess } from "../utils/apiResponse.js";

export const healthRouter = Router();

healthRouter.get("/", (_request, response) => {
  sendSuccess(response, "Service is healthy", { status: "ok" });
});

healthRouter.get("/database", async (_request, response) => {
  try {
    await checkDatabaseConnection();
    sendSuccess(response, "Database is healthy", { status: "ok" });
  } catch (error) {
    logger.warn({ err: error }, "Database health check failed");
    sendError(response, "Database health check failed", "DATABASE_UNAVAILABLE", 503);
  }
});

healthRouter.get("/redis", async (_request, response) => {
  try {
    await checkRedisConnection();
    sendSuccess(response, "Redis is healthy", { status: "ok" });
  } catch (error) {
    logger.warn({ err: error }, "Redis health check failed");
    sendError(response, "Redis health check failed", "REDIS_UNAVAILABLE", 503);
  }
});
