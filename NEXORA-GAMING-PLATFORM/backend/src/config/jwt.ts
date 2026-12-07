import jwt, { type JwtPayload } from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import { environment } from "./environment.js";
import { ApiError } from "../utils/ApiError.js";

const ISSUER = "nexora-gaming-platform";
const AUDIENCE = "nexora-clients";

function accessSecret(): string {
  if (!environment.JWT_ACCESS_SECRET) {
    throw new Error("JWT_ACCESS_SECRET is not configured");
  }
  return environment.JWT_ACCESS_SECRET;
}

export function createAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ role }, accessSecret(), {
    subject: userId,
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: environment.JWT_ACCESS_TTL_SECONDS,
    algorithm: "HS256"
  });
}

export function verifyAccessToken(token: string): { userId: string; role: UserRole } {
  try {
    const payload = jwt.verify(token, accessSecret(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"]
    }) as JwtPayload;
    if (
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string" ||
      !Object.values(UserRole).includes(payload.role as UserRole)
    ) {
      throw new Error("Invalid access token claims");
    }
    return { userId: payload.sub, role: payload.role as UserRole };
  } catch {
    throw new ApiError(401, "INVALID_ACCESS_TOKEN", "Authentication is required");
  }
}
