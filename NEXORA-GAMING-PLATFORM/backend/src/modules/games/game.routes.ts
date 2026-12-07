import { Router } from "express";
import { authenticateUserOrApiKey, requireApiKeyScopeIfPresent } from "../../middleware/authenticateUserOrApiKey.js";
import {
  advanceCheckpointController,
  createChessMatchController,
  createRaceController,
  finishRaceController,
  getChessMatchController,
  joinChessMatchController,
  joinRaceController,
  listBikesController,
  listCarsController,
  listChessMatchesController,
  listRacesController,
  listTracksController,
  playChessMoveController,
  startRaceController
} from "./game.controller.js";

export const gameRouter = Router();

gameRouter.get("/cars", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("games:read"), listCarsController);
gameRouter.get("/bikes", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("games:read"), listBikesController);
gameRouter.get("/tracks", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("games:read"), listTracksController);
gameRouter.get("/races", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("games:read"), listRacesController);
gameRouter.post("/races", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("races:write"), createRaceController);
gameRouter.post("/races/:id/join", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("races:write"), joinRaceController);
gameRouter.post("/races/:id/start", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("races:write"), startRaceController);
gameRouter.post("/races/:id/checkpoints", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("races:write"), advanceCheckpointController);
gameRouter.post("/races/:id/finish", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("races:write"), finishRaceController);
gameRouter.get("/chess", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("chess:play"), listChessMatchesController);
gameRouter.post("/chess", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("chess:play"), createChessMatchController);
gameRouter.get("/chess/:id", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("chess:play"), getChessMatchController);
gameRouter.post("/chess/:id/join", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("chess:play"), joinChessMatchController);
gameRouter.post("/chess/:id/moves", authenticateUserOrApiKey, requireApiKeyScopeIfPresent("chess:play"), playChessMoveController);
