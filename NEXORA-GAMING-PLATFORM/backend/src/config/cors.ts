import cors from "cors";
import { environment } from "./environment.js";

export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || environment.corsOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-API-Key"]
});
