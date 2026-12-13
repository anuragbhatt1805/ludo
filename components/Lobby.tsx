"use client";

import { useState } from "react";
import { COLOUR_META, PLAYER_COLOURS, type PlayerColour } from "@/lib/game/constants";
import type { RoomSnapshot } from "@/lib/server/repo";
import { AdSlot } from "./AdSlot";
import { PlayerSymbol } from "./PlayerSymbol";

interface LobbyProps {
  snapshot: RoomSnapshot;
  onSelectColour: (colour: PlayerColour) => Promise<void>;
  onToggleReady: (ready: boolean) => Promise<void>;
  onStartGame?: (houseCount: number) => Promise<void>;
  onLeave: () => Promise<void>;
  error: string | null;
}

export function Lobby({
  snapshot,
  onSelectColour,
  onToggleReady,
  onStartGame,
  onLeave,
  error,
}: LobbyProps) {
  const minHouses = Math.max(4, snapshot.players.length);
  const [houseCount, setHouseCount] = useState<number>(minHouses);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const effectiveHouseCount = Math.max(houseCount, minHouses);
  const self = snapshot.players.find((p) => p.userId === snapshot.you.userId);
  const takenColours = new Set(
    snapshot.players
      .filter((p) => p.userId !== snapshot.you.userId)
      .map((p) => p.colour),
  );

  const allReady =
    snapshot.players.length >= 2 && snapshot.players.every((p) => p.ready);

  async function handleCopyLink() {
    const shareUrl = `${window.location.origin}/join/${snapshot.inviteCode}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function runAction(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 sm:space-y-6">
      <section className="rounded-2xl border border-white/15 bg-black/25 p-4 shadow-xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-white/60">
              Private Room Code
            </p>
            <h1 className="text-2xl font-bold tracking-widest sm:text-3xl">
              {snapshot.inviteCode}
            </h1>
          </div>

          <div className="flex w-full gap-2 sm:w-auto">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-1 touch-manipulation rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/20 sm:flex-none"
            >
              {copied ? "Link Copied!" : "Copy Invite Link"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(onLeave)}
              className="touch-manipulation rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-2 text-sm font-medium text-red-100 hover:bg-red-900/70 disabled:opacity-50"
            >
              Leave
            </button>
          </div>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-lg bg-red-950/80 px-4 py-2.5 text-sm text-red-200">
          {error}
        </p>
      )}

      <section className="rounded-2xl border border-white/15 bg-black/25 p-4 shadow-xl sm:p-5">
        <h2 className="text-lg font-semibold">
          Players ({snapshot.players.length}/8)
        </h2>
        <ul className="mt-3 divide-y divide-white/10">
          {snapshot.players.map((p) => (
            <li
              key={p.userId}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <div className="flex items-center gap-3">
                <PlayerSymbol colour={p.colour} size={22} />
                <span className="font-medium">{p.displayName}</span>
                {p.isHost && (
                  <span className="rounded bg-amber-500/25 px-2 py-0.5 text-xs font-semibold text-amber-200">
                    Host
                  </span>
                )}
                {p.userId === snapshot.you.userId && (
                  <span className="text-xs text-white/60">(You)</span>
                )}
              </div>

              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  p.ready
                    ? "bg-emerald-500/25 text-emerald-200"
                    : "bg-white/10 text-white/70"
                }`}
              >
                {p.ready ? "Ready" : "Waiting"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-white/15 bg-black/25 p-4 shadow-xl sm:p-5">
        <h2 className="text-lg font-semibold">Your Colour & Ready State</h2>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {PLAYER_COLOURS.map((colour) => {
            const isMine = self?.colour === colour;
            const isTaken = takenColours.has(colour);
            return (
              <button
                key={colour}
                type="button"
                disabled={busy || isTaken}
                onClick={() => runAction(() => onSelectColour(colour))}
                aria-label={`Choose ${COLOUR_META[colour].label}`}
                aria-pressed={isMine}
                className={`flex min-h-[54px] touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition ${
                  isMine
                    ? "border-white bg-white/20 font-semibold"
                    : isTaken
                      ? "cursor-not-allowed border-white/5 bg-black/20 opacity-35"
                      : "border-white/15 bg-black/25 hover:border-white/50"
                }`}
              >
                <PlayerSymbol colour={colour} size={20} />
                <span>{COLOUR_META[colour].label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction(() => onToggleReady(!self?.ready))}
            className={`w-full touch-manipulation rounded-xl px-5 py-2.5 font-semibold transition disabled:opacity-50 sm:w-auto ${
              self?.ready
                ? "border border-white/30 bg-white/15 hover:bg-white/25"
                : "bg-[#4f46e5] text-white hover:bg-[#6366f1]"
            }`}
          >
            {self?.ready ? "Cancel Ready" : "Mark Ready"}
          </button>

          {snapshot.you.isHost && (
            <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end">
              <label className="flex items-center gap-2 text-sm">
                <span>Houses:</span>
                <select
                  value={effectiveHouseCount}
                  onChange={(e) => setHouseCount(Number(e.target.value))}
                  className="rounded-lg border border-white/25 bg-[#0f172a] px-2.5 py-2 text-base text-white sm:py-1.5 sm:text-sm"
                >
                  {[4, 5, 6, 7, 8]
                    .filter((n) => n >= minHouses)
                    .map((n) => (
                      <option key={n} value={n}>
                        {n} Houses
                      </option>
                    ))}
                </select>
              </label>

              <button
                type="button"
                disabled={busy || !allReady || !onStartGame}
                onClick={() =>
                  onStartGame && runAction(() => onStartGame(effectiveHouseCount))
                }
                className="flex-1 touch-manipulation rounded-xl bg-white px-5 py-2.5 font-semibold text-[#0f172a] transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
              >
                Start Game
              </button>
            </div>
          )}
        </div>
      </section>

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LOBBY}
        format="horizontal"
        className="w-full"
      />
    </div>
  );
}
