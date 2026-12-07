import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authenticateUserOrApiKey, requireApiKeyScopeIfPresent } from "../../middleware/authenticateUserOrApiKey.js";
import { getCurrentProfileController, updateCurrentProfileController } from "./user.controller.js";

export const userRouter = Router();

userRouter.get("/me", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("profile:read"), getCurrentProfileController);
userRouter.patch("/me", authenticate, updateCurrentProfileController);
