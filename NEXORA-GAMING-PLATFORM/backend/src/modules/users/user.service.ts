import { UserStatus } from "@prisma/client";
import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";
import type { z } from "zod";
import { updateProfileSchema } from "./user.validation.js";

type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

function isPrismaUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function serializeProfile<T extends { profile: { xp: bigint } | null }>(user: T) {
  return {
    ...user,
    profile: user.profile ? { ...user.profile, xp: user.profile.xp.toString() } : null
  };
}

export async function getCurrentProfile(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, status: UserStatus.ACTIVE },
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      createdAt: true,
      profile: {
        select: {
          profilePicture: true,
          level: true,
          xp: true,
          coins: true,
          totalWins: true,
          totalLosses: true,
          totalMatches: true
        }
      }
    }
  });
  if (!user) throw new ApiError(404, "USER_NOT_FOUND", "Active user was not found");
  return serializeProfile(user);
}

export async function updateCurrentProfile(userId: string, input: UpdateProfileInput) {
  try {
    const user = await prisma.user.update({
      where: { id: userId, status: UserStatus.ACTIVE },
      data: {
        ...(input.username !== undefined ? { username: input.username } : {}),
        profile: {
          upsert: {
            create: { ...(input.profilePicture !== undefined ? { profilePicture: input.profilePicture } : {}) },
            update: { ...(input.profilePicture !== undefined ? { profilePicture: input.profilePicture } : {}) }
          }
        }
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
        profile: {
          select: {
            profilePicture: true,
            level: true,
            xp: true,
            coins: true,
            totalWins: true,
            totalLosses: true,
            totalMatches: true
          }
        }
      }
    });
    return serializeProfile(user);
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw new ApiError(409, "USERNAME_TAKEN", "That username is already in use");
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      throw new ApiError(404, "USER_NOT_FOUND", "Active user was not found");
    }
    throw error;
  }
}
