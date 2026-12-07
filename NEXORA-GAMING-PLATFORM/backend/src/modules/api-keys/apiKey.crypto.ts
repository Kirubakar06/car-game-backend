import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const KEY_PREFIX = "nexora_live_";

export function generateApiKey(): string {
  return `${KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
}

export function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey, "utf8").digest("hex");
}

export function apiKeyMatches(apiKey: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashApiKey(apiKey), "hex");
  const expected = Buffer.from(storedHash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function apiKeyPrefix(apiKey: string): string {
  return apiKey.slice(0, KEY_PREFIX.length + 8);
}
