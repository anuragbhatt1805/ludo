import crypto from "node:crypto";
import {
  GHAR_PROGRESS,
  applyMove,
  applyRoll,
  createInitialState,
  legalMoves,
  validatePlayerAndHouseCount,
  type GameEvent,
  type GameState,
  type Move,
  RuleError,
} from "@/lib/game";
import { ApiError } from "./errors";
import {
  bumpLobbyVersion,
  getRoomSnapshot,
  type RoomPlayerRow,
  type RoomRow,
  type RoomSnapshot,
} from "./repo";
import { createAdminSupabaseClient } from "./supabase";

const TURN_TIMEOUT_MS = 30_000;

export interface GameStateRow {
  room_id: string;
  version: number;
  state: GameState;
  turn_seat: number;
  deadline_at: string | null;
}

export interface GamePayload {
  version: number;
  state: GameState;
  deadlineAt: string | null;
  serverTime: string;
  events: GameEvent[];
  room: RoomSnapshot;
}

function runOpeningRollOff(seats: number[]): {
  winnerSeat: number;
  rolls: Record<string, number[]>;
} {
  const rolls: Record<string, number[]> = {};
  for (const s of seats) {
    rolls[String(s)] = [];
  }

  let contenders = [...seats];
  while (contenders.length > 1) {
    let best = 0;
    let tied: number[] = [];
    for (const seat of contenders) {
      const die = crypto.randomInt(1, 7);
      rolls[String(seat)]!.push(die);
      if (die > best) {
        best = die;
        tied = [seat];
      } else if (die === best) {
        tied.push(seat);
      }
    }
    contenders = tied;
  }

  return { winnerSeat: contenders[0]!, rolls };
}

export function computeFinalRanks(
  players: RoomPlayerRow[],
  state: GameState,
): { user_id: string; miss_count: number; state: string; rank: number }[] {
  const seatToPlayer = new Map(players.map((p) => [p.seat, p]));
  const total = players.length;
  const updates: { user_id: string; miss_count: number; state: string; rank: number }[] = [];

  state.finishOrder.forEach((seat, idx) => {
    const p = seatToPlayer.get(seat);
    if (!p) return;
    updates.push({
      user_id: p.user_id,
      miss_count: p.miss_count,
      state: "finished",
      rank: idx + 1,
    });
  });

  // First removed player ranks last (FR-18 / ludo-rules.md §12)
  state.removedOrder.forEach((seat, idx) => {
    const p = seatToPlayer.get(seat);
    if (!p) return;
    updates.push({
      user_id: p.user_id,
      miss_count: p.miss_count,
      state: "removed",
      rank: total - idx,
    });
  });

  return updates;
}

export async function startRoomGame(
  room: RoomRow,
  userId: string,
  houseCount: number,
): Promise<GamePayload> {
  if (room.host_id !== userId) {
    throw new ApiError(403, "NOT_HOST", "Only the host can start the game.");
  }
  if (room.status !== "lobby") {
    throw new ApiError(409, "ALREADY_STARTED", "Game has already started.");
  }

  const admin = createAdminSupabaseClient();
  const { data: rawPlayers, error: playersErr } = await admin
    .from("room_players")
    .select("*")
    .eq("room_id", room.id)
    .order("seat", { ascending: true });
  if (playersErr) throw playersErr;

  const players = rawPlayers as RoomPlayerRow[];
  if (players.length < 2) {
    throw new ApiError(
      409,
      "INVALID_REQUEST",
      "At least 2 players are required to start.",
    );
  }
  if (!players.every((p) => p.ready)) {
    throw new ApiError(
      409,
      "INVALID_REQUEST",
      "All players must be ready before starting.",
    );
  }

  try {
    validatePlayerAndHouseCount(players.length, houseCount);
  } catch (err) {
    if (err instanceof RuleError) {
      throw new ApiError(422, "ILLEGAL_MOVE", err.message);
    }
    throw err;
  }

  const seats = players.map((p) => p.seat);
  const { winnerSeat, rolls } = runOpeningRollOff(seats);
  const initialState = createInitialState(seats, houseCount, winnerSeat);
  const openingEvent: GameEvent = {
    type: "starting_roll",
    rolls,
    winnerSeat,
  };
  const deadlineAt = new Date(Date.now() + TURN_TIMEOUT_MS).toISOString();

  const { error: roomUpdErr } = await admin
    .from("rooms")
    .update({
      house_count: houseCount,
      status: "playing",
      lobby_version: Number(room.lobby_version) + 1,
    })
    .eq("id", room.id)
    .eq("status", "lobby");
  if (roomUpdErr) throw roomUpdErr;

  const { error: stateErr } = await admin.from("game_states").insert({
    room_id: room.id,
    version: 1,
    state: initialState,
    turn_seat: initialState.turnSeat,
    deadline_at: deadlineAt,
  });
  if (stateErr) throw stateErr;

  const { error: eventErr } = await admin.from("game_events").insert({
    room_id: room.id,
    version: 1,
    seq: 0,
    type: openingEvent.type,
    payload: openingEvent,
  });
  if (eventErr) throw eventErr;

  const snapshot = await getRoomSnapshot(room.id, userId, "player");
  return {
    version: 1,
    state: initialState,
    deadlineAt,
    serverTime: new Date().toISOString(),
    events: [openingEvent],
    room: snapshot,
  };
}

export async function getGamePayload(
  roomId: string,
  viewerUserId: string,
  role: "player" | "viewer",
  events: GameEvent[] = [],
): Promise<GamePayload> {
  const admin = createAdminSupabaseClient();
  const [{ data: stateRow, error: stateErr }, snapshot] = await Promise.all([
    admin.from("game_states").select("*").eq("room_id", roomId).single(),
    getRoomSnapshot(roomId, viewerUserId, role),
  ]);
  if (stateErr) throw stateErr;

  const typed = stateRow as GameStateRow;
  return {
    version: Number(typed.version),
    state: typed.state,
    deadlineAt: typed.deadline_at,
    serverTime: new Date().toISOString(),
    events,
    room: snapshot,
  };
}

async function commitPlayerAction(
  room: RoomRow,
  player: RoomPlayerRow,
  actionId: string,
  expectedVersion: number,
  transition: (state: GameState) => { state: GameState; events: GameEvent[] },
): Promise<GamePayload> {
  if (room.status !== "playing") {
    throw new ApiError(409, "INVALID_REQUEST", "Game is not currently active.");
  }
  if (player.state !== "active") {
    throw new ApiError(403, "VIEW_ONLY", "Removed or finished players cannot act.");
  }

  const admin = createAdminSupabaseClient();
  const { data: stateRow, error: stateErr } = await admin
    .from("game_states")
    .select("*")
    .eq("room_id", room.id)
    .single();
  if (stateErr) throw stateErr;

  const typedStateRow = stateRow as GameStateRow;
  if (typedStateRow.state.turnSeat !== player.seat) {
    throw new ApiError(403, "NOT_YOUR_TURN", "It is not your turn.");
  }
  if (Number(typedStateRow.version) !== expectedVersion) {
    // Check if this actionId was already processed (idempotent retry)
    const { data: already } = await admin
      .from("processed_actions")
      .select("action_id")
      .eq("room_id", room.id)
      .eq("action_id", actionId)
      .maybeSingle();
    if (already) {
      return getGamePayload(room.id, player.user_id, "player");
    }
    throw new ApiError(
      409,
      "VERSION_CONFLICT",
      "Game state has changed; please retry with the latest version.",
    );
  }

  let result: { state: GameState; events: GameEvent[] };
  try {
    result = transition(typedStateRow.state);
  } catch (err) {
    if (err instanceof RuleError) {
      throw new ApiError(422, "ILLEGAL_MOVE", err.message);
    }
    throw err;
  }

  const isFinished = result.state.phase === "finished";
  const deadlineAt = isFinished
    ? null
    : new Date(Date.now() + TURN_TIMEOUT_MS).toISOString();

  const { data: allPlayers, error: listErr } = await admin
    .from("room_players")
    .select("*")
    .eq("room_id", room.id);
  if (listErr) throw listErr;

  const typedPlayers = allPlayers as RoomPlayerRow[];
  let playerUpdates: {
    user_id: string;
    miss_count?: number;
    state?: string;
    rank?: number;
  }[] = [{ user_id: player.user_id, miss_count: 0 }];

  if (isFinished) {
    const adjustedPlayers = typedPlayers.map((p) =>
      p.user_id === player.user_id ? { ...p, miss_count: 0 } : p,
    );
    playerUpdates = computeFinalRanks(adjustedPlayers, result.state);
  }

  const { data: rpcRes, error: rpcErr } = await admin.rpc("commit_game", {
    p_room_id: room.id,
    p_expected_version: expectedVersion,
    p_action_id: actionId,
    p_state: result.state,
    p_turn_seat: result.state.turnSeat,
    p_deadline_at: deadlineAt,
    p_events: result.events,
    p_player_updates: playerUpdates,
    p_room_status: isFinished ? "finished" : null,
  });

  if (rpcErr) {
    if (rpcErr.message.includes("VERSION_CONFLICT")) {
      throw new ApiError(
        409,
        "VERSION_CONFLICT",
        "Concurrent update detected; please retry.",
      );
    }
    throw rpcErr;
  }

  const status = (rpcRes as { status?: string; version?: number } | null)?.status;
  if (status === "duplicate") {
    return getGamePayload(room.id, player.user_id, "player");
  }

  const committedVersion = Number(
    (rpcRes as { version?: number } | null)?.version ?? expectedVersion + 1,
  );
  const snapshot = await getRoomSnapshot(room.id, player.user_id, "player");

  return {
    version: committedVersion,
    state: result.state,
    deadlineAt,
    serverTime: new Date().toISOString(),
    events: result.events,
    room: snapshot,
  };
}

export async function performRollAction(
  room: RoomRow,
  player: RoomPlayerRow,
  actionId: string,
  expectedVersion: number,
): Promise<GamePayload> {
  const die = crypto.randomInt(1, 7);
  return commitPlayerAction(room, player, actionId, expectedVersion, (state) =>
    applyRoll(state, die),
  );
}

export async function performMoveAction(
  room: RoomRow,
  player: RoomPlayerRow,
  actionId: string,
  expectedVersion: number,
  move: Move,
): Promise<GamePayload> {
  return commitPlayerAction(room, player, actionId, expectedVersion, (state) => {
    const allowed = legalMoves(state);
    if (allowed.length === 0) {
      throw new RuleError("ILLEGAL_MOVE", "No legal moves available.");
    }
    return applyMove(state, move);
  });
}

export async function leaveActiveGame(
  room: RoomRow,
  player: RoomPlayerRow,
): Promise<void> {
  const admin = createAdminSupabaseClient();
  const { data: stateRow, error: stateErr } = await admin
    .from("game_states")
    .select("*")
    .eq("room_id", room.id)
    .single();
  if (stateErr) throw stateErr;

  const typed = stateRow as GameStateRow;
  if (typed.state.phase === "finished" || player.state !== "active") {
    return;
  }

  const nextState: GameState = structuredClone(typed.state);
  nextState.tokens[String(player.seat)] = [
    GHAR_PROGRESS,
    GHAR_PROGRESS,
    GHAR_PROGRESS,
    GHAR_PROGRESS,
  ];
  if (!nextState.removedOrder.includes(player.seat)) {
    nextState.removedOrder.push(player.seat);
  }

  const events: GameEvent[] = [{ type: "player_removed", seat: player.seat }];
  const excluded = new Set([...nextState.finishOrder, ...nextState.removedOrder]);
  const activeSeats = Object.keys(nextState.tokens)
    .map(Number)
    .filter((s) => !excluded.has(s))
    .sort((a, b) => {
      const ha = nextState.houses?.[String(a)] ?? a;
      const hb = nextState.houses?.[String(b)] ?? b;
      return ha - hb;
    });

  if (activeSeats.length <= 1) {
    if (activeSeats.length === 1) {
      nextState.finishOrder.push(activeSeats[0]!);
    }
    nextState.phase = "finished";
    nextState.sequence = [];
    nextState.pending = [];
    nextState.endAfterPending = false;
    events.push({
      type: "win",
      seat: nextState.finishOrder[0] ?? player.seat,
      finishOrder: nextState.finishOrder,
      removedOrder: nextState.removedOrder,
    });
  } else if (nextState.turnSeat === player.seat) {
    const myHouse = nextState.houses?.[String(player.seat)] ?? player.seat;
    const nextSeat =
      activeSeats.find((s) => (nextState.houses?.[String(s)] ?? s) > myHouse) ??
      activeSeats[0]!;
    nextState.turnSeat = nextSeat;
    nextState.phase = "rolling";
    nextState.sequence = [];
    nextState.pending = [];
    nextState.endAfterPending = false;
    events.push({
      type: "turn_ended",
      seat: player.seat,
      nextSeat,
      reason: "timeout",
    });
  }

  const { data: allPlayers, error: listErr } = await admin
    .from("room_players")
    .select("*")
    .eq("room_id", room.id);
  if (listErr) throw listErr;

  const isFinished = nextState.phase === "finished";
  const deadlineAt = isFinished
    ? null
    : new Date(Date.now() + TURN_TIMEOUT_MS).toISOString();

  const playerUpdates = isFinished
    ? computeFinalRanks(allPlayers as RoomPlayerRow[], nextState)
    : [{ user_id: player.user_id, state: "removed" }];

  await admin.rpc("commit_game", {
    p_room_id: room.id,
    p_expected_version: Number(typed.version),
    p_action_id: crypto.randomUUID(),
    p_state: nextState,
    p_turn_seat: nextState.turnSeat,
    p_deadline_at: deadlineAt,
    p_events: events,
    p_player_updates: playerUpdates,
    p_room_status: isFinished ? "finished" : null,
  });

  await bumpLobbyVersion(room.id);
}
