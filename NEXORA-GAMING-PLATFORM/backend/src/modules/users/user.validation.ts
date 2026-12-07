import { z } from "zod";

export const updateProfileSchema = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9_.-]{3,32}$/).optional(),
  profilePicture: z.string().url().max(2048).nullable().optional()
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field must be provided");
