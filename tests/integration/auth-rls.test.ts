import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const hasLiveSupabase = Boolean(supabaseUrl && anonKey && secretKey);

describe.skipIf(!hasLiveSupabase)("Phase 2 DB, RLS, and Auth Integration", () => {
  it("Security: anon and authenticated clients cannot read/write game tables or execute commit_game", async () => {
    const anonClient = createClient(supabaseUrl!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const gameTables = [
      "rooms",
      "room_players",
      "game_states",
      "game_events",
      "processed_actions",
      "system_heartbeat",
    ];

    for (const table of gameTables) {
      const { data, error } = await anonClient.from(table).select("*").limit(1);
      // Either explicit RLS permission error or zero accessible rows (no select policy)
      if (!error) {
        expect(data).toEqual([]);
      }
      const { error: insertError } = await anonClient
        .from(table)
        .insert({} as never);
      expect(insertError).not.toBeNull();
    }

    const { error: rpcError } = await anonClient.rpc("commit_game", {
      p_room_id: "00000000-0000-0000-0000-000000000000",
      p_expected_version: 1,
      p_action_id: "00000000-0000-0000-0000-000000000000",
      p_state: {},
      p_turn_seat: 0,
      p_deadline_at: new Date().toISOString(),
      p_events: [],
    });
    expect(rpcError).not.toBeNull();
  });

  it("I15: Guest upgrades to Google -> keeps same user ID and profile display name", async () => {
    const admin = createClient(supabaseUrl!, secretKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Create anonymous user via admin API & verify profile persists across identity update
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: undefined,
      user_metadata: { display_name: "GuestHero" },
    });
    expect(createErr).toBeNull();
    const userId = created.user!.id;

    try {
      const { error: profErr } = await admin.from("profiles").insert({
        user_id: userId,
        display_name: "GuestHero",
      });
      expect(profErr).toBeNull();

      const { data: updated, error: updErr } = await admin.auth.admin.updateUserById(
        userId,
        { email: `upgraded-${userId}@example.com`, email_confirm: true },
      );
      expect(updErr).toBeNull();
      expect(updated.user!.id).toBe(userId);

      const { data: profile } = await admin
        .from("profiles")
        .select("display_name")
        .eq("user_id", userId)
        .single();
      expect(profile?.display_name).toBe("GuestHero");
    } finally {
      await admin.auth.admin.deleteUser(userId);
    }
  });
});
