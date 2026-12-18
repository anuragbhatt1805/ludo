import crypto from "node:crypto";
import { PLAYER_COLOURS, type PlayerColour } from "@/lib/game/constants";
import { generateSeatToken, verifySeatToken } from "./auth";
import { ApiError } from "./errors";
import { scheduleRoomSync } from "./realtime";
import { createAdminSupabaseClient } from "./supabase";

const INVITE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const INVITE_LENGTH = 8;
const MAX_PLAYERS = 8;

export interface RoomRow {
  id: string;
  invite_code: string;
  host_id: string;
  house_count: number | null;
  status: "lobby" | "playing" | "finished";
  lobby_version: number;
  created_at: string;
}

export interface RoomPlayerRow {
  room_id: string;
  user_id: string;
  seat: number;
  colour: PlayerColour;
  ready: boolean;
  miss_count: number;
  state: "active" | "removed" | "finished";
  rank: number | null;
  seat_token_hash: string;
  stream_id: string | null;
  joined_at: string;
}

export interface LobbyPlayerView {
  userId: string;
  displayName: string;
  seat: number;
  colour: PlayerColour;
  ready: boolean;
  missCount?: number;
  state: "active" | "removed" | "finished";
  rank: number | null;
  isHost: boolean;
}

export interface RoomSnapshot {
  roomId: string;
  inviteCode: string;
  hostId: string;
  houseCount: number | null;
  status: "lobby" | "playing" | "finished";
  lobbyVersion: number;
  players: LobbyPlayerView[];
  you: {
    userId: string;
    seat: number;
    role: "player" | "viewer";
    isHost: boolean;
  };
}

export function generateInviteCode(): string {
  let code = "";
  for (let i = 0; i < INVITE_LENGTH; i += 1) {
    code += INVITE_ALPHABET[crypto.randomInt(0, INVITE_ALPHABET.length)];
  }
  return code;
}

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export async function upsertProfile(userId: string, displayName: string): Promise<void> {
  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("profiles").upsert(
    { user_id: userId, display_name: displayName },
    { onConflict: "user_id" },
  );
  if (error) {
    throw error;
  }
}

export async function getRoomByCode(code: string): Promise<RoomRow> {
  const admin = createAdminSupabaseClient();
  const normalized = normalizeInviteCode(code);
  const { data, error } = await admin
    .from("rooms")
    .select("*")
    .eq("invite_code", normalized)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, "ROOM_NOT_FOUND", "Room not found.");
  }
  return data as RoomRow;
}

export async function bumpLobbyVersion(roomId: string): Promise<number> {
  const admin = createAdminSupabaseClient();
  const { data: current, error: readErr } = await admin
    .from("rooms")
    .select("lobby_version")
    .eq("id", roomId)
    .single();
  if (readErr) throw readErr;

  const nextVersion = Number(current.lobby_version) + 1;
  const { error: updErr } = await admin
    .from("rooms")
    .update({ lobby_version: nextVersion })
    .eq("id", roomId);
  if (updErr) throw updErr;
  return nextVersion;
}

export async function createRoom(
  userId: string,
  displayName: string,
): Promise<{ inviteCode: string; seatToken: string; snapshot: RoomSnapshot }> {
  const admin = createAdminSupabaseClient();
  await upsertProfile(userId, displayName);

  let room: RoomRow | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const inviteCode = generateInviteCode();
    const { data, error } = await admin
      .from("rooms")
      .insert({
        invite_code: inviteCode,
        host_id: userId,
        house_count: 4,
        status: "lobby",
        lobby_version: 1,
      })
      .select("*")
      .single();

    if (!error && data) {
      room = data as RoomRow;
      break;
    }
    if (error?.code !== "23505") {
      throw error;
    }
  }

  if (!room) {
    throw new Error("Failed to allocate unique invite code.");
  }

  const { token, hash } = generateSeatToken();
  const { error: playerErr } = await admin.from("room_players").insert({
    room_id: room.id,
    user_id: userId,
    seat: 0,
    colour: PLAYER_COLOURS[0],
    ready: false,
    seat_token_hash: hash,
  });
  if (playerErr) throw playerErr;

  const snapshot = await getRoomSnapshot(room.id, userId, "player");
  return { inviteCode: room.invite_code, seatToken: token, snapshot };
}

export async function joinRoom(
  code: string,
  userId: string,
  isAnonymous: boolean,
  displayName?: string,
): Promise<{ seatToken: string; role: "player" | "viewer"; snapshot: RoomSnapshot }> {
  const admin = createAdminSupabaseClient();
  const room = await getRoomByCode(code);

  if (displayName) {
    await upsertProfile(userId, displayName);
  }

  const { data: existing, error: existingErr } = await admin
    .from("room_players")
    .select("*")
    .eq("room_id", room.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (existingErr) throw existingErr;

  const { token, hash } = generateSeatToken();

  if (existing) {
    const player = existing as RoomPlayerRow;
    if (room.status !== "lobby" && isAnonymous) {
      throw new ApiError(
        403,
        "ALREADY_STARTED",
        "Guests cannot re-enter a game that has already started.",
      );
    }

    const { error: rotateErr } = await admin
      .from("room_players")
      .update({ seat_token_hash: hash, stream_id: null })
      .eq("room_id", room.id)
      .eq("user_id", userId);
    if (rotateErr) throw rotateErr;

    const role: "player" | "viewer" =
      player.state === "removed" ? "viewer" : "player";
    const snapshot = await getRoomSnapshot(room.id, userId, role);
    scheduleRoomSync(room.id, {
      kind: room.status === "lobby" ? "lobby" : "state",
      lobbyVersion: snapshot.lobbyVersion,
    });
    return { seatToken: token, role, snapshot };
  }

  if (room.status !== "lobby") {
    throw new ApiError(409, "ALREADY_STARTED", "This game has already started.");
  }

  const { data: players, error: listErr } = await admin
    .from("room_players")
    .select("seat, colour")
    .eq("room_id", room.id);
  if (listErr) throw listErr;

  if (players.length >= MAX_PLAYERS) {
    throw new ApiError(409, "ROOM_FULL", "This room is full (maximum 8 players).");
  }

  // Ensure new player has a profile display name
  if (!displayName) {
    const { data: prof } = await admin
      .from("profiles")
      .select("display_name")
      .eq("user_id", userId)
      .maybeSingle();
    if (!prof) {
      const { data: authUser } = await admin.auth.admin.getUserById(userId);
      const rawMeta =
        authUser?.user?.user_metadata?.display_name ??
        authUser?.user?.user_metadata?.full_name ??
        authUser?.user?.user_metadata?.name;
      const fallbackName =
        typeof rawMeta === "string" ? rawMeta.trim().slice(0, 20) : "";
      if (fallbackName.length >= 2) {
        await upsertProfile(userId, fallbackName);
      } else {
        throw new ApiError(400, "INVALID_REQUEST", "Display name is required.");
      }
    }
  }

  const usedSeats = new Set(players.map((p) => p.seat));
  const usedColours = new Set(players.map((p) => p.colour));

  const seat = Array.from({ length: MAX_PLAYERS }, (_, i) => i).find(
    (s) => !usedSeats.has(s),
  );
  const colour = PLAYER_COLOURS.find((c) => !usedColours.has(c));

  if (seat === undefined || !colour) {
    throw new ApiError(409, "ROOM_FULL", "No open seats remain in this room.");
  }

  const { error: insertErr } = await admin.from("room_players").insert({
    room_id: room.id,
    user_id: userId,
    seat,
    colour,
    ready: false,
    seat_token_hash: hash,
  });
  if (insertErr) {
    if (insertErr.code === "23505") {
      throw new ApiError(409, "ROOM_FULL", "Seat allocation conflicted; please retry.");
    }
    throw insertErr;
  }

  const nextPlayerCount = players.length + 1;
  if (nextPlayerCount > (room.house_count ?? 4)) {
    const bumpedHouses = Math.min(8, Math.max(4, nextPlayerCount));
    const { error: houseErr } = await admin
      .from("rooms")
      .update({ house_count: bumpedHouses })
      .eq("id", room.id);
    if (houseErr) throw houseErr;
  }

  const lobbyVersion = await bumpLobbyVersion(room.id);
  const snapshot = await getRoomSnapshot(room.id, userId, "player");
  scheduleRoomSync(room.id, { kind: "lobby", lobbyVersion });
  return { seatToken: token, role: "player", snapshot };
}

export async function requireRoomMember(
  code: string,
  userId: string,
  seatToken: string | null,
): Promise<{ room: RoomRow; player: RoomPlayerRow; players: RoomPlayerRow[] }> {
  const admin = createAdminSupabaseClient();
  const normalized = normalizeInviteCode(code);

  const { data, error } = await admin
    .from("rooms")
    .select("*, room_players(*)")
    .eq("invite_code", normalized)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, "ROOM_NOT_FOUND", "Room not found.");
  }

  const { room_players: playersRaw, ...roomFields } = data as RoomRow & {
    room_players: RoomPlayerRow[];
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

  return { room: roomFields, player, players: playersRaw };
}

export async function updatePlayerColour(
  room: RoomRow,
  userId: string,
  colour: PlayerColour,
): Promise<RoomSnapshot> {
  if (room.status !== "lobby") {
    throw new ApiError(409, "ALREADY_STARTED", "Cannot change colour after game start.");
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("room_players")
    .update({ colour })
    .eq("room_id", room.id)
    .eq("user_id", userId);

  if (error) {
    if (error.code === "23505") {
      throw new ApiError(409, "COLOUR_TAKEN", "That colour is already taken.");
    }
    throw error;
  }

  const lobbyVersion = await bumpLobbyVersion(room.id);
  const snapshot = await getRoomSnapshot(room.id, userId, "player");
  scheduleRoomSync(room.id, { kind: "lobby", lobbyVersion });
  return snapshot;
}

export async function updatePlayerReady(
  room: RoomRow,
  userId: string,
  ready: boolean,
): Promise<RoomSnapshot> {
  if (room.status !== "lobby") {
    throw new ApiError(409, "ALREADY_STARTED", "Cannot change ready state after game start.");
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("room_players")
    .update({ ready })
    .eq("room_id", room.id)
    .eq("user_id", userId);
  if (error) throw error;

  const lobbyVersion = await bumpLobbyVersion(room.id);
  const snapshot = await getRoomSnapshot(room.id, userId, "player");
  scheduleRoomSync(room.id, { kind: "lobby", lobbyVersion });
  return snapshot;
}

export async function updateRoomHouseCount(
  room: RoomRow,
  userId: string,
  houseCount: number,
  knownPlayers?: RoomPlayerRow[],
): Promise<RoomSnapshot> {
  if (room.status !== "lobby") {
    throw new ApiError(409, "ALREADY_STARTED", "Cannot change board size after game start.");
  }
  if (room.host_id !== userId) {
    throw new ApiError(403, "NOT_HOST", "Only the host can change board size.");
  }

  if (!Number.isInteger(houseCount) || houseCount < 4 || houseCount > 8) {
    throw new ApiError(422, "ILLEGAL_MOVE", "Board size must be between 4 and 8 houses.");
  }

  let playerCount = knownPlayers?.length;
  let admin: ReturnType<typeof createAdminSupabaseClient> | null = null;
  if (playerCount === undefined) {
    admin = createAdminSupabaseClient();
    const { count, error: cntErr } = await admin
      .from("room_players")
      .select("*", { count: "exact", head: true })
      .eq("room_id", room.id);
    if (cntErr) throw cntErr;
    playerCount = count ?? 1;
  }

  const minRequired = Math.max(4, playerCount);
  if (houseCount < minRequired) {
    throw new ApiError(
      422,
      "ILLEGAL_MOVE",
      `Board size must be between ${minRequired} and 8 houses.`,
    );
  }

  admin ??= createAdminSupabaseClient();
  const { error: updErr } = await admin
    .from("rooms")
    .update({ house_count: houseCount })
    .eq("id", room.id);
  if (updErr) throw updErr;

  const lobbyVersion = await bumpLobbyVersion(room.id);
  const snapshot = await getRoomSnapshot(room.id, userId, "player");
  scheduleRoomSync(room.id, { kind: "lobby", lobbyVersion });
  return snapshot;
}

export async function leaveLobbyRoom(room: RoomRow, userId: string): Promise<void> {
  if (room.status !== "lobby") {
    throw new ApiError(
      409,
      "ALREADY_STARTED",
      "Active game leave is handled via gameplay state transition.",
    );
  }

  const admin = createAdminSupabaseClient();
  const { error: delErr } = await admin
    .from("room_players")
    .delete()
    .eq("room_id", room.id)
    .eq("user_id", userId);
  if (delErr) throw delErr;

  const { data: remaining, error: remErr } = await admin
    .from("room_players")
    .select("user_id")
    .eq("room_id", room.id)
    .order("joined_at", { ascending: true })
    .limit(1);
  if (remErr) throw remErr;

  if (!remaining || remaining.length === 0) {
    await admin.from("rooms").delete().eq("id", room.id);
    return;
  }

  if (room.host_id === userId) {
    const nextHostId = remaining[0]!.user_id;
    const { error: hostErr } = await admin
      .from("rooms")
      .update({ host_id: nextHostId })
      .eq("id", room.id);
    if (hostErr) throw hostErr;
  }

  const lobbyVersion = await bumpLobbyVersion(room.id);
  scheduleRoomSync(room.id, { kind: "lobby", lobbyVersion });
}

export function buildRoomSnapshot(
  room: RoomRow,
  players: RoomPlayerRow[],
  nameMap: Map<string, string>,
  viewerUserId: string,
  role: "player" | "viewer",
): RoomSnapshot {
  const ordered = [...players].sort((a, b) => a.seat - b.seat);
  const self = ordered.find((p) => p.user_id === viewerUserId);

  return {
    roomId: room.id,
    inviteCode: room.invite_code,
    hostId: room.host_id,
    houseCount: room.house_count,
    status: room.status,
    lobbyVersion: Number(room.lobby_version),
    players: ordered.map((p) => ({
      userId: p.user_id,
      displayName: nameMap.get(p.user_id) ?? "Player",
      seat: p.seat,
      colour: p.colour,
      ready: p.ready,
      missCount: p.miss_count ?? 0,
      state: p.state,
      rank: p.rank,
      isHost: p.user_id === room.host_id,
    })),
    you: {
      userId: viewerUserId,
      seat: self?.seat ?? -1,
      role,
      isHost: viewerUserId === room.host_id,
    },
  };
}

export async function getRoomSnapshotFromLoaded(
  room: RoomRow,
  players: RoomPlayerRow[],
  viewerUserId: string,
  role: "player" | "viewer",
): Promise<RoomSnapshot> {
  const admin = createAdminSupabaseClient();
  const userIds = players.map((p) => p.user_id);
  if (userIds.length === 0) {
    return buildRoomSnapshot(room, players, new Map(), viewerUserId, role);
  }

  const { data: profiles, error: profErr } = await admin
    .from("profiles")
    .select("user_id, display_name")
    .in("user_id", userIds);
  if (profErr) throw profErr;

  const nameMap = new Map(profiles.map((p) => [p.user_id, p.display_name]));
  return buildRoomSnapshot(room, players, nameMap, viewerUserId, role);
}

export async function getRoomSnapshot(
  roomId: string,
  viewerUserId: string,
  role: "player" | "viewer",
): Promise<RoomSnapshot> {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("rooms")
    .select("*, room_players(*)")
    .eq("id", roomId)
    .single();
  if (error) throw error;

  const { room_players: playersRaw, ...roomFields } = data as RoomRow & {
    room_players: RoomPlayerRow[];
  };
  return getRoomSnapshotFromLoaded(roomFields, playersRaw, viewerUserId, role);
}
