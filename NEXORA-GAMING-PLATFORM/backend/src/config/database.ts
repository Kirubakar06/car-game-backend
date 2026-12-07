import { PrismaClient } from "@prisma/client";
import { environment } from "./environment.js";

export const prisma = new PrismaClient({
  log: environment.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
});

export async function checkDatabaseConnection(): Promise<void> {
  if (!environment.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }
  await prisma.$queryRaw`SELECT 1`;
}
