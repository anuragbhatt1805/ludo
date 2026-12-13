import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/internal/tick/route";

describe("Internal tick secret check (S11)", () => {
  it("rejects missing or invalid x-tick-secret header with 403", async () => {
    const prev = process.env.TICK_SECRET;
    process.env.TICK_SECRET = "super-secret-tick";

    try {
      const noHeader = new Request("http://localhost:3000/api/internal/tick", {
        method: "POST",
      });
      expect((await POST(noHeader)).status).toBe(403);

      const wrongHeader = new Request("http://localhost:3000/api/internal/tick", {
        method: "POST",
        headers: { "x-tick-secret": "wrong-secret" },
      });
      expect((await POST(wrongHeader)).status).toBe(403);
    } finally {
      process.env.TICK_SECRET = prev;
    }
  });
});
