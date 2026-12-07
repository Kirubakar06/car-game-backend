import type { RequestHandler } from "express";
import { ApiError } from "../../utils/ApiError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { getCurrentProfile, updateCurrentProfile } from "./user.service.js";
import { updateProfileSchema } from "./user.validation.js";

function authenticatedUserId(userId: string | undefined): string {
  if (!userId) throw new ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return userId;
}

export const getCurrentProfileController: RequestHandler = async (request, response) => {
  const profile = await getCurrentProfile(authenticatedUserId(request.auth?.userId));
  sendSuccess(response, "Profile retrieved", profile);
};

export const updateCurrentProfileController: RequestHandler = async (request, response) => {
  if (request.apiKey) {
    throw new ApiError(403, "BEARER_TOKEN_REQUIRED", "A user access token is required to edit a profile");
  }
  const input = updateProfileSchema.parse(request.body);
  const profile = await updateCurrentProfile(authenticatedUserId(request.auth?.userId), input);
  sendSuccess(response, "Profile updated", profile);
};
