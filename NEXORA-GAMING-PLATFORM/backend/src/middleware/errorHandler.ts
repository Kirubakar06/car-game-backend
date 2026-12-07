import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { ApiError } from "../utils/ApiError.js";
import { sendError } from "../utils/apiResponse.js";

function isMalformedJsonError(error: unknown): error is SyntaxError & { type: "entity.parse.failed" } {
  return error instanceof SyntaxError &&
    "type" in error &&
    error.type === "entity.parse.failed";
}

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  if (isMalformedJsonError(error)) {
    sendError(response, "Request body must be valid JSON", "INVALID_JSON", 400);
    return;
  }

  if (error instanceof ApiError) {
    sendError(response, error.message, error.code, error.statusCode, error.details);
    return;
  }

  if (error instanceof ZodError) {
    sendError(
      response,
      "Request validation failed",
      "VALIDATION_ERROR",
      400,
      error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    );
    return;
  }

  if (error instanceof Error && error.message === "Origin is not allowed by CORS") {
    sendError(response, "Origin is not allowed", "CORS_ORIGIN_DENIED", 403);
    return;
  }

  logger.error({ err: error, method: request.method, path: request.path }, "Unhandled request error");
  sendError(response, "An unexpected error occurred", "INTERNAL_SERVER_ERROR", 500);
};
