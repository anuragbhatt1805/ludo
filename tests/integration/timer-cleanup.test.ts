import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { runTickSweep } from "@/lib/server/expiry";
import { performRollAction, startRoomGame } from "@/lib/server/game-service";
import {
  createRoom,
  getRoomByCode,
  joinRoom,
  updatePlayerReady,
} from "@/lib/server/repo";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const hasLiveSupabase = Boolean(supabaseUrl && anonKey && secretKey);

describe.skipIf(!hasLiveSupabase)("Phase 5 Timer, Outage, and Cleanup (I08-I14)", () => {
  it("I08-I11: Deadline skip, miss reset, 5-miss removal, and stale heartbeat outage reset", async () => {
    const admin = createClient(supabaseUrl!, secretKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const u1 = await admin.auth.admin.createUser({ email: undefined });
    const u2 = await admin.auth.admin.createUser({ email: undefined });
    const u3 = await admin.auth.admin.createUser({ email: undefined });
    const ids = [u1.data.user!.id, u2.data.user!.id, u3.data.user!.id];

    try {
      const created = await createRoom(ids[0]!, "P1");
      await joinRoom(created.inviteCode, ids[1]!, true, "P2");
      await joinRoom(created.inviteCode, ids[2]!, true, "P3");
      const room = await getRoomByCode(created.inviteCode);
      for (const id of ids) {
        await updatePlayerReady(room, id, true);
      }

      await startRoomGame(room, ids[0]!, 4);
      const startedRoom = await getRoomByCode(created.inviteCode);

      // Keep heartbeat fresh
      await admin
        .from("system_heartbeat")
        .upsert({ id: 1, last_tick_at: new Date().toISOString() });

      // I08: Move deadline into the past -> turn skipped, miss counted
      await admin
        .from("game_states")
        .update({ deadline_at: new Date(Date.now() - 5000).toISOString() })
        .eq("room_id", startedRoom.id);

      const sweep1 = await runTickSweep();
      expect(sweep1.recovered).toBe(false);
      expect(sweep1.expiredCount).toBeGreaterThanOrEqual(1);

      const { data: stateAfterMiss } = await admin
        .from("game_states")
        .select("turn_seat, version")
        .eq("room_id", startedRoom.id)
        .single();

      // I11: Stale heartbeat (> 30s) -> fresh deadline, no miss counted
      await admin
        .from("system_heartbeat")
        .upsert({ id: 1, last_tick_at: new Date(Date.now() - 45_000).toISOString() });
      await admin
        .from("game_states")
        .update({ deadline_at: new Date(Date.now() - 5000).toISOString() })
        .eq("room_id", startedRoom.id);

      const outageSweep = await runTickSweep();
      expect(outageSweep.recovered).toBe(true);

      const { data: stateAfterOutage } = await admin
        .from("game_states")
        .select("turn_seat, version")
        .eq("room_id", startedRoom.id)
        .single();
      expect(stateAfterOutage?.turn_seat).toBe(stateAfterMiss?.turn_seat);

      // I10: Action resets miss count
      const { data: playersNow } = await admin
        .from("room_players")
        .select("*")
        .eq("room_id", startedRoom.id);
      const activePlayer = playersNow!.find(
        (p) => p.seat === stateAfterOutage?.turn_seat,
      )!;
      await admin
        .from("room_players")
        .update({ miss_count: 3 })
        .eq("room_id", startedRoom.id)
        .eq("user_id", activePlayer.user_id);

      await performRollAction(
        startedRoom,
        { ...activePlayer, miss_count: 3 },
        crypto.randomUUID(),
        Number(stateAfterOutage?.version),
      );
      const { data: resetPlayer } = await admin
        .from("room_players")
        .select("miss_count")
        .eq("room_id", startedRoom.id)
        .eq("user_id", activePlayer.user_id)
        .single();
      expect(resetPlayer?.miss_count).toBe(0);

      // I09: 5th miss removes player and ranks last
      const { data: gsBefore5 } = await admin
        .from("game_states")
        .select("turn_seat")
        .eq("room_id", startedRoom.id)
        .single();
      const targetPlayer = playersNow!.find(
        (p) => p.seat === gsBefore5?.turn_seat,
      )!;

      await admin
        .from("room_players")
        .update({ miss_count: 4 })
        .eq("room_id", startedRoom.id)
        .eq("user_id", targetPlayer.user_id);
      await admin
        .from("game_states")
        .update({ deadline_at: new Date(Date.now() - 5000).toISOString() })
        .eq("room_id", startedRoom.id);

      await runTickSweep();
      const { data: removedPlayer } = await admin
        .from("room_players")
        .select("state, miss_count")
        .eq("room_id", startedRoom.id)
        .eq("user_id", targetPlayer.user_id)
        .single();
      expect(removedPlayer?.state).toBe("removed");
      expect(removedPlayer?.miss_count).toBe(5);
    } finally {
      for (const id of ids) {
        await admin.auth.admin.deleteUser(id);
      }
    }
  });

  it("I12-I14: Old room cleanup deletes 32-day room, keeps 20-day room and preserves match_history/profiles", async () => {
    const admin = createClient(supabaseUrl!, secretKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const u = await admin.auth.admin.createUser({
      email: `hist-${Date.now()}@example.com`,
      email_confirm: true,
    });
    const userId = u.data.user!.id;

    try {
      const oldRoom = await createRoom(userId, "HistoryUser");
      const recentRoom = await createRoom(userId, "HistoryUser");

      const daysAgo = (days: number) =>
        new Date(Date.now() - days * 86_400_000).toISOString();

      await admin
        .from("rooms")
        .update({ created_at: daysAgo(32) })
        .eq("id", oldRoom.snapshot.roomId);
      await admin
        .from("rooms")
        .update({ created_at: daysAgo(20) })
        .eq("id", recentRoom.snapshot.roomId);

      await admin.from("match_history").insert({
        user_id: userId,
        room_id: oldRoom.snapshot.roomId,
        players: 4,
        rank: 1,
      });

      const { data: deletedCount, error } = await admin.rpc("cleanup_old_rooms");
      expect(error).toBeNull();
      expect(Number(deletedCount)).toBeGreaterThanOrEqual(1);

      // I12: 32-day room gone
      const { data: gone } = await admin
        .from("rooms")
        .select("id")
        .eq("id", oldRoom.snapshot.roomId)
        .maybeSingle();
      expect(gone).toBeNull();

      // I14: 20-day room kept
      const { data: kept } = await admin
        .from("rooms")
        .select("id")
        .eq("id", recentRoom.snapshot.roomId)
        .maybeSingle();
      expect(kept?.id).toBe(recentRoom.snapshot.roomId);

      // I13: Profile and match history remain
      const { data: prof } = await admin
        .from("profiles")
        .select("display_name")
        .eq("user_id", userId)
        .single();
      expect(prof?.display_name).toBe("HistoryUser");

      const { data: hist } = await admin
        .from("match_history")
        .select("rank")
        .eq("user_id", userId)
        .eq("room_id", oldRoom.snapshot.roomId)
        .single();
      expect(hist?.rank).toBe(1);
    } finally {
      await admin.auth.admin.deleteUser(userId);
    }
  });
});
