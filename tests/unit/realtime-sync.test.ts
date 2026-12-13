import { describe, expect, it } from "vitest";
import { broadcastRoomSync } from "@/lib/server/realtime";

describe("broadcastRoomSync", () => {
  it("resolves cleanly when Supabase environment variables are absent", async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevSecret = process.env.SUPABASE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;

    try {
      await expect(
        broadcastRoomSync("00000000-0000-0000-0000-000000000001", {
          kind: "state",
          version: 2,
        }),
      ).resolves.toBeUndefined();
    } finally {
      if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      if (prevSecret !== undefined) process.env.SUPABASE_SECRET_KEY = prevSecret;
    }
  });
});
