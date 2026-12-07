import type { UserRole } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        role: UserRole;
      };
      apiKey?: {
        id: string;
        userId: string;
        scopes: string[];
        rateLimitPerMinute: number;
      };
    }
  }
}

export {};
