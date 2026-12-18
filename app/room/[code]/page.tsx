"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Board } from "@/components/Board";
import { Lobby } from "@/components/Lobby";
import { Results } from "@/components/Results";
import { EventAnimator } from "@/components/animations/EventAnimator";
import {
  ClientApiError,
  getRoomApi,
  joinRoomApi,
  leaveRoomApi,
  moveTokenApi,
  rollDiceApi,
  setColourApi,
  setHouseCountApi,
  setReadyApi,
  startGameApi,
} from "@/lib/client/api";
import { getSeatToken } from "@/lib/client/seat-store";
import {
  connectRoomRealtime,
  type RoomRealtimeHandle,
} from "@/lib/client/stream";
import { createBrowserSupabaseClient } from "@/lib/client/supabase";
import type { PlayerColour } from "@/lib/game/constants";
import type { GameEvent, Move } from "@/lib/game/types";
import type { GamePayload } from "@/lib/server/game-service";
import type { RoomSnapshot } from "@/lib/server/repo";

function extractLastDie(
  events: GameEvent[],
  state?: GamePayload["state"],
): number | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const ev = events[i];
    if (ev?.type === "roll") {
      return ev.die;
    }
  }
  if (state && state.sequence.length > 0) {
    return state.sequence[state.sequence.length - 1] ?? null;
  }
  return null;
}

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = (params.code ?? "").toUpperCase();

  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [gamePayload, setGamePayload] = useState<GamePayload | null>(null);
  const [lastDie, setLastDie] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const highestVersionRef = useRef(0);
  const realtimeRef = useRef<RoomRealtimeHandle | null>(null);

  const applyGamePayload = useCallback((payload: GamePayload) => {
    if (payload.version <= highestVersionRef.current) {
      return;
    }
    highestVersionRef.current = payload.version;
    realtimeRef.current?.noteState(
      payload.version,
      payload.deadlineAt,
      payload.serverTime,
    );
    setSnapshot(payload.room);
    setGamePayload(payload);
    const rolled = extractLastDie(payload.events, payload.state);
    if (rolled !== null) {
      setLastDie(rolled);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let handle: RoomRealtimeHandle | null = null;

    async function init() {
      try {
        let initialSnapshot: RoomSnapshot;
        let initialGame: GamePayload | null = null;

        const existingToken = getSeatToken(code);
        if (existingToken) {
          const res = await getRoomApi(code, 0);
          if (!active) return;
          initialSnapshot = res.snapshot;
          initialGame = res.game ?? null;
        } else {
          const supabase = createBrowserSupabaseClient();
          const { data } = await supabase.auth.getUser();
          if (!active) return;
          if (!data.user) {
            router.replace(`/join/${encodeURIComponent(code)}`);
            return;
          }
          const joined = await joinRoomApi(code);
          if (!active) return;
          initialSnapshot = joined.snapshot;
          if (initialSnapshot.status !== "lobby") {
            const res = await getRoomApi(code, 0);
            if (!active) return;
            initialSnapshot = res.snapshot;
            initialGame = res.game ?? null;
          }
        }

        setSnapshot(initialSnapshot);
        if (initialGame) {
          applyGamePayload(initialGame);
        }
        setError(null);

        handle = connectRoomRealtime(code, {
          roomId: initialSnapshot.roomId,
          initialLobbyVersion: initialSnapshot.lobbyVersion,
          initialGameVersion: initialGame?.version ?? 0,
          initialDeadlineAt: initialGame?.deadlineAt ?? null,
          initialServerTime: initialGame?.serverTime ?? null,
          onLobby: (room) => {
            if (!active) return;
            setSnapshot(room);
          },
          onState: (payload) => {
            if (!active) return;
            applyGamePayload(payload);
          },
          onStatusChange: (isUp) => {
            if (active) setConnected(isUp);
          },
          onFatalError: (msg) => {
            if (active) setError(msg);
          },
        });
        realtimeRef.current = handle;
      } catch (err) {
        if (!active) return;
        if (
          err instanceof ClientApiError &&
          (err.code === "NOT_SIGNED_IN" || err.code === "INVALID_REQUEST")
        ) {
          router.replace(`/join/${encodeURIComponent(code)}`);
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load room.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      active = false;
      realtimeRef.current = null;
      handle?.disconnect();
    };
  }, [applyGamePayload, code, router]);

  async function handleSelectColour(colour: PlayerColour) {
    try {
      setError(null);
      const res = await setColourApi(code, colour);
      setSnapshot(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not select colour.");
    }
  }

  async function handleToggleReady(ready: boolean) {
    try {
      setError(null);
      const res = await setReadyApi(code, ready);
      setSnapshot(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update ready state.");
    }
  }

  async function handleSelectHouseCount(houseCount: number) {
    try {
      setError(null);
      const res = await setHouseCountApi(code, houseCount);
      setSnapshot(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change board size.");
    }
  }

  async function handleStartGame(houseCount: number) {
    try {
      setError(null);
      setBusy(true);
      const payload = await startGameApi(code, houseCount);
      applyGamePayload(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start game.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRoll() {
    if (!gamePayload) return;
    try {
      setError(null);
      setBusy(true);
      const payload = await rollDiceApi(code, gamePayload.version);
      applyGamePayload(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Roll failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleMove(move: Move) {
    if (!gamePayload) return;
    try {
      setError(null);
      setBusy(true);
      const payload = await moveTokenApi(code, gamePayload.version, move);
      applyGamePayload(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Move failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    try {
      await leaveRoomApi(code);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not leave room.");
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-3.75rem)] max-w-2xl items-center justify-center px-4">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          Loading room {code}…
        </p>
      </main>
    );
  }

  if (!snapshot) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-3.75rem)] max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-3xl font-semibold text-[var(--ink-primary)]">
          Cannot Enter Room {code}
        </h1>
        <p className="border border-[var(--ink-danger)]/40 bg-[var(--bg-danger-subtle)] px-4 py-2.5 text-sm text-[var(--ink-danger)]">
          {error ?? "Room unavailable."}
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="bg-[var(--ink-primary)] px-6 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[var(--bg-surface)] transition hover:bg-[var(--ink-hover)]"
        >
          Back to Home
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.75rem)] w-full max-w-7xl flex-col justify-start px-3 pb-6 pt-3 sm:px-8 lg:justify-center">
      <EventAnimator
        events={gamePayload?.events ?? []}
        players={snapshot.players}
      />
      <div className="mb-2 flex items-center justify-end text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-[var(--ink-success)]" : "animate-pulse bg-[var(--ink-warning)]"}`}
            aria-hidden="true"
          />
          {connected ? "Live Sync" : "Reconnecting…"}
        </span>
      </div>

      {snapshot.status === "lobby" ? (
        <Lobby
          snapshot={snapshot}
          onSelectColour={handleSelectColour}
          onToggleReady={handleToggleReady}
          onSelectHouseCount={handleSelectHouseCount}
          onStartGame={handleStartGame}
          onLeave={handleLeave}
          error={error}
        />
      ) : snapshot.status === "finished" ? (
        <Results room={snapshot} onLeave={handleLeave} />
      ) : gamePayload ? (
        <Board
          room={snapshot}
          state={gamePayload.state}
          latestEvents={gamePayload.events}
          lastDie={lastDie}
          deadlineAt={gamePayload.deadlineAt}
          serverTime={gamePayload.serverTime}
          busy={busy}
          error={error}
          onRoll={handleRoll}
          onMove={handleMove}
          onLeave={handleLeave}
        />
      ) : (
        <p className="text-center text-xs uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          Loading game board…
        </p>
      )}
    </main>
  );
}
