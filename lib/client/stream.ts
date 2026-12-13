"use client";

import type { GamePayload } from "@/lib/server/game-service";
import type { RoomSyncSignal } from "@/lib/server/realtime";
import type { RoomSnapshot } from "@/lib/server/repo";
import { ClientApiError, getRoomApi } from "./api";
import { createBrowserSupabaseClient } from "./supabase";

export interface RealtimeHandlers {
  roomId: string;
  initialLobbyVersion?: number;
  initialGameVersion?: number;
  initialDeadlineAt?: string | null;
  initialServerTime?: string | null;
  onLobby: (room: RoomSnapshot) => void;
  onState: (payload: GamePayload) => void;
  onStatusChange?: (connected: boolean) => void;
  onFatalError?: (message: string) => void;
}

export interface RoomRealtimeHandle {
  noteState: (
    version: number,
    deadlineAt: string | null,
    serverTime?: string | null,
  ) => void;
  syncNow: () => void;
  disconnect: () => void;
}

const CONNECTED_FALLBACK_MS = 30_000;
const DISCONNECTED_RETRY_MS = 2_500;
const DEADLINE_GRACE_MS = 300;

export function connectRoomRealtime(
  code: string,
  handlers: RealtimeHandlers,
): RoomRealtimeHandle {
  const normalized = code.trim().toUpperCase();
  let disposed = false;
  let inFlight = false;
  let queuedSync = false;
  let isSubscribed = false;

  let lastLobbyVersion = handlers.initialLobbyVersion ?? 0;
  let lastGameVersion = handlers.initialGameVersion ?? 0;
  let clockOffsetMs = handlers.initialServerTime
    ? Date.parse(handlers.initialServerTime) - Date.now()
    : 0;

  let fallbackTimer: ReturnType<typeof setInterval> | null = null;
  let deadlineTimer: ReturnType<typeof setTimeout> | null = null;

  function clearDeadlineTimer() {
    if (deadlineTimer !== null) {
      clearTimeout(deadlineTimer);
      deadlineTimer = null;
    }
  }

  function scheduleDeadlineSync(
    deadlineAt: string | null,
    serverTime?: string | null,
  ) {
    clearDeadlineTimer();
    if (serverTime) {
      const parsedServer = Date.parse(serverTime);
      if (!Number.isNaN(parsedServer)) {
        clockOffsetMs = parsedServer - Date.now();
      }
    }
    if (!deadlineAt || disposed) return;

    const targetMs = Date.parse(deadlineAt);
    if (Number.isNaN(targetMs)) return;

    const serverNow = Date.now() + clockOffsetMs;
    const waitMs = Math.max(250, targetMs - serverNow + DEADLINE_GRACE_MS);

    deadlineTimer = setTimeout(() => {
      deadlineTimer = null;
      void performSync();
    }, waitMs);
  }

  function resetFallbackTimer() {
    if (fallbackTimer !== null) {
      clearInterval(fallbackTimer);
    }
    if (disposed) return;

    const intervalMs = isSubscribed
      ? CONNECTED_FALLBACK_MS
      : DISCONNECTED_RETRY_MS;
    fallbackTimer = setInterval(() => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      void performSync();
    }, intervalMs);
  }

  async function performSync(): Promise<void> {
    if (disposed) return;
    if (inFlight) {
      queuedSync = true;
      return;
    }

    inFlight = true;
    try {
      const { snapshot, game } = await getRoomApi(normalized, lastGameVersion);
      if (disposed) return;

      if (snapshot.status === "lobby") {
        if (snapshot.lobbyVersion !== lastLobbyVersion) {
          lastLobbyVersion = snapshot.lobbyVersion;
        }
        handlers.onLobby(snapshot);
        clearDeadlineTimer();
      } else if (game) {
        lastLobbyVersion = game.room.lobbyVersion;
        if (game.version > lastGameVersion) {
          lastGameVersion = game.version;
          handlers.onState(game);
        }
        scheduleDeadlineSync(game.deadlineAt, game.serverTime);
      }
    } catch (err) {
      if (disposed) return;
      if (
        err instanceof ClientApiError &&
        (err.status === 401 || err.status === 403 || err.status === 404)
      ) {
        handlers.onStatusChange?.(false);
        handlers.onFatalError?.(err.message);
        dispose();
      }
    } finally {
      inFlight = false;
      if (queuedSync && !disposed) {
        queuedSync = false;
        void performSync();
      }
    }
  }

  const supabase = createBrowserSupabaseClient();
  const channel = supabase.channel(`room:${handlers.roomId}`);

  channel.on(
    "broadcast",
    { event: "room_sync" },
    ({ payload }: { payload: RoomSyncSignal }) => {
      if (disposed) return;
      if (
        payload?.kind === "state" &&
        typeof payload.version === "number" &&
        payload.version <= lastGameVersion
      ) {
        return;
      }
      if (
        payload?.kind === "lobby" &&
        typeof payload.lobbyVersion === "number" &&
        payload.lobbyVersion === lastLobbyVersion
      ) {
        return;
      }
      void performSync();
    },
  );

  channel.subscribe((status) => {
    if (disposed) return;
    const up = status === "SUBSCRIBED";
    if (up !== isSubscribed) {
      isSubscribed = up;
      handlers.onStatusChange?.(up);
      resetFallbackTimer();
    }
    if (up) {
      void performSync();
    }
  });

  scheduleDeadlineSync(
    handlers.initialDeadlineAt ?? null,
    handlers.initialServerTime,
  );
  resetFallbackTimer();

  function onOnlineOrVisible() {
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    ) {
      return;
    }
    void performSync();
  }

  if (typeof window !== "undefined") {
    window.addEventListener("online", onOnlineOrVisible);
    document.addEventListener("visibilitychange", onOnlineOrVisible);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearDeadlineTimer();
    if (fallbackTimer !== null) {
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("online", onOnlineOrVisible);
      document.removeEventListener("visibilitychange", onOnlineOrVisible);
    }
    void supabase.removeChannel(channel);
  }

  return {
    noteState(version, deadlineAt, serverTime) {
      if (version > lastGameVersion) {
        lastGameVersion = version;
      }
      scheduleDeadlineSync(deadlineAt, serverTime);
    },
    syncNow() {
      void performSync();
    },
    disconnect: dispose,
  };
}
