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
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      <AuthGate
        nextPath="/"
        onAuthenticated={(info) => {
          setAuthReady(info);
          setError(null);
        }}
      />

      {authReady && (
        <section className="w-full space-y-4 rounded-2xl border border-white/15 bg-slate-950/75 p-4 shadow-[0_20px_50px_rgba(2,6,23,0.7)] backdrop-blur-md sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white">
              Ready, {authReady.displayName}!
            </h2>
            <span className="text-xs font-medium text-white/60">
              Host or Join
            </span>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-red-400/30 bg-red-950/80 px-3.5 py-2 text-sm text-red-200">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleCreateRoom}
            className="flex w-full touch-manipulation items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-[#6366f1] to-[#4f46e5] px-4 py-3.5 font-bold text-white shadow-[0_4px_0_0_#312e81,0_10px_25px_rgba(79,70,229,0.4)] transition hover:brightness-110 active:translate-y-[2px] active:shadow-[0_2px_0_0_#312e81] disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
              <circle cx="15.5" cy="8.5" r="1.5" fill="currentColor" />
              <circle cx="12" cy="12" r="1.5" fill="currentColor" />
              <circle cx="8.5" cy="15.5" r="1.5" fill="currentColor" />
              <circle cx="15.5" cy="15.5" r="1.5" fill="currentColor" />
            </svg>
            <span>Create Private Room</span>
          </button>

          <form onSubmit={handleJoinRoom} className="flex flex-col gap-2 pt-1 sm:flex-row">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Room code or invite link"
              maxLength={120}
              aria-label="Invite code"
              className="flex-1 rounded-xl border border-white/20 bg-slate-900/85 px-3.5 py-2.5 font-mono text-base uppercase tracking-wider text-white placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-white/35 focus:border-amber-300 focus:ring-2 focus:ring-amber-300/25 focus:outline-none sm:text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="touch-manipulation rounded-xl bg-white px-5 py-2.5 font-bold text-[#0f172a] shadow-[0_3px_0_0_#cbd5e1] transition hover:bg-white/90 active:translate-y-[1px] disabled:opacity-50"
            >
              Join Table
            </button>
          </form>
        </section>
      )}

      {authReady && <MatchHistoryCard isAnonymous={authReady.isAnonymous} />}
    </div>
  );
}
