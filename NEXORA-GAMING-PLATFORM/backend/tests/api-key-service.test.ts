const mockCreate = jest.fn();

jest.mock("../src/config/database.js", () => ({
  prisma: {
    apiKey: {
      create: mockCreate
    }
  }
}));

import { createApiKey } from "../src/modules/api-keys/apiKey.service.js";
import { createApiKeySchema } from "../src/modules/api-keys/apiKey.validation.js";

describe("API key creation", () => {
  beforeEach(() => {
    mockCreate.mockReset();
  });

  it("returns the raw key once and persists only its hash", async () => {
    mockCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
      const { keyHash: _keyHash, ...safeData } = data;
      return {
        id: "c41a73ef-2a7f-4b56-8e14-8f472ef1978b",
        ...safeData,
        usageCount: 0n,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z")
      };
    });

    const input = createApiKeySchema.parse({
      name: "test integration",
      scopes: ["games:read"],
      rateLimitPerMinute: 60
    });
    const result = await createApiKey("c41a73ef-2a7f-4b56-8e14-8f472ef1978b", input);

    expect(result.apiKey).toMatch(/^nexora_live_/);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    const persistedData = mockCreate.mock.calls[0][0].data as Record<string, unknown>;
    expect(persistedData.keyHash).toBeDefined();
    expect(persistedData.keyHash).not.toBe(result.apiKey);
    expect(result.record).not.toHaveProperty("keyHash");
    expect(result.record).not.toHaveProperty("apiKey");
    expect(result.record.usageCount).toBe("0");
  });
});
