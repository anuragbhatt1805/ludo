import crypto from "node:crypto";
import { applyTimeout } from "@/lib/game";
import type { GameStateRow } from "./game-service";
import { computeFinalRanks } from "./ranks";
import { broadcastRoomSync } from "./realtime";
import type { RoomPlayerRow } from "./repo";
import { createAdminSupabaseClient } from "./supabase";

const HEARTBEAT_STALE_MS = 30_000;
const TURN_TIMEOUT_MS = 30_000;

export async function isHeartbeatStale(nowMs = Date.now()): Promise<boolean> {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("system_heartbeat")
    .select("last_tick_at")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    return true;
  }
  const lastMs = Date.parse(data.last_tick_at);
  return Number.isNaN(lastMs) || nowMs - lastMs > HEARTBEAT_STALE_MS;
}

export async function recoverAfterOutage(): Promise<number> {
  const admin = createAdminSupabaseClient();
  const freshDeadline = new Date(Date.now() + TURN_TIMEOUT_MS).toISOString();

  const { data, error } = await admin
    .from("game_states")
    .update({ deadline_at: freshDeadline })
    .not("deadline_at", "is", null)
    .select("room_id");

  if (error) throw error;
  return data?.length ?? 0;
}

export async function processExpiredRoom(roomId: string): Promise<boolean> {
  const nowMs = Date.now();
  if (await isHeartbeatStale(nowMs)) {
    await recoverAfterOutage();
    return false;
  }

  const admin = createAdminSupabaseClient();
  const { data: stateRow, error: stateErr } = await admin
    .from("game_states")
    .select("*")
    .eq("room_id", roomId)
    .maybeSingle();

  if (stateErr || !stateRow) return false;
  const typed = stateRow as GameStateRow;
  if (!typed.deadline_at || typed.state.phase === "finished") {
    return false;
  }

  const deadlineMs = Date.parse(typed.deadline_at);
  if (Number.isNaN(deadlineMs) || deadlineMs > nowMs) {
    return false;
  }

  const { data: rawPlayers, error: playersErr } = await admin
    .from("room_players")
    .select("*")
    .eq("room_id", roomId);
  if (playersErr || !rawPlayers) return false;

  const players = rawPlayers as RoomPlayerRow[];
  const turnPlayer = players.find((p) => p.seat === typed.state.turnSeat);
  if (!turnPlayer) return false;

  const timeoutResult = applyTimeout(typed.state, turnPlayer.miss_count);
  const isFinished = timeoutResult.state.phase === "finished";
  const nextDeadline = isFinished
    ? null
    : new Date(Date.now() + TURN_TIMEOUT_MS).toISOString();

  const adjustedPlayers = players.map((p) =>
    p.user_id === turnPlayer.user_id
      ? {
          ...p,
          miss_count: timeoutResult.newMissCount,
          state: timeoutResult.removed ? ("removed" as const) : p.state,
        }
      : p,
  );

  const playerUpdates = isFinished
    ? computeFinalRanks(adjustedPlayers, timeoutResult.state)
    : [
        {
          user_id: turnPlayer.user_id,
          miss_count: timeoutResult.newMissCount,
          state: timeoutResult.removed ? "removed" : turnPlayer.state,
        },
      ];

  const { error: rpcErr } = await admin.rpc("commit_game", {
    p_room_id: roomId,
    p_expected_version: Number(typed.version),
    p_action_id: crypto.randomUUID(),
    p_state: timeoutResult.state,
    p_turn_seat: timeoutResult.state.turnSeat,
    p_deadline_at: nextDeadline,
    p_events: timeoutResult.events,
    p_player_updates: playerUpdates,
    p_room_status: isFinished ? "finished" : null,
  });

  if (rpcErr) {
    if (rpcErr.message.includes("VERSION_CONFLICT")) {
      return false;
    }
    throw rpcErr;
  }

  await broadcastRoomSync(roomId, {
    kind: "state",
    version: Number(typed.version) + 1,
  });

  return true;
}

export async function runTickSweep(): Promise<{
  recovered: boolean;
  expiredCount: number;
}> {
  const admin = createAdminSupabaseClient();
  const now = new Date();
  const stale = await isHeartbeatStale(now.getTime());

  const { error: hbErr } = await admin
    .from("system_heartbeat")
    .upsert({ id: 1, last_tick_at: now.toISOString() }, { onConflict: "id" });
  if (hbErr) throw hbErr;

  if (stale) {
    const resetCount = await recoverAfterOutage();
    return { recovered: true, expiredCount: resetCount };
  }

  const { data: expiredRows, error: queryErr } = await admin
    .from("game_states")
    .select("room_id")
    .not("deadline_at", "is", null)
    .lte("deadline_at", now.toISOString());
  if (queryErr) throw queryErr;

  let expiredCount = 0;
  for (const row of expiredRows ?? []) {
    const processed = await processExpiredRoom(row.room_id as string);
    if (processed) {
      expiredCount += 1;
    }
  }

  return { recovered: false, expiredCount };
}
