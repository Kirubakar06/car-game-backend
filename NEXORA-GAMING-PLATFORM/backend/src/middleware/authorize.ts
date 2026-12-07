import type { RequestHandler } from "express";
import { UserRole } from "@prisma/client";
import { ApiError } from "../utils/ApiError.js";

export function authorize(...allowedRoles: UserRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.auth) {
      next(new ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required"));
      return;
    }
    if (!allowedRoles.includes(request.auth.role)) {
      next(new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action"));
      return;
    }
    next();
  };
}
