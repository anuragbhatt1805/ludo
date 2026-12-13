import { after } from "next/server";
import { createAdminSupabaseClient } from "./supabase";

export interface RoomSyncSignal {
  kind: "lobby" | "state";
  lobbyVersion?: number;
  version?: number;
}

const BROADCAST_TIMEOUT_MS = 1500;

/**
 * Sends a lightweight broadcast ping on `room:<roomId>` so subscribed clients
 * immediately fetch the latest authenticated room/game state.
 */
export async function broadcastRoomSync(
  roomId: string,
  signal: RoomSyncSignal,
): Promise<void> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SECRET_KEY
  ) {
    return;
  }

  let admin: ReturnType<typeof createAdminSupabaseClient>;
  try {
    admin = createAdminSupabaseClient();
  } catch {
    return;
  }

  const channel = admin.channel(`room:${roomId}`);
  try {
    await channel.httpSend("room_sync", signal, { timeout: BROADCAST_TIMEOUT_MS });
  } catch {
    // Fallback to batch REST endpoint if Realtime server is below v2.97.0
    try {
      await channel.send(
        { type: "broadcast", event: "room_sync", payload: signal },
        { timeout: BROADCAST_TIMEOUT_MS },
      );
    } catch {
      // Never fail committed room mutations on transient broadcast errors;
      // clients also have reconnect and safety-net sync timers.
    }
  } finally {
    void admin.removeChannel(channel);
  }
}

/**
 * Schedules `broadcastRoomSync` after the HTTP response is sent (via Next.js `after()`)
 * so action callers receive their committed state immediately, falling back cleanly
 * when invoked outside a Next.js request scope (e.g. unit/integration tests).
 */
export function scheduleRoomSync(roomId: string, signal: RoomSyncSignal): void {
  try {
    after(() => broadcastRoomSync(roomId, signal));
  } catch {
    void broadcastRoomSync(roomId, signal);
  }
}
