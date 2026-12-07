import { Chess } from "chess.js";
import { ChessStatus } from "@prisma/client";

const mockChessMatchFindUnique = jest.fn();
const mockChessMatchUpdateMany = jest.fn();
const mockChessMoveCreate = jest.fn();
const mockTransaction = jest.fn();

jest.mock("../src/config/database.js", () => ({
  prisma: {
    chessMatch: { findUnique: mockChessMatchFindUnique },
    $transaction: mockTransaction
  }
}));

import { playChessMove } from "../src/modules/games/game.service.js";

type TestTransaction = {
  chessMatch: { updateMany: jest.Mock };
  chessMove: { create: jest.Mock };
};

const whitePlayerId = "c41a73ef-2a7f-4b56-8e14-8f472ef1978b";
const blackPlayerId = "d51a73ef-2a7f-4b56-8e14-8f472ef1978b";

function inProgressMatch() {
  return {
    id: "match-id",
    status: ChessStatus.IN_PROGRESS,
    whitePlayerId,
    blackPlayerId,
    fen: new Chess().fen(),
    moves: []
  };
}

describe("chess move service", () => {
  beforeEach(() => {
    mockChessMatchFindUnique.mockReset();
    mockChessMatchUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mockChessMoveCreate.mockReset().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => data);
    mockTransaction.mockReset().mockImplementation(
      async (callback: (transaction: TestTransaction) => Promise<unknown>) =>
        callback({
          chessMatch: { updateMany: mockChessMatchUpdateMany },
          chessMove: { create: mockChessMoveCreate }
        })
    );
  });

  it("accepts a legal move, updates the FEN, and stores the move", async () => {
    mockChessMatchFindUnique.mockResolvedValue(inProgressMatch());

    const result = await playChessMove("match-id", whitePlayerId, { from: "e2", to: "e4" });

    expect(result.move).toMatchObject({ san: "e4", from: "e2", to: "e4" });
    expect(result.fen).toBe(new Chess("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1").fen());
    expect(mockChessMoveCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ matchId: "match-id", playerId: whitePlayerId, ply: 1, san: "e4" })
    });
  });

  it("rejects moves from the player whose turn it is not", async () => {
    mockChessMatchFindUnique.mockResolvedValue(inProgressMatch());

    await expect(playChessMove("match-id", blackPlayerId, { from: "e7", to: "e5" })).rejects.toMatchObject({
      statusCode: 403,
      code: "CHESS_TURN_DENIED"
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rejects illegal chess moves without changing match state", async () => {
    mockChessMatchFindUnique.mockResolvedValue(inProgressMatch());

    await expect(playChessMove("match-id", whitePlayerId, { from: "e2", to: "e5" })).rejects.toMatchObject({
      statusCode: 400,
      code: "ILLEGAL_CHESS_MOVE"
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });
});
