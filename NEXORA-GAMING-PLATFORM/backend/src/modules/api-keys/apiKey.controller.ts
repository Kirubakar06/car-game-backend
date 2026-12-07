import type { RequestHandler } from "express";
import { ApiError } from "../../utils/ApiError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import {
  apiKeyIdSchema,
  createApiKeySchema,
  updateApiKeySchema
} from "./apiKey.validation.js";
import {
  createApiKey,
  getApiKey,
  listApiKeys,
  revokeApiKey,
  rotateApiKey,
  updateApiKey
} from "./apiKey.service.js";

function authenticatedUserId(userId: string | undefined): string {
  if (!userId) throw new ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return userId;
}

function apiKeyId(value: unknown): string {
  return apiKeyIdSchema.parse(value);
}

export const createApiKeyController: RequestHandler = async (request, response) => {
  const input = createApiKeySchema.parse(request.body);
  const data = await createApiKey(authenticatedUserId(request.auth?.userId), input);
  sendSuccess(response, "API key created. Copy it now; it will not be shown again.", data, 201);
};

export const listApiKeysController: RequestHandler = async (request, response) => {
  const data = await listApiKeys(authenticatedUserId(request.auth?.userId));
  sendSuccess(response, "API keys retrieved", data);
};

export const getApiKeyController: RequestHandler = async (request, response) => {
  const data = await getApiKey(authenticatedUserId(request.auth?.userId), apiKeyId(request.params.id));
  sendSuccess(response, "API key retrieved", data);
};

export const updateApiKeyController: RequestHandler = async (request, response) => {
  const input = updateApiKeySchema.parse(request.body);
  const data = await updateApiKey(
    authenticatedUserId(request.auth?.userId),
    apiKeyId(request.params.id),
    input
  );
  sendSuccess(response, "API key updated", data);
};

export const revokeApiKeyController: RequestHandler = async (request, response) => {
  await revokeApiKey(authenticatedUserId(request.auth?.userId), apiKeyId(request.params.id));
  sendSuccess(response, "API key revoked", null);
};

export const rotateApiKeyController: RequestHandler = async (request, response) => {
  const data = await rotateApiKey(
    authenticatedUserId(request.auth?.userId),
    apiKeyId(request.params.id)
  );
  sendSuccess(response, "API key rotated. Copy the replacement now; it will not be shown again.", data);
};
