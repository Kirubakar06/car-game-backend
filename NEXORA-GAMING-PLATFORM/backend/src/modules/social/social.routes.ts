import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authenticateUserOrApiKey, requireApiKeyScopeIfPresent } from "../../middleware/authenticateUserOrApiKey.js";
import {
  acceptFriendRequestController,
  achievementsController,
  claimRewardController,
  deleteFriendRequestController,
  friendRequestsController,
  friendsController,
  leaderboardController,
  markAllNotificationsReadController,
  markNotificationReadController,
  notificationsController,
  removeFriendController,
  rewardsController,
  sendFriendRequestController
} from "./social.controller.js";

export const socialRouter = Router();

socialRouter.get("/leaderboards/:gameType", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("games:read"), leaderboardController);
socialRouter.get("/achievements", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("games:read"), achievementsController);
socialRouter.get("/rewards", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("games:read"), rewardsController);
socialRouter.post("/rewards/:id/claim", authenticate, claimRewardController);

socialRouter.get("/friends", authenticate, friendsController);
socialRouter.delete("/friends/:friendId", authenticate, removeFriendController);
socialRouter.get("/friends/requests", authenticate, friendRequestsController);
socialRouter.post("/friends/requests", authenticate, sendFriendRequestController);
socialRouter.post("/friends/requests/:id/accept", authenticate, acceptFriendRequestController);
socialRouter.delete("/friends/requests/:id", authenticate, deleteFriendRequestController);

socialRouter.get("/notifications", authenticate, notificationsController);
socialRouter.patch("/notifications/read-all", authenticate, markAllNotificationsReadController);
socialRouter.patch("/notifications/:id/read", authenticate, markNotificationReadController);
