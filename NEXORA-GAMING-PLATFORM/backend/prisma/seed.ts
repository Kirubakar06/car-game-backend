import { Algorithm, hash } from "@node-rs/argon2";
import { prisma } from "../src/config/database.js";
import { GameType, RewardType } from "@prisma/client";
import { z } from "zod";

async function seedPlatformCatalog(): Promise<void> {
  await Promise.all([
    prisma.car.upsert({
      where: { name: "Nexora GT" },
      create: { name: "Nexora GT", category: "Sport", speed: 220, acceleration: 78, handling: 72, braking: 70 },
      update: {}
    }),
    prisma.bike.upsert({
      where: { name: "Nexora Sprint" },
      create: { name: "Nexora Sprint", category: "Sport", speed: 210, acceleration: 84, handling: 76, braking: 68 },
      update: {}
    }),
    prisma.track.upsert({
      where: { name: "Neon Parkway" },
      create: {
        name: "Neon Parkway",
        gameTypes: [GameType.CAR_RACING, GameType.BIKE_RACING],
        distanceM: 720,
        checkpoints: ["start", "bridge", "tunnel", "finish"]
      },
      update: {}
    }),
    prisma.achievement.upsert({
      where: { code: "FIRST_RACE" },
      create: { code: "FIRST_RACE", name: "First Finish", description: "Complete your first racing event.", xpReward: 50 },
      update: {}
    }),
    prisma.achievement.upsert({
      where: { code: "FIRST_RACE_WIN" },
      create: { code: "FIRST_RACE_WIN", name: "First Victory", description: "Win your first racing event.", xpReward: 100 },
      update: {}
    }),
    prisma.achievement.upsert({
      where: { code: "FIRST_CHESS_GAME" },
      create: { code: "FIRST_CHESS_GAME", name: "First Match", description: "Complete your first chess match.", xpReward: 50 },
      update: {}
    }),
    prisma.achievement.upsert({
      where: { code: "FIRST_CHESS_WIN" },
      create: { code: "FIRST_CHESS_WIN", name: "Checkmate!", description: "Win your first chess match.", xpReward: 100 },
      update: {}
    }),
    prisma.reward.upsert({
      where: { code: "WELCOME_XP" },
      create: { code: "WELCOME_XP", name: "Welcome XP", type: RewardType.XP, amount: 100 },
      update: {}
    }),
    prisma.reward.upsert({
      where: { code: "WELCOME_COINS" },
      create: { code: "WELCOME_COINS", name: "Welcome Coins", type: RewardType.COINS, amount: 100 },
      update: {}
    })
  ]);
}

async function main(): Promise<void> {
  const credentials = z.object({
    email: z.string().trim().email().transform((value) => value.toLowerCase()),
    username: z.string().trim().regex(/^[A-Za-z0-9_.-]{3,32}$/),
    password: z.string().min(16).max(128)
  }).parse({
    email: process.env.BOOTSTRAP_ADMIN_EMAIL,
    username: process.env.BOOTSTRAP_ADMIN_USERNAME,
    password: process.env.BOOTSTRAP_ADMIN_PASSWORD
  });
  const { email, username, password } = credentials;

  const existing = await prisma.user.findUnique({ where: { email }, select: { role: true } });
  if (existing) {
    if (existing.role !== "SUPER_ADMIN") {
      throw new Error("The bootstrap email already belongs to a non-super-admin; refusing to change its role.");
    }
    console.info("Bootstrap super-admin already exists; seeding platform catalog.");
    await seedPlatformCatalog();
    return;
  }

  const passwordHash = await hash(password, {
    algorithm: Algorithm.Argon2id,
    memoryCost: 65_536,
    timeCost: 3,
    parallelism: 1
  });

  await prisma.user.create({
    data: {
      email,
      username,
      passwordHash,
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      profile: { create: {} },
      chessRating: { create: {} }
    }
  });
  console.info("Bootstrap super-admin created.");
  await seedPlatformCatalog();
  console.info("Default game catalog, achievements, and rewards are ready.");
}

main()
  .catch((error: unknown) => {
    console.error("Database bootstrap failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
