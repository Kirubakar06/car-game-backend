import type { Prisma } from "@prisma/client";

export async function grantAchievements(
  transaction: Prisma.TransactionClient,
  userId: string,
  codes: string[]
): Promise<void> {
  const achievements = await transaction.achievement.findMany({
    where: { code: { in: codes }, isActive: true },
    select: { id: true, xpReward: true }
  });

  for (const achievement of achievements) {
    const granted = await transaction.userAchievement.createMany({
      data: [{ userId, achievementId: achievement.id }],
      skipDuplicates: true
    });
    if (granted.count === 0 || achievement.xpReward === 0) continue;

    await transaction.userProfile.upsert({
      where: { userId },
      create: { userId, xp: BigInt(achievement.xpReward) },
      update: { xp: { increment: BigInt(achievement.xpReward) } }
    });
  }
}
