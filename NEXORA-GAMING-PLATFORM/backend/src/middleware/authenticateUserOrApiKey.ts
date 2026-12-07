import type { RequestHandler } from "express";
import { apiKeyAuth, requireApiKeyScope } from "./apiKeyAuth.js";
import { authenticate } from "./authenticate.js";

export const authenticateUserOrApiKey: RequestHandler = (request, response, next) => {
  if (request.header("x-api-key")) {
    return apiKeyAuth(request, response, next);
  }
  return authenticate(request, response, next);
};

export function requireApiKeyScopeIfPresent(scope: string): RequestHandler {
  const requireScope = requireApiKeyScope(scope);
  return (request, response, next) => {
    if (!request.apiKey) {
      next();
      return;
    }
    return requireScope(request, response, next);
  };
}
