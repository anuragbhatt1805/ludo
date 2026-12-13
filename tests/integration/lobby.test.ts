import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import {
  createRoom,
  joinRoom,
  leaveLobbyRoom,
  updatePlayerColour,
  updatePlayerReady,
} from "@/lib/server/repo";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const hasLiveSupabase = Boolean(supabaseUrl && anonKey && secretKey);

describe.skipIf(!hasLiveSupabase)("Phase 3 Lobby Integration (I01-I04)", () => {
  it("I01 & I02: Guest creates, another joins, duplicate colour rejected", async () => {
    const admin = createClient(supabaseUrl!, secretKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const u1 = await admin.auth.admin.createUser({ email: undefined });
    const u2 = await admin.auth.admin.createUser({ email: undefined });
    const hostId = u1.data.user!.id;
    const guestId = u2.data.user!.id;

    try {
      const created = await createRoom(hostId, "HostGuest");
      expect(created.inviteCode).toHaveLength(8);
      expect(created.snapshot.players).toHaveLength(1);

      const joined = await joinRoom(created.inviteCode, guestId, true, "FriendGuest");
      expect(joined.snapshot.players).toHaveLength(2);

      // Host has red; guest selecting red must be rejected (I02)
      await expect(
        updatePlayerColour(
          {
            id: created.snapshot.roomId,
            invite_code: created.inviteCode,
            host_id: hostId,
            house_count: null,
            status: "lobby",
            lobby_version: 2,
            created_at: new Date().toISOString(),
          },
          guestId,
          "red",
        ),
      ).rejects.toMatchObject({ code: "COLOUR_TAKEN" });

      await updatePlayerReady(
        {
          id: created.snapshot.roomId,
          invite_code: created.inviteCode,
          host_id: hostId,
          house_count: null,
          status: "lobby",
          lobby_version: 2,
          created_at: new Date().toISOString(),
        },
        hostId,
        true,
      );

      // Host leaving transfers host to longest-waiting guest (FR-11)
      await leaveLobbyRoom(
        {
          id: created.snapshot.roomId,
          invite_code: created.inviteCode,
          host_id: hostId,
          house_count: null,
          status: "lobby",
          lobby_version: 3,
          created_at: new Date().toISOString(),
        },
        hostId,
      );

      const { data: roomAfter } = await admin
        .from("rooms")
        .select("host_id")
        .eq("id", created.snapshot.roomId)
        .single();
      expect(roomAfter?.host_id).toBe(guestId);
    } finally {
      await admin.auth.admin.deleteUser(hostId);
      await admin.auth.admin.deleteUser(guestId);
    }
  });

  it("I04: Joining a full room (8 players) is rejected", async () => {
    const admin = createClient(supabaseUrl!, secretKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const users: string[] = [];
    for (let i = 0; i < 9; i += 1) {
      const res = await admin.auth.admin.createUser({ email: undefined });
      users.push(res.data.user!.id);
    }

    try {
      const created = await createRoom(users[0]!, "Player0");
      for (let i = 1; i < 8; i += 1) {
        await joinRoom(created.inviteCode, users[i]!, true, `Player${i}`);
      }
      await expect(
        joinRoom(created.inviteCode, users[8]!, true, "ExtraPlayer"),
      ).rejects.toMatchObject({ code: "ROOM_FULL" });
    } finally {
      for (const id of users) {
        await admin.auth.admin.deleteUser(id);
      }
    }
  });
});
