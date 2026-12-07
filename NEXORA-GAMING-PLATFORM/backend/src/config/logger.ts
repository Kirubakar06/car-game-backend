import pino from "pino";
import { environment } from "./environment.js";

export const logger = pino({
  level: environment.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers.x-api-key",
      "*.password",
      "*.refreshToken",
      "*.accessToken"
    ],
    censor: "[REDACTED]"
  },
  ...(environment.NODE_ENV === "development"
    ? { transport: { target: "pino-pretty", options: { colorize: true } } }
    : {})
});
