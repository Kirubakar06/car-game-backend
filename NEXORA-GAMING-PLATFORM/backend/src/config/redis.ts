import Redis from "ioredis";
import { environment } from "./environment.js";

export const redis = environment.REDIS_URL
  ? new Redis(environment.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false
    })
  : null;

export async function checkRedisConnection(): Promise<void> {
  if (!redis) {
    throw new Error("REDIS_URL is not configured");
  }
  if (redis.status === "wait") {
    await redis.connect();
  }
  const response = await redis.ping();
  if (response !== "PONG") {
    throw new Error("Redis health check returned an unexpected response");
  }
}
