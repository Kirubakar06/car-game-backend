import request from "supertest";
import { app } from "../src/app.js";

describe("new feature route access controls", () => {
  it.each([
    ["get", "/api/v1/games/cars"],
    ["get", "/api/v1/users/me"],
    ["post", "/api/v1/friends/requests"],
    ["get", "/api/v1/notifications"],
    ["get", "/api/v1/leaderboards/CAR_RACING"],
    ["post", "/api/v1/admin/catalog/cars"]
  ] as const)("requires authentication for %s %s", async (method, path) => {
    const response = method === "get"
      ? await request(app).get(path)
      : await request(app).post(path).send({});
    expect(response.status).toBe(401);
  });

  it("rejects a malformed API key before exposing game catalogs", async () => {
    const response = await request(app)
      .get("/api/v1/games/cars")
      .set("X-API-Key", "nexora_live_invalid");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("API_KEY_INVALID");
  });
});
