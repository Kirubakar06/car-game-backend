import request from "supertest";
import { app } from "../src/app.js";

describe("health and API documentation", () => {
  it("reports API liveness without requiring external services", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true, status: "ok" });
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
  });

  it("serves the parsed OpenAPI document", async () => {
    const response = await request(app).get("/api-docs.json");

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.paths["/health"]).toBeDefined();
  });

  it("returns the standard error shape for unknown routes", async () => {
    const response = await request(app).get("/not-a-route");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: "NOT_FOUND" }
    });
  });

  it("returns a client error for malformed JSON request bodies", async () => {
    const response = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{");

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: "INVALID_JSON" }
    });
  });

});
