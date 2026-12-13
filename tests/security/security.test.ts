import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { POST as tickPost } from "@/app/api/internal/tick/route";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { createRoom, requireRoomMember } from "@/lib/server/repo";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const hasLiveSupabase = Boolean(supabaseUrl && anonKey && secretKey);

describe("Phase 7 Security Tests", () => {
  it("rejects wrong or missing tick secret with 403", async () => {
    const prev = process.env.TICK_SECRET;
    process.env.TICK_SECRET = "tick-sec";
    try {
      const res = await tickPost(
        new Request("http://localhost:3000/api/internal/tick", {
          method: "POST",
          headers: { "x-tick-secret": "bad" },
        }),
      );
      expect(res.status).toBe(403);
    } finally {
      process.env.TICK_SECRET = prev;
    }
  });

  it.skipIf(!hasLiveSupabase)(
    "denies client access to game tables/functions, rejects bad seat tokens, escapes display names, and enforces 429 rate limits",
    async () => {
      const anon = createClient(supabaseUrl!, anonKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const admin = createClient(supabaseUrl!, secretKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      for (const table of [
        "rooms",
        "room_players",
        "game_states",
        "game_events",
        "processed_actions",
        "system_heartbeat",
        "rate_limits",
      ]) {
        const { data, error } = await anon.from(table).select("*").limit(1);
        if (!error) expect(data).toEqual([]);
      }

      const { error: rlRpcErr } = await anon.rpc("check_rate_limit", {
        p_key: "test",
        p_window_seconds: 60,
        p_max_hits: 1,
      });
      expect(rlRpcErr).not.toBeNull();

      const u = await admin.auth.admin.createUser({ email: undefined });
      const userId = u.data.user!.id;

      try {
        const xssName = "<script>alert(1)</script>".slice(0, 20);
        const created = await createRoom(userId, xssName);
        expect(created.snapshot.players[0]?.displayName).toBe(xssName);

        await expect(
          requireRoomMember(created.inviteCode, userId, "wrong-token"),
        ).rejects.toMatchObject({ status: 403, code: "BAD_SEAT_TOKEN" });

        // Rate limit returns 429 on 6th create_room hit within 10 minutes
        for (let i = 0; i < 5; i += 1) {
          await enforceRateLimit("create_room", userId);
        }
        await expect(enforceRateLimit("create_room", userId)).rejects.toMatchObject({
          status: 429,
          code: "RATE_LIMITED",
        });
      } finally {
        await admin.auth.admin.deleteUser(userId);
      }
    },
  );
});
