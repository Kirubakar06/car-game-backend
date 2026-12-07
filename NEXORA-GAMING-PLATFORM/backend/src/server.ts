import { createServer } from "node:http";
import { app } from "./app.js";
import { environment } from "./config/environment.js";
import { prisma } from "./config/database.js";
import { redis } from "./config/redis.js";
import { logger } from "./config/logger.js";

const server = createServer(app);

server.on("error", (error) => {
  logger.fatal({ err: error }, "HTTP server could not start or encountered a fatal error");
  process.exitCode = 1;
});

server.listen(environment.PORT, () => {
  logger.info({ port: environment.PORT }, "Nexora API server started");
});

let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info({ signal }, "Graceful shutdown started");

  const forceExitTimer = setTimeout(() => {
    logger.error("Graceful shutdown timed out");
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  server.close(async (serverError) => {
    try {
      await Promise.all([
        prisma.$disconnect(),
        redis?.quit() ?? Promise.resolve()
      ]);
      clearTimeout(forceExitTimer);
      if (serverError) {
        logger.error({ err: serverError }, "HTTP server failed to close cleanly");
        process.exitCode = 1;
        return;
      }
      logger.info("Graceful shutdown completed");
    } catch (error) {
      logger.error({ err: error }, "Failed to close application resources");
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
