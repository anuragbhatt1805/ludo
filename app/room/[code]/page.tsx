"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Lobby } from "@/components/Lobby";
import {
  ClientApiError,
  getRoomApi,
  joinRoomApi,
  leaveRoomApi,
  setColourApi,
  setReadyApi,
} from "@/lib/client/api";
import { getSeatToken } from "@/lib/client/seat-store";
import { createBrowserSupabaseClient } from "@/lib/client/supabase";
import type { PlayerColour } from "@/lib/game/constants";
import type { RoomSnapshot } from "@/lib/server/repo";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = (params.code ?? "").toUpperCase();

  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const existingToken = getSeatToken(code);
        if (existingToken) {
          const res = await getRoomApi(code);
          if (!active) return;
          setSnapshot(res.snapshot);
          setError(null);
          return;
        }

        const supabase = createBrowserSupabaseClient();
        const { data } = await supabase.auth.getUser();
        if (!active) return;
        if (!data.user) {
          router.replace(`/join/${encodeURIComponent(code)}`);
          return;
        }

        const joined = await joinRoomApi(code);
        if (!active) return;
        setSnapshot(joined.snapshot);
        setError(null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ClientApiError && err.code === "NOT_SIGNED_IN") {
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
    };
  }, [code, router]);

  // Temporary lobby poll until Phase 4 SSE stream replaces it
  useEffect(() => {
    if (!snapshot || snapshot.status !== "lobby") {
      return;
    }
    const timer = setInterval(() => {
      getRoomApi(code)
        .then((res) => setSnapshot(res.snapshot))
        .catch(() => {
          // Handled on explicit user actions
        });
    }, 2000);
    return () => clearInterval(timer);
  }, [code, snapshot]);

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
      <main className="mx-auto flex min-h-screen max-w-2xl items-center justify-center px-4">
        <p className="text-white/80">Loading room {code}…</p>
      </main>
    );
  }

  if (!snapshot) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl font-bold">Cannot Enter Room {code}</h1>
        <p className="rounded-lg bg-red-950/70 px-4 py-2 text-sm text-red-200">
          {error ?? "Room unavailable."}
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-xl bg-white px-5 py-2.5 font-semibold text-[#5a0f1b]"
        >
          Back to Home
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8">
      {snapshot.status === "lobby" ? (
        <Lobby
          snapshot={snapshot}
          onSelectColour={handleSelectColour}
          onToggleReady={handleToggleReady}
          onLeave={handleLeave}
          error={error}
        />
      ) : (
        <div className="mx-auto max-w-xl rounded-2xl border border-white/15 bg-black/25 p-6 text-center">
          <h1 className="text-2xl font-bold">Room {snapshot.inviteCode}</h1>
          <p className="mt-2 text-white/80">
            Game status: {snapshot.status}. Board UI will be wired in Phase 4.
          </p>
        </div>
      )}
    </main>
  );
}
