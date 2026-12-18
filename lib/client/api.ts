"use client";

import type { PlayerColour } from "@/lib/game/constants";
import type { MoveMode } from "@/lib/game/types";
import type { GamePayload } from "@/lib/server/game-service";
import type { RoomSnapshot } from "@/lib/server/repo";
import { clearSeatToken, getSeatToken, setSeatToken } from "./seat-store";

export class ClientApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ClientApiError";
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(
  path: string,
  options: {
    method?: "GET" | "POST";
    roomCode?: string;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  if (options.roomCode) {
    const token = getSeatToken(options.roomCode);
    if (token) {
      headers["x-seat-token"] = token;
    }
  }

  const res = await fetch(path, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string; requestId?: string };
  };

  if (!res.ok) {
    const baseMsg = data.error?.message ?? "Request failed.";
    const msg = data.error?.requestId
      ? `${baseMsg} (ref: ${data.error.requestId})`
      : baseMsg;
    throw new ClientApiError(
      res.status,
      data.error?.code ?? "REQUEST_FAILED",
      msg,
    );
  }

  return data as T;
}

export async function createRoomApi(displayName: string) {
  const res = await apiFetch<{
    inviteCode: string;
    seatToken: string;
    snapshot: RoomSnapshot;
  }>("/api/rooms", {
    method: "POST",
    body: { displayName },
  });
  setSeatToken(res.inviteCode, res.seatToken);
  return res;
}

export async function joinRoomApi(code: string, displayName?: string) {
  const normalized = code.trim().toUpperCase();
  const res = await apiFetch<{
    seatToken: string;
    role: "player" | "viewer";
    snapshot: RoomSnapshot;
  }>(`/api/rooms/${encodeURIComponent(normalized)}/join`, {
    method: "POST",
    body: displayName ? { displayName } : {},
  });
  setSeatToken(normalized, res.seatToken);
  return res;
}

export async function getRoomApi(code: string, afterVersion?: number) {
  const normalized = code.trim().toUpperCase();
  const query =
    typeof afterVersion === "number" && afterVersion >= 0
      ? `?afterVersion=${Math.floor(afterVersion)}`
      : "";
  return apiFetch<{ snapshot: RoomSnapshot; game: GamePayload | null }>(
    `/api/rooms/${encodeURIComponent(normalized)}${query}`,
    { method: "GET", roomCode: normalized },
  );
}

export async function setColourApi(code: string, colour: PlayerColour) {
  const normalized = code.trim().toUpperCase();
  return apiFetch<{ snapshot: RoomSnapshot }>(
    `/api/rooms/${encodeURIComponent(normalized)}/colour`,
    { method: "POST", roomCode: normalized, body: { colour } },
  );
}

export async function setReadyApi(code: string, ready: boolean) {
  const normalized = code.trim().toUpperCase();
  return apiFetch<{ snapshot: RoomSnapshot }>(
    `/api/rooms/${encodeURIComponent(normalized)}/ready`,
    { method: "POST", roomCode: normalized, body: { ready } },
  );
}

export async function setHouseCountApi(code: string, houseCount: number) {
  const normalized = code.trim().toUpperCase();
  return apiFetch<{ snapshot: RoomSnapshot }>(
    `/api/rooms/${encodeURIComponent(normalized)}/houses`,
    { method: "POST", roomCode: normalized, body: { houseCount } },
  );
}

export async function leaveRoomApi(code: string) {
  const normalized = code.trim().toUpperCase();
  await apiFetch<{ ok: true }>(
    `/api/rooms/${encodeURIComponent(normalized)}/leave`,
    { method: "POST", roomCode: normalized, body: {} },
  );
  clearSeatToken(normalized);
}

export async function startGameApi(code: string, houseCount: number) {
  const normalized = code.trim().toUpperCase();
  return apiFetch<GamePayload>(
    `/api/rooms/${encodeURIComponent(normalized)}/start`,
    { method: "POST", roomCode: normalized, body: { houseCount } },
  );
}

export async function rollDiceApi(
  code: string,
  version: number,
  actionId = crypto.randomUUID(),
) {
  const normalized = code.trim().toUpperCase();
  return apiFetch<GamePayload>(
    `/api/rooms/${encodeURIComponent(normalized)}/roll`,
    { method: "POST", roomCode: normalized, body: { actionId, version } },
  );
}

export async function moveTokenApi(
  code: string,
  version: number,
  move: { tokenIds: number[]; number: number; mode: MoveMode },
  actionId = crypto.randomUUID(),
) {
  const normalized = code.trim().toUpperCase();
  return apiFetch<GamePayload>(
    `/api/rooms/${encodeURIComponent(normalized)}/move`,
    {
      method: "POST",
      roomCode: normalized,
      body: { actionId, version, ...move },
    },
  );
}
