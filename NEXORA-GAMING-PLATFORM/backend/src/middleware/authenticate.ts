import type { RequestHandler } from "express";
import { ApiError } from "../utils/ApiError.js";
import { verifyAccessToken } from "../config/jwt.js";

export const authenticate: RequestHandler = (request, _response, next) => {
  const authorization = request.header("authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) {
    next(new ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required"));
    return;
  }

  const token = authorization.slice("Bearer ".length).trim();
  if (!token) {
    next(new ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required"));
    return;
  }

  try {
    request.auth = verifyAccessToken(token);
    next();
  } catch (error) {
    next(error);
  }
};
