import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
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

describe.skipIf(!hasLiveSupabase)("Phase 4 Gameplay Integration (I03, I05-I07)", () => {
  it("I03, I05, I06, I07: Start validation, idempotent actionId, version conflict, and out-of-turn 403", async () => {
    const admin = createClient(supabaseUrl!, secretKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const u1 = await admin.auth.admin.createUser({ email: undefined });
    const u2 = await admin.auth.admin.createUser({ email: undefined });
    const hostId = u1.data.user!.id;
    const p2Id = u2.data.user!.id;

    try {
      const created = await createRoom(hostId, "Host");
      await joinRoom(created.inviteCode, p2Id, true, "Player2");
      const room = await getRoomByCode(created.inviteCode);

      // I03: non-host rejected, unready rejected
      await expect(startRoomGame(room, p2Id, 4)).rejects.toMatchObject({
        code: "NOT_HOST",
      });
      await expect(startRoomGame(room, hostId, 4)).rejects.toMatchObject({
        code: "INVALID_REQUEST",
      });

      await updatePlayerReady(room, hostId, true);
      await updatePlayerReady(room, p2Id, true);

      const started = await startRoomGame(room, hostId, 4);
      const startedRoom = await getRoomByCode(created.inviteCode);

      const { data: players } = await admin
        .from("room_players")
        .select("*")
        .eq("room_id", startedRoom.id);
      const activePlayer = players!.find(
        (p) => p.seat === started.state.turnSeat,
      )!;
      const otherPlayer = players!.find(
        (p) => p.seat !== started.state.turnSeat,
      )!;

      // I07: Move/roll out of turn -> 403
      await expect(
        performRollAction(startedRoom, otherPlayer, crypto.randomUUID(), 1),
      ).rejects.toMatchObject({ status: 403, code: "NOT_YOUR_TURN" });

      // I05: Same action ID twice -> applied once
      const actionId = crypto.randomUUID();
      const first = await performRollAction(startedRoom, activePlayer, actionId, 1);
      const second = await performRollAction(startedRoom, activePlayer, actionId, 1);
      expect(second.version).toBe(first.version);

      // I06: Two saves with the same stale version -> rejected with VERSION_CONFLICT
      if (first.state.phase === "rolling") {
        await expect(
          performRollAction(
            startedRoom,
            activePlayer,
            crypto.randomUUID(),
            1,
          ),
        ).rejects.toMatchObject({ status: 409, code: "VERSION_CONFLICT" });
      }
    } finally {
      await admin.auth.admin.deleteUser(hostId);
      await admin.auth.admin.deleteUser(p2Id);
    }
  });
});
