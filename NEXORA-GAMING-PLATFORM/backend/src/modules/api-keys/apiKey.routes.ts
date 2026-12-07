import { Router } from "express";
import { UserRole } from "@prisma/client";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  createApiKeyController,
  getApiKeyController,
  listApiKeysController,
  revokeApiKeyController,
  rotateApiKeyController,
  updateApiKeyController
} from "./apiKey.controller.js";

export const apiKeyRouter = Router();

apiKeyRouter.use(authenticate, authorize(UserRole.SUPER_ADMIN, UserRole.ADMIN));
apiKeyRouter.post("/", createApiKeyController);
apiKeyRouter.get("/", listApiKeysController);
apiKeyRouter.get("/:id", getApiKeyController);
apiKeyRouter.post("/:id/rotate", rotateApiKeyController);
apiKeyRouter.patch("/:id", updateApiKeyController);
apiKeyRouter.delete("/:id", revokeApiKeyController);
