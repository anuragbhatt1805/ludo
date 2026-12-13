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
import { verifySeatToken } from "./auth";
import { rollDie } from "./dice";
import { processExpiredRoom } from "./expiry";
import { computeFinalRanks } from "./ranks";
import { enforceRateLimit } from "./rate-limit";
import { scheduleRoomSync } from "./realtime";
import {
  buildRoomSnapshot,
  bumpLobbyVersion,
  getRoomSnapshot,
  normalizeInviteCode,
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
      const die = rollDie();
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

  const updatedLobbyVersion = Number(room.lobby_version) + 1;
  const userIds = players.map((p) => p.user_id);

  const [roomOutcome, stateOutcome, eventOutcome, profilesOutcome] =
    await Promise.all([
      admin
        .from("rooms")
        .update({
          house_count: houseCount,
          status: "playing",
          lobby_version: updatedLobbyVersion,
        })
        .eq("id", room.id)
        .eq("status", "lobby"),
      admin.from("game_states").insert({
        room_id: room.id,
        version: 1,
        state: initialState,
        turn_seat: initialState.turnSeat,
        deadline_at: deadlineAt,
      }),
      admin.from("game_events").insert({
        room_id: room.id,
        version: 1,
        seq: 0,
        type: openingEvent.type,
        payload: openingEvent,
      }),
      admin.from("profiles").select("user_id, display_name").in("user_id", userIds),
    ]);

  if (roomOutcome.error) throw roomOutcome.error;
  if (stateOutcome.error) throw stateOutcome.error;
  if (eventOutcome.error) throw eventOutcome.error;
  if (profilesOutcome.error) throw profilesOutcome.error;

  const nameMap = new Map(
    profilesOutcome.data.map((p) => [p.user_id as string, p.display_name as string]),
  );
  const startedRoom: RoomRow = {
    ...room,
    house_count: houseCount,
    status: "playing",
    lobby_version: updatedLobbyVersion,
  };
  const snapshot = buildRoomSnapshot(startedRoom, players, nameMap, userId, "player");

  scheduleRoomSync(room.id, {
    kind: "state",
    version: 1,
    lobbyVersion: snapshot.lobbyVersion,
  });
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

export async function getGamePayloadSinceFromLoaded(
  room: RoomRow,
  players: RoomPlayerRow[],
  viewerUserId: string,
  role: "player" | "viewer",
  afterVersion: number,
): Promise<GamePayload> {
  const admin = createAdminSupabaseClient();
  const safeAfter = Math.max(0, Math.floor(afterVersion));
  const userIds = players.map((p) => p.user_id);

  const [stateOutcome, profilesOutcome, initialEventsOutcome] =
    await Promise.all([
      admin.from("game_states").select("*").eq("room_id", room.id).single(),
      userIds.length > 0
        ? admin.from("profiles").select("user_id, display_name").in("user_id", userIds)
        : Promise.resolve({ data: [], error: null }),
      safeAfter > 0
        ? admin
            .from("game_events")
            .select("version, payload")
            .eq("room_id", room.id)
            .gt("version", safeAfter)
            .order("version", { ascending: true })
            .order("seq", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (stateOutcome.error) throw stateOutcome.error;
  if (profilesOutcome.error) throw profilesOutcome.error;
  if (initialEventsOutcome.error) throw initialEventsOutcome.error;

  let typed = stateOutcome.data as GameStateRow;
  let currentRoom = room;
  let currentPlayers = players;
  let eventRows = (initialEventsOutcome.data ?? []) as Array<{
    version: number;
    payload: GameEvent;
  }>;

  if (typed.deadline_at && Date.parse(typed.deadline_at) <= Date.now()) {
    const expired = await processExpiredRoom(room.id);
    if (expired) {
      const [refreshedStateOutcome, refreshedRoomOutcome, refreshedEventsOutcome] =
        await Promise.all([
          admin.from("game_states").select("*").eq("room_id", room.id).single(),
          admin
            .from("rooms")
            .select("*, room_players(*)")
            .eq("id", room.id)
            .single(),
          safeAfter > 0
            ? admin
                .from("game_events")
                .select("version, payload")
                .eq("room_id", room.id)
                .gt("version", safeAfter)
                .order("version", { ascending: true })
                .order("seq", { ascending: true })
            : Promise.resolve({ data: [], error: null }),
        ]);

      if (refreshedStateOutcome.error) throw refreshedStateOutcome.error;
      if (refreshedRoomOutcome.error) throw refreshedRoomOutcome.error;
      if (refreshedEventsOutcome.error) throw refreshedEventsOutcome.error;

      typed = refreshedStateOutcome.data as GameStateRow;
      const { room_players: playersRaw, ...roomFields } =
        refreshedRoomOutcome.data as RoomRow & {
          room_players: RoomPlayerRow[];
        };
      currentRoom = roomFields;
      currentPlayers = playersRaw;
      eventRows = (refreshedEventsOutcome.data ?? []) as Array<{
        version: number;
        payload: GameEvent;
      }>;
    }
  }

  const currentVersion = Number(typed.version);
  const events =
    safeAfter > 0 && currentVersion > safeAfter
      ? eventRows
          .filter((r) => Number(r.version) <= currentVersion)
          .map((r) => r.payload)
      : [];

  const nameMap = new Map(
    (profilesOutcome.data ?? []).map((p) => [
      p.user_id as string,
      p.display_name as string,
    ]),
  );
  const effectiveRole: "player" | "viewer" =
    currentPlayers.find((p) => p.user_id === viewerUserId)?.state === "removed"
      ? "viewer"
      : role;
  const snapshot = buildRoomSnapshot(
    currentRoom,
    currentPlayers,
    nameMap,
    viewerUserId,
    effectiveRole,
  );

  return {
    version: currentVersion,
    state: typed.state,
    deadlineAt: typed.deadline_at,
    serverTime: new Date().toISOString(),
    events,
    room: snapshot,
  };
}

async function commitLoadedAction(
  room: RoomRow,
  player: RoomPlayerRow,
  allPlayers: RoomPlayerRow[],
  initialStateRow: GameStateRow,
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
  let typedStateRow = initialStateRow;

  // Only check expiry when the turn deadline has actually elapsed
  if (
    typedStateRow.deadline_at &&
    Date.parse(typedStateRow.deadline_at) <= Date.now()
  ) {
    const expired = await processExpiredRoom(room.id);
    if (expired) {
      const { data: refreshed, error: refErr } = await admin
        .from("game_states")
        .select("*")
        .eq("room_id", room.id)
        .single();
      if (refErr) throw refErr;
      typedStateRow = refreshed as GameStateRow;
    }
  }

  if (typedStateRow.state.turnSeat !== player.seat) {
    throw new ApiError(403, "NOT_YOUR_TURN", "It is not your turn.");
  }
  if (Number(typedStateRow.version) !== expectedVersion) {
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

  const adjustedPlayers = allPlayers.map((p) =>
    p.user_id === player.user_id ? { ...p, miss_count: 0 } : p,
  );
  const finishedUpdates = isFinished
    ? computeFinalRanks(adjustedPlayers, result.state)
    : null;
  const playerUpdates =
    finishedUpdates ?? [{ user_id: player.user_id, miss_count: 0 }];

  const userIds = allPlayers.map((p) => p.user_id);

  const [rpcOutcome, profilesOutcome] = await Promise.all([
    admin.rpc("commit_game", {
      p_room_id: room.id,
      p_expected_version: expectedVersion,
      p_action_id: actionId,
      p_state: result.state,
      p_turn_seat: result.state.turnSeat,
      p_deadline_at: deadlineAt,
      p_events: result.events,
      p_player_updates: playerUpdates,
      p_room_status: isFinished ? "finished" : null,
    }),
    admin
      .from("profiles")
      .select("user_id, display_name")
      .in("user_id", userIds),
  ]);

  if (rpcOutcome.error) {
    if (rpcOutcome.error.message.includes("VERSION_CONFLICT")) {
      throw new ApiError(
        409,
        "VERSION_CONFLICT",
        "Concurrent update detected; please retry.",
      );
    }
    throw rpcOutcome.error;
  }

  const status = (rpcOutcome.data as { status?: string; version?: number } | null)
    ?.status;
  if (status === "duplicate") {
    return getGamePayload(room.id, player.user_id, "player");
  }

  if (profilesOutcome.error) throw profilesOutcome.error;
  const nameMap = new Map(
    profilesOutcome.data.map((p) => [p.user_id as string, p.display_name as string]),
  );

  const updatedRoom: RoomRow = isFinished
    ? { ...room, status: "finished" }
    : room;
  const finalPlayers = finishedUpdates
    ? adjustedPlayers.map((p) => {
        const upd = finishedUpdates.find((u) => u.user_id === p.user_id);
        return upd
          ? {
              ...p,
              state: upd.state as RoomPlayerRow["state"],
              rank: upd.rank ?? p.rank,
            }
          : p;
      })
    : adjustedPlayers;

  const committedVersion = Number(
    (rpcOutcome.data as { version?: number } | null)?.version ??
      expectedVersion + 1,
  );
  const snapshot = buildRoomSnapshot(
    updatedRoom,
    finalPlayers,
    nameMap,
    player.user_id,
    "player",
  );

  scheduleRoomSync(room.id, {
    kind: "state",
    version: committedVersion,
  });

  return {
    version: committedVersion,
    state: result.state,
    deadlineAt,
    serverTime: new Date().toISOString(),
    events: result.events,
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
  const admin = createAdminSupabaseClient();
  const [stateOutcome, playersOutcome] = await Promise.all([
    admin.from("game_states").select("*").eq("room_id", room.id).single(),
    admin.from("room_players").select("*").eq("room_id", room.id),
  ]);
  if (stateOutcome.error) throw stateOutcome.error;
  if (playersOutcome.error) throw playersOutcome.error;

  return commitLoadedAction(
    room,
    player,
    playersOutcome.data as RoomPlayerRow[],
    stateOutcome.data as GameStateRow,
    actionId,
    expectedVersion,
    transition,
  );
}

async function executeActionByCode(
  code: string,
  userId: string,
  seatToken: string | null,
  actionId: string,
  expectedVersion: number,
  transition: (state: GameState) => { state: GameState; events: GameEvent[] },
): Promise<GamePayload> {
  const normalized = normalizeInviteCode(code);
  const admin = createAdminSupabaseClient();

  const [, roomQuery] = await Promise.all([
    enforceRateLimit("action", `${normalized}:${userId}`),
    admin
      .from("rooms")
      .select("*, room_players(*), game_states(*)")
      .eq("invite_code", normalized)
      .maybeSingle(),
  ]);

  if (roomQuery.error) throw roomQuery.error;
  if (!roomQuery.data) {
    throw new ApiError(404, "ROOM_NOT_FOUND", "Room not found.");
  }

  const {
    room_players: playersRaw,
    game_states: gsRaw,
    ...roomFields
  } = roomQuery.data as RoomRow & {
    room_players: RoomPlayerRow[];
    game_states: GameStateRow | GameStateRow[] | null;
  };

  const player = playersRaw.find((p) => p.user_id === userId);
  if (!player) {
    throw new ApiError(403, "NOT_IN_ROOM", "You are not a member of this room.");
  }
  if (!verifySeatToken(seatToken, player.seat_token_hash)) {
    throw new ApiError(
      403,
      "BAD_SEAT_TOKEN",
      "Invalid or superseded seat token.",
    );
  }

  const stateRow = Array.isArray(gsRaw) ? gsRaw[0] : gsRaw;
  if (!stateRow) {
    throw new ApiError(409, "INVALID_REQUEST", "Game state not initialized.");
  }

  return commitLoadedAction(
    roomFields,
    player,
    playersRaw,
    stateRow,
    actionId,
    expectedVersion,
    transition,
  );
}

export async function executeRollByCode(
  code: string,
  userId: string,
  seatToken: string | null,
  actionId: string,
  expectedVersion: number,
): Promise<GamePayload> {
  const die = rollDie();
  return executeActionByCode(
    code,
    userId,
    seatToken,
    actionId,
    expectedVersion,
    (state) => applyRoll(state, die),
  );
}

export async function executeMoveByCode(
  code: string,
  userId: string,
  seatToken: string | null,
  actionId: string,
  expectedVersion: number,
  move: Move,
): Promise<GamePayload> {
  return executeActionByCode(
    code,
    userId,
    seatToken,
    actionId,
    expectedVersion,
    (state) => {
      const allowed = legalMoves(state);
      if (allowed.length === 0) {
        throw new RuleError("ILLEGAL_MOVE", "No legal moves available.");
      }
      return applyMove(state, move);
    },
  );
}

export async function performRollAction(
  room: RoomRow,
  player: RoomPlayerRow,
  actionId: string,
  expectedVersion: number,
): Promise<GamePayload> {
  const die = rollDie();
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

  const events: GameEvent[] = [
    { type: "player_removed", seat: player.seat, reason: "leave" },
  ];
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

  const nextVersion = Number(typed.version) + 1;
  const lobbyVersion = await bumpLobbyVersion(room.id);
  scheduleRoomSync(room.id, {
    kind: "state",
    version: nextVersion,
    lobbyVersion,
  });
}
