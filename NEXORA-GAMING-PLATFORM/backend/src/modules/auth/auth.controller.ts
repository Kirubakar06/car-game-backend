import type { RequestHandler } from "express";
import { loginSchema, refreshTokenSchema } from "./auth.validation.js";
import { login, logout, refresh } from "./auth.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const loginController: RequestHandler = async (request, response) => {
  const input = loginSchema.parse(request.body);
  const userAgent = request.get("user-agent");
  const data = await login(input.email, input.password, {
    ...(request.ip ? { ipAddress: request.ip } : {}),
    ...(userAgent ? { userAgent: userAgent.slice(0, 512) } : {})
  });
  sendSuccess(response, "Login successful", data);
};

export const refreshController: RequestHandler = async (request, response) => {
  const input = refreshTokenSchema.parse(request.body);
  const data = await refresh(input.refreshToken);
  sendSuccess(response, "Token refreshed", data);
};

export const logoutController: RequestHandler = async (request, response) => {
  const input = refreshTokenSchema.parse(request.body);
  await logout(input.refreshToken);
  sendSuccess(response, "Logged out", { loggedOut: true });
};
