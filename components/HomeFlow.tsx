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
    <div className="flex w-full max-w-md flex-col gap-8">
      <AuthGate
        nextPath="/"
        onAuthenticated={(info) => {
          setAuthReady(info);
          setError(null);
        }}
      />

      {authReady && (
        <section className="w-full space-y-5 border-b border-[#E5E1D9] pb-8">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#6B655D]">
              02 · Enter Table
            </p>
            <span className="text-xs text-[#6B655D]">{authReady.displayName}</span>
          </div>

          <h2 className="text-2xl font-semibold text-[#171512]">
            Host or Join a Room
          </h2>

          {error && (
            <p role="alert" className="border border-[#991b1b]/35 bg-[#991b1b]/5 px-3.5 py-2.5 text-sm text-[#7f1d1d]">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleCreateRoom}
            className="w-full touch-manipulation bg-[#171512] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[#F9F7F2] transition hover:bg-[#2E2A25] disabled:opacity-45"
          >
            Create Private Room
          </button>

          <form onSubmit={handleJoinRoom} className="space-y-2 pt-1">
            <label
              htmlFor="joinCodeInput"
              className="block text-[11px] font-medium uppercase tracking-[0.16em] text-[#6B655D]"
            >
              Or Join with Invite Code
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="joinCodeInput"
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Invite code or link"
                maxLength={120}
                aria-label="Invite code"
                className="flex-1 border border-[#D8D3C8] bg-white px-3.5 py-2.5 font-mono text-base uppercase tracking-wider text-[#171512] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-[#9A9389] focus:border-[#171512] focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="touch-manipulation border border-[#171512] bg-transparent px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#171512] transition hover:bg-[#171512] hover:text-[#F9F7F2] disabled:opacity-45"
              >
                Join
              </button>
            </div>
          </form>
        </section>
      )}

      {authReady && <MatchHistoryCard isAnonymous={authReady.isAnonymous} />}
    </div>
  );
}
