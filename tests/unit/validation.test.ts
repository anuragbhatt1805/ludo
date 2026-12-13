import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/server/errors";
import {
  assertSameOrigin,
  createRoomSchema,
  parseJsonBody,
} from "@/lib/server/validation";

describe("Server validation helpers", () => {
  it("enforces displayName 2..20 char limits and trims whitespace", () => {
    expect(createRoomSchema.safeParse({ displayName: "A" }).success).toBe(false);
    expect(createRoomSchema.safeParse({ displayName: "A".repeat(21) }).success).toBe(false);
    const ok = createRoomSchema.safeParse({ displayName: "  Anurag  " });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.displayName).toBe("Anurag");
    }
  });

  it("rejects request bodies larger than 4 KB", async () => {
    const bigPayload = JSON.stringify({ displayName: "Player", pad: "x".repeat(4200) });
    const req = new Request("http://localhost:3000/api/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: bigPayload,
    });
    await expect(parseJsonBody(req, createRoomSchema)).rejects.toThrow(ApiError);
  });

  it("rejects mismatched Origin headers", () => {
    const req = new Request("http://localhost:3000/api/rooms", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example.com",
      },
    });
    expect(() => assertSameOrigin(req)).toThrow(ApiError);
  });
});
