import { Router } from "express";
import { UserRole } from "@prisma/client";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  changeUserStatusController,
  createAchievementController,
  createBikeController,
  createCarController,
  createRewardController,
  createTrackController,
  listUsersController,
  setAchievementActiveController,
  setBikeActiveController,
  setCarActiveController,
  setRewardActiveController,
  setTrackActiveController
} from "./admin.controller.js";

export const adminRouter = Router();

adminRouter.use(authenticate, authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN));
adminRouter.get("/users", listUsersController);
adminRouter.patch("/users/:id/status", changeUserStatusController);
adminRouter.post("/catalog/cars", createCarController);
adminRouter.patch("/catalog/cars/:id", setCarActiveController);
adminRouter.post("/catalog/bikes", createBikeController);
adminRouter.patch("/catalog/bikes/:id", setBikeActiveController);
adminRouter.post("/catalog/tracks", createTrackController);
adminRouter.patch("/catalog/tracks/:id", setTrackActiveController);
adminRouter.post("/achievements", createAchievementController);
adminRouter.patch("/achievements/:id", setAchievementActiveController);
adminRouter.post("/rewards", createRewardController);
adminRouter.patch("/rewards/:id", setRewardActiveController);
