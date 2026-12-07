import type { RequestHandler } from "express";
import { ApiError } from "../../utils/ApiError.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as social from "./social.service.js";
import {
  friendRequestSchema,
  leaderboardGameTypeSchema,
  leaderboardQuerySchema,
  notificationQuerySchema,
  socialIdSchema
} from "./social.validation.js";

function authenticatedUserId(userId: string | undefined): string {
  if (!userId) throw new ApiError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return userId;
}

function parseId(value: unknown): string {
  return socialIdSchema.parse(value);
}

export const leaderboardController: RequestHandler = async (request, response) => {
  const gameType = leaderboardGameTypeSchema.parse(request.params.gameType);
  const query = leaderboardQuerySchema.parse(request.query);
  sendSuccess(response, "Leaderboard retrieved", await social.getLeaderboard(gameType, query.period));
};

export const achievementsController: RequestHandler = async (request, response) => {
  sendSuccess(response, "Achievements retrieved", await social.listAchievements(authenticatedUserId(request.auth?.userId)));
};

export const rewardsController: RequestHandler = async (request, response) => {
  sendSuccess(response, "Rewards retrieved", await social.listRewards(authenticatedUserId(request.auth?.userId)));
};

export const claimRewardController: RequestHandler = async (request, response) => {
  const claim = await social.claimReward(
    authenticatedUserId(request.auth?.userId),
    parseId(request.params.id)
  );
  sendSuccess(response, "Reward claimed", claim, 201);
};

export const friendsController: RequestHandler = async (request, response) => {
  sendSuccess(response, "Friends retrieved", await social.listFriends(authenticatedUserId(request.auth?.userId)));
};

export const friendRequestsController: RequestHandler = async (request, response) => {
  sendSuccess(response, "Friend requests retrieved", await social.listFriendRequests(authenticatedUserId(request.auth?.userId)));
};

export const sendFriendRequestController: RequestHandler = async (request, response) => {
  const input = friendRequestSchema.parse(request.body);
  const result = await social.sendFriendRequest(authenticatedUserId(request.auth?.userId), input.username);
  sendSuccess(response, "Friend request sent", result, 201);
};

export const acceptFriendRequestController: RequestHandler = async (request, response) => {
  const result = await social.acceptFriendRequest(
    authenticatedUserId(request.auth?.userId),
    parseId(request.params.id)
  );
  sendSuccess(response, "Friend request accepted", result);
};

export const deleteFriendRequestController: RequestHandler = async (request, response) => {
  await social.deleteFriendRequest(
    authenticatedUserId(request.auth?.userId),
    parseId(request.params.id)
  );
  sendSuccess(response, "Friend request removed", null);
};

export const removeFriendController: RequestHandler = async (request, response) => {
  await social.removeFriend(
    authenticatedUserId(request.auth?.userId),
    parseId(request.params.friendId)
  );
  sendSuccess(response, "Friend removed", null);
};

export const notificationsController: RequestHandler = async (request, response) => {
  const query = notificationQuerySchema.parse(request.query);
  sendSuccess(response, "Notifications retrieved", await social.listNotifications(authenticatedUserId(request.auth?.userId), query.limit));
};

export const markNotificationReadController: RequestHandler = async (request, response) => {
  const result = await social.markNotificationRead(
    authenticatedUserId(request.auth?.userId),
    parseId(request.params.id)
  );
  sendSuccess(response, "Notification marked as read", result);
};

export const markAllNotificationsReadController: RequestHandler = async (request, response) => {
  const result = await social.markAllNotificationsRead(authenticatedUserId(request.auth?.userId));
  sendSuccess(response, "Notifications marked as read", result);
};
