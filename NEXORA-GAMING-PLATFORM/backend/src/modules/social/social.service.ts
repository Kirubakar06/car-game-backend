import {
  GameType,
  LeaderboardPeriod,
  NotificationType,
  RewardType,
  UserStatus
} from "@prisma/client";
import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";

function isPrismaUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function periodStart(period: LeaderboardPeriod): Date | undefined {
  if (period === LeaderboardPeriod.ALL_TIME) return undefined;
  const now = new Date();
  if (period === LeaderboardPeriod.MONTHLY) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  }
  const day = now.getUTCDay() || 7;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day + 1));
}

function periodKey(period: LeaderboardPeriod, start?: Date): string {
  if (period === LeaderboardPeriod.ALL_TIME) return "all-time";
  if (!start) return "all-time";
  return period === LeaderboardPeriod.MONTHLY
    ? start.toISOString().slice(0, 7)
    : start.toISOString().slice(0, 10);
}

export async function getLeaderboard(gameType: GameType, period: LeaderboardPeriod) {
  const start = periodStart(period);
  if (gameType === GameType.CHESS) {
    const ratings = await prisma.chessRating.findMany({
      where: {
        user: { status: UserStatus.ACTIVE },
        ...(start ? { updatedAt: { gte: start } } : {})
      },
      include: { user: { select: { id: true, username: true } } },
      orderBy: [{ rating: "desc" }, { updatedAt: "asc" }],
      take: 100
    });
    return {
      gameType,
      period,
      periodKey: periodKey(period, start),
      entries: ratings.map((entry, index) => ({
        rank: index + 1,
        userId: entry.userId,
        username: entry.user.username,
        score: entry.rating,
        gamesPlayed: entry.gamesPlayed
      }))
    };
  }

  const results = await prisma.raceResult.groupBy({
    by: ["userId"],
    where: {
      race: { gameType },
      ...(start ? { createdAt: { gte: start } } : {})
    },
    _sum: { score: true },
    _count: { _all: true },
    orderBy: [{ _sum: { score: "desc" } }, { userId: "asc" }],
    take: 100
  });
  const users = await prisma.user.findMany({
    where: { id: { in: results.map((entry) => entry.userId) }, status: UserStatus.ACTIVE },
    select: { id: true, username: true }
  });
  const usernames = new Map(users.map((user) => [user.id, user.username]));
  const entries = results
    .filter((entry) => usernames.has(entry.userId))
    .map((entry) => ({
      userId: entry.userId,
      username: usernames.get(entry.userId) ?? "",
      score: entry._sum.score ?? 0,
      gamesPlayed: entry._count._all
    }));
  return {
    gameType,
    period,
    periodKey: periodKey(period, start),
    entries: entries.map((entry, index) => ({ rank: index + 1, ...entry }))
  };
}

export async function listAchievements(userId: string) {
  const achievements = await prisma.achievement.findMany({
    where: { isActive: true },
    include: { users: { where: { userId }, select: { earnedAt: true } } },
    orderBy: { name: "asc" }
  });
  return achievements.map(({ users, ...achievement }) => ({
    ...achievement,
    earned: users.length > 0,
    earnedAt: users[0]?.earnedAt ?? null
  }));
}

export async function listRewards(userId: string) {
  const rewards = await prisma.reward.findMany({
    where: { isActive: true },
    include: { users: { where: { userId }, select: { id: true, createdAt: true } } },
    orderBy: { name: "asc" }
  });
  return rewards.map(({ users, ...reward }) => ({
    ...reward,
    claimed: users.length > 0,
    claimedAt: users[0]?.createdAt ?? null
  }));
}

export async function claimReward(userId: string, rewardId: string) {
  const reward = await prisma.reward.findFirst({
    where: { id: rewardId, isActive: true }
  });
  if (!reward) throw new ApiError(404, "REWARD_NOT_FOUND", "An active reward was not found");

  try {
    return await prisma.$transaction(async (transaction) => {
      const alreadyClaimed = await transaction.userReward.findUnique({
        where: { userId_rewardId: { userId, rewardId } },
        select: { id: true }
      });
      if (alreadyClaimed) throw new ApiError(409, "REWARD_ALREADY_CLAIMED", "Reward has already been claimed");

      const claim = await transaction.userReward.create({
        data: { userId, rewardId, amount: reward.amount, source: "USER_CLAIM" },
        include: { reward: true }
      });
      if (reward.type === RewardType.XP) {
        await transaction.userProfile.upsert({
          where: { userId },
          create: { userId, xp: BigInt(reward.amount) },
          update: { xp: { increment: BigInt(reward.amount) } }
        });
      } else if (reward.type === RewardType.COINS) {
        await transaction.userProfile.upsert({
          where: { userId },
          create: { userId, coins: reward.amount },
          update: { coins: { increment: reward.amount } }
        });
      }
      return claim;
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isPrismaUniqueViolation(error)) {
      throw new ApiError(409, "REWARD_ALREADY_CLAIMED", "Reward has already been claimed");
    }
    throw error;
  }
}

export async function listFriends(userId: string) {
  const requests = await prisma.friendRequest.findMany({
    where: { acceptedAt: { not: null }, OR: [{ senderId: userId }, { recipientId: userId }] },
    include: {
      sender: { select: { id: true, username: true } },
      recipient: { select: { id: true, username: true } }
    },
    orderBy: { acceptedAt: "desc" }
  });
  return requests.map((request) => request.senderId === userId ? request.recipient : request.sender);
}

export async function listFriendRequests(userId: string) {
  const [incoming, outgoing] = await Promise.all([
    prisma.friendRequest.findMany({
      where: { recipientId: userId, acceptedAt: null },
      include: { sender: { select: { id: true, username: true } } },
      orderBy: { createdAt: "desc" }
    }),
    prisma.friendRequest.findMany({
      where: { senderId: userId, acceptedAt: null },
      include: { recipient: { select: { id: true, username: true } } },
      orderBy: { createdAt: "desc" }
    })
  ]);
  return {
    incoming: incoming.map((request) => ({ id: request.id, user: request.sender, createdAt: request.createdAt })),
    outgoing: outgoing.map((request) => ({ id: request.id, user: request.recipient, createdAt: request.createdAt }))
  };
}

export async function sendFriendRequest(senderId: string, username: string) {
  const recipient = await prisma.user.findFirst({
    where: { username: { equals: username, mode: "insensitive" }, status: UserStatus.ACTIVE },
    select: { id: true, username: true }
  });
  if (!recipient) throw new ApiError(404, "USER_NOT_FOUND", "Active user was not found");
  if (recipient.id === senderId) throw new ApiError(409, "CANNOT_ADD_SELF", "You cannot send a friend request to yourself");

  const existing = await prisma.friendRequest.findFirst({
    where: {
      OR: [
        { senderId, recipientId: recipient.id },
        { senderId: recipient.id, recipientId: senderId }
      ]
    },
    select: { acceptedAt: true }
  });
  if (existing?.acceptedAt) throw new ApiError(409, "ALREADY_FRIENDS", "These users are already friends");
  if (existing) throw new ApiError(409, "FRIEND_REQUEST_EXISTS", "A pending friend request already exists");

  try {
    return await prisma.$transaction(async (transaction) => {
      const request = await transaction.friendRequest.create({
        data: { senderId, recipientId: recipient.id },
        select: { id: true, senderId: true, recipientId: true, createdAt: true }
      });
      await transaction.notification.create({
        data: {
          userId: recipient.id,
          type: NotificationType.FRIEND_REQUEST,
          title: "Friend request",
          body: "You received a new friend request.",
          data: { requestId: request.id, senderId }
        }
      });
      return request;
    });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) throw new ApiError(409, "FRIEND_REQUEST_EXISTS", "A friend request already exists");
    throw error;
  }
}

export async function acceptFriendRequest(recipientId: string, requestId: string) {
  const request = await prisma.friendRequest.findFirst({
    where: { id: requestId, recipientId, acceptedAt: null },
    select: { id: true, senderId: true }
  });
  if (!request) throw new ApiError(404, "FRIEND_REQUEST_NOT_FOUND", "Pending friend request was not found");
  const acceptedAt = new Date();
  await prisma.$transaction(async (transaction) => {
    const updated = await transaction.friendRequest.updateMany({
      where: { id: requestId, recipientId, acceptedAt: null },
      data: { acceptedAt }
    });
    if (updated.count !== 1) throw new ApiError(409, "FRIEND_REQUEST_CHANGED", "Friend request is no longer pending");
    await transaction.notification.create({
      data: {
        userId: request.senderId,
        type: NotificationType.FRIEND_REQUEST,
        title: "Friend request accepted",
        body: "Your friend request was accepted.",
        data: { requestId }
      }
    });
  });
  return { id: requestId, acceptedAt };
}

export async function deleteFriendRequest(userId: string, requestId: string) {
  const result = await prisma.friendRequest.deleteMany({
    where: {
      id: requestId,
      acceptedAt: null,
      OR: [{ senderId: userId }, { recipientId: userId }]
    }
  });
  if (result.count !== 1) throw new ApiError(404, "FRIEND_REQUEST_NOT_FOUND", "Friend request was not found");
}

export async function removeFriend(userId: string, friendId: string) {
  const result = await prisma.friendRequest.deleteMany({
    where: {
      acceptedAt: { not: null },
      OR: [
        { senderId: userId, recipientId: friendId },
        { senderId: friendId, recipientId: userId }
      ]
    }
  });
  if (result.count !== 1) throw new ApiError(404, "FRIENDSHIP_NOT_FOUND", "Friendship was not found");
}

export async function listNotifications(userId: string, limit: number) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit
  });
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId, readAt: null },
    data: { readAt: new Date() }
  });
  if (result.count === 0) {
    const existing = await prisma.notification.findFirst({ where: { id: notificationId, userId }, select: { id: true } });
    if (!existing) throw new ApiError(404, "NOTIFICATION_NOT_FOUND", "Notification was not found");
  }
  return { id: notificationId, read: true };
}

export async function markAllNotificationsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() }
  });
  return { updated: result.count };
}
