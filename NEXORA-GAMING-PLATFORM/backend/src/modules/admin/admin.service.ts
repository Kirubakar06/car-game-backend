import { UserRole, UserStatus } from "@prisma/client";
import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";
import type {
  achievementInputSchema,
  bikeInputSchema,
  carInputSchema,
  rewardInputSchema,
  trackInputSchema,
  userListQuerySchema,
  userStatusSchema
} from "./admin.validation.js";
import type { z } from "zod";

type UserListQuery = z.infer<typeof userListQuerySchema>;
type UserStatusInput = z.infer<typeof userStatusSchema>;
type VehicleInput = z.infer<typeof carInputSchema>;
type TrackInput = z.infer<typeof trackInputSchema>;
type AchievementInput = z.infer<typeof achievementInputSchema>;
type RewardInput = z.infer<typeof rewardInputSchema>;

function isPrismaUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function listUsers(input: UserListQuery) {
  const where = {
    ...(input.status ? { status: input.status } : {}),
    ...(input.search
      ? { OR: [
          { email: { contains: input.search, mode: "insensitive" as const } },
          { username: { contains: input.search, mode: "insensitive" as const } }
        ] }
      : {})
  };
  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
        profile: { select: { level: true, totalWins: true, totalMatches: true } }
      },
      orderBy: { createdAt: "desc" },
      skip: (input.page - 1) * input.limit,
      take: input.limit
    }),
    prisma.user.count({ where })
  ]);
  return { users, page: input.page, limit: input.limit, total };
}

export async function changeUserStatus(
  targetId: string,
  actorId: string,
  actorRole: UserRole,
  input: UserStatusInput,
  ipAddress?: string
) {
  if (targetId === actorId && input.status === UserStatus.SUSPENDED) {
    throw new ApiError(409, "CANNOT_SUSPEND_SELF", "Administrators cannot suspend their own account");
  }
  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, role: true, status: true }
  });
  if (!target) throw new ApiError(404, "USER_NOT_FOUND", "User was not found");
  if (target.role === UserRole.SUPER_ADMIN && actorRole !== UserRole.SUPER_ADMIN) {
    throw new ApiError(403, "SUPER_ADMIN_REQUIRED", "Only a super-admin can manage a super-admin account");
  }

  const now = new Date();
  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({ where: { id: targetId }, data: { status: input.status } });
    if (input.status === UserStatus.SUSPENDED) {
      await transaction.session.updateMany({
        where: { userId: targetId, revokedAt: null },
        data: { revokedAt: now }
      });
      await transaction.refreshToken.updateMany({
        where: { userId: targetId, revokedAt: null },
        data: { revokedAt: now }
      });
      await transaction.apiKey.updateMany({
        where: { userId: targetId, revokedAt: null },
        data: { revokedAt: now }
      });
    }
    await transaction.auditLog.create({
      data: {
        actorId,
        action: "USER_STATUS_CHANGED",
        entityType: "USER",
        entityId: targetId,
        ...(ipAddress ? { ipAddress } : {}),
        metadata: { before: target.status, after: input.status }
      }
    });
  });

  return { id: targetId, status: input.status };
}

export async function createCar(input: VehicleInput) {
  try {
    return await prisma.car.create({ data: input });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) throw new ApiError(409, "CAR_NAME_TAKEN", "A car with this name already exists");
    throw error;
  }
}

export async function createBike(input: VehicleInput) {
  try {
    return await prisma.bike.create({ data: input });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) throw new ApiError(409, "BIKE_NAME_TAKEN", "A bike with this name already exists");
    throw error;
  }
}

export async function createTrack(input: TrackInput) {
  try {
    return await prisma.track.create({
      data: {
        ...input,
        checkpoints: input.checkpoints
      }
    });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) throw new ApiError(409, "TRACK_NAME_TAKEN", "A track with this name already exists");
    throw error;
  }
}

export async function setCarActive(id: string, isActive: boolean) {
  return prisma.car.update({ where: { id }, data: { isActive } });
}

export async function setBikeActive(id: string, isActive: boolean) {
  return prisma.bike.update({ where: { id }, data: { isActive } });
}

export async function setTrackActive(id: string, isActive: boolean) {
  return prisma.track.update({ where: { id }, data: { isActive } });
}

export async function createAchievement(input: AchievementInput) {
  try {
    return await prisma.achievement.create({ data: input });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) throw new ApiError(409, "ACHIEVEMENT_CODE_TAKEN", "Achievement code already exists");
    throw error;
  }
}

export async function setAchievementActive(id: string, isActive: boolean) {
  return prisma.achievement.update({ where: { id }, data: { isActive } });
}

export async function createReward(input: RewardInput) {
  try {
    return await prisma.reward.create({ data: input });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) throw new ApiError(409, "REWARD_CODE_TAKEN", "Reward code already exists");
    throw error;
  }
}

export async function setRewardActive(id: string, isActive: boolean) {
  return prisma.reward.update({ where: { id }, data: { isActive } });
}

