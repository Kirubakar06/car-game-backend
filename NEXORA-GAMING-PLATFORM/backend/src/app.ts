import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { corsMiddleware } from "./config/cors.js";
import { environment } from "./config/environment.js";
import { logger } from "./config/logger.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { apiKeyRouter } from "./modules/api-keys/apiKey.routes.js";
import { gameRouter } from "./modules/games/game.routes.js";
import { userRouter } from "./modules/users/user.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { socialRouter } from "./modules/social/social.routes.js";
import { sendError } from "./utils/apiResponse.js";

const openApiPath = resolve(__dirname, "documentation/openapi.yaml");
const openApiDocument = YAML.parse(readFileSync(openApiPath, "utf8")) as Record<string, unknown>;

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(corsMiddleware);
app.use(express.json({ limit: "1mb" }));
app.use(pinoHttp({ logger }));
app.use(rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false
}));

app.get("/health", (_request, response) => {
  response.status(200).json({ success: true, status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api-docs.json", (_request, response) => {
  response.json(openApiDocument);
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.use(`${environment.API_PREFIX}/health`, healthRouter);
app.use(`${environment.API_PREFIX}/auth`, authRouter);
app.use(`${environment.API_PREFIX}/admin/api-keys`, apiKeyRouter);
app.use(`${environment.API_PREFIX}/games`, gameRouter);
app.use(`${environment.API_PREFIX}/users`, userRouter);
app.use(`${environment.API_PREFIX}/admin`, adminRouter);
app.use(`${environment.API_PREFIX}`, socialRouter);

app.use((_request, response) => {
  sendError(response, "Route not found", "NOT_FOUND", 404);
});

app.use(errorHandler);
