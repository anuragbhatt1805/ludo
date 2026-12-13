"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createRoomApi, joinRoomApi } from "@/lib/client/api";
import { AuthGate } from "./AuthGate";
import { MatchHistoryCard } from "./MatchHistoryCard";

export function HomeFlow() {
  const router = useRouter();
  const [authReady, setAuthReady] = useState<{
    displayName: string;
    isAnonymous: boolean;
  } | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleCreateRoom() {
    if (!authReady) return;
    setBusy(true);
    setError(null);
    try {
      const res = await createRoomApi(authReady.displayName);
      router.push(`/room/${encodeURIComponent(res.inviteCode)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create room.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!authReady) return;
    const raw = joinCode.trim();
    const match = raw.match(/(?:\/(?:join|room)\/)?([A-Za-z0-9]{4,12})\/?$/);
    const normalized = (match?.[1] ?? raw).toUpperCase();
    if (!normalized) {
      setError("Enter a room code.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await joinRoomApi(normalized, authReady.displayName);
      router.push(`/room/${encodeURIComponent(normalized)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join room.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6">
      <AuthGate
        nextPath="/"
        onAuthenticated={(info) => {
          setAuthReady(info);
          setError(null);
        }}
      />

      {authReady && (
        <div className="w-full space-y-4 rounded-2xl border border-white/15 bg-black/25 p-4 shadow-xl sm:p-6">
          <div className="text-sm text-white/80">
            Ready as <span className="font-semibold text-white">{authReady.displayName}</span>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-950/80 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleCreateRoom}
            className="w-full rounded-xl bg-[#4f46e5] px-4 py-3 font-semibold text-white transition hover:bg-[#6366f1] disabled:opacity-50"
          >
            Create Private Room
          </button>

          <form onSubmit={handleJoinRoom} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Invite code or link"
              maxLength={120}
              aria-label="Invite code"
              className="flex-1 rounded-xl border border-white/25 bg-black/30 px-3 py-2.5 text-base tracking-wide text-white placeholder:tracking-normal placeholder:text-white/40 focus:border-white focus:outline-none sm:text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="touch-manipulation rounded-xl bg-white px-4 py-2.5 font-semibold text-[#0f172a] transition hover:bg-white/90 disabled:opacity-50"
            >
              Join
            </button>
          </form>
        </div>
      )}

      {authReady && <MatchHistoryCard isAnonymous={authReady.isAnonymous} />}
    </div>
  );
}
