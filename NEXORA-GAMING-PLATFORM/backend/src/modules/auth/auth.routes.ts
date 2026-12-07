import { Router } from "express";
import rateLimit from "express-rate-limit";
import { loginController, logoutController, refreshController } from "./auth.controller.js";

export const authRouter = Router();

const authRateLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

authRouter.post("/login", authRateLimit, loginController);
authRouter.post("/refresh", authRateLimit, refreshController);
authRouter.post("/logout", authRateLimit, logoutController);
