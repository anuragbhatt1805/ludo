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

const HOUSE_LABELS: Record<number, string> = {
  4: "Square",
  5: "Pentagon",
  6: "Hexagon",
  7: "Heptagon",
  8: "Octagon",
};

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
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [busy, setBusy] = useState(false);

  const effectiveHouseCount = Math.max(houseCount, minHouses);
  const self = snapshot.players.find((p) => p.userId === snapshot.you.userId);
  const hostPlayer = snapshot.players.find((p) => p.isHost);
  const takenColours = new Set(
    snapshot.players
      .filter((p) => p.userId !== snapshot.you.userId)
      .map((p) => p.colour),
  );

  const readyCount = snapshot.players.filter((p) => p.ready).length;
  const allReady =
    snapshot.players.length >= 2 && snapshot.players.every((p) => p.ready);
  const openPlaceholderCount = Math.max(0, 4 - snapshot.players.length);

  async function handleCopyLink() {
    const shareUrl = `${window.location.origin}/join/${snapshot.inviteCode}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function handleCopyCode() {
    await navigator.clipboard.writeText(snapshot.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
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
    <div className="mx-auto w-full max-w-3xl space-y-4 sm:space-y-5">
      {/* Arena Header Ticket */}
      <section className="overflow-hidden rounded-2xl border border-white/15 bg-slate-900/80 shadow-[0_20px_50px_rgba(2,6,23,0.65)] backdrop-blur-md">
        <div
          className="h-1 w-full bg-gradient-to-r from-[#ef233c] via-[#16a34a] via-[#facc15] to-[#0ea5e9]"
          aria-hidden="true"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-indigo-300">
                Game Lobby
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  allReady
                    ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                    : "border border-amber-300/30 bg-amber-500/15 text-amber-200"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    allReady ? "animate-pulse bg-emerald-400" : "bg-amber-300"
                  }`}
                  aria-hidden="true"
                />
                {snapshot.players.length < 2
                  ? "Need 2+ Players"
                  : allReady
                    ? "Ready to Launch"
                    : `${readyCount}/${snapshot.players.length} Ready`}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-2.5">
              <h1 className="font-mono text-2xl font-bold tracking-widest text-white sm:text-3xl">
                {snapshot.inviteCode}
              </h1>
              <button
                type="button"
                onClick={handleCopyCode}
                className="touch-manipulation rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/75 transition hover:bg-white/15 hover:text-white"
              >
                {copiedCode ? "Copied" : "Copy Code"}
              </button>
            </div>
          </div>

          <div className="flex w-full gap-2 sm:w-auto">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`flex-1 touch-manipulation rounded-xl border px-3.5 py-2 text-sm font-semibold transition sm:flex-none ${
                copiedLink
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100"
                  : "border-white/25 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {copiedLink ? "Link Copied!" : "Copy Invite Link"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(onLeave)}
              className="touch-manipulation rounded-xl border border-red-400/40 bg-red-950/60 px-3.5 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-900/70 disabled:opacity-50"
            >
              Leave
            </button>
          </div>
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-400/35 bg-red-950/85 px-4 py-2.5 text-sm text-red-100"
        >
          {error}
        </p>
      )}

      {/* Visual Seat Roster */}
      <section className="rounded-2xl border border-white/15 bg-slate-900/75 p-4 shadow-xl backdrop-blur-md sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white sm:text-lg">
            Table Seats ({snapshot.players.length}/8)
          </h2>
          <span className="text-xs text-white/60">
            Invite friends to fill up to 8 seats
          </span>
        </div>

        <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {snapshot.players.map((p) => {
            const hex = COLOUR_META[p.colour].hex;
            const isSelf = p.userId === snapshot.you.userId;
            return (
              <li
                key={p.userId}
                className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border px-3.5 py-3 transition ${
                  isSelf
                    ? "border-white/30 bg-white/10"
                    : "border-white/10 bg-slate-950/55"
                }`}
              >
                <span
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: hex }}
                  aria-hidden="true"
                />
                <div className="flex min-w-0 items-center gap-2.5 pl-1">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15"
                    style={{ backgroundColor: `${hex}22` }}
                  >
                    <PlayerSymbol colour={p.colour} size={22} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-semibold text-white">
                        {p.displayName}
                      </span>
                      {isSelf && (
                        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white/90">
                          You
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/60">
                      <span>Seat {p.seat + 1}</span>
                      <span>·</span>
                      <span>{COLOUR_META[p.colour].label}</span>
                      {p.isHost && (
                        <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          Host
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                    p.ready
                      ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                      : "border border-white/10 bg-white/5 text-white/65"
                  }`}
                >
                  {p.ready ? "Ready ✓" : "Waiting"}
                </span>
              </li>
            );
          })}

          {Array.from({ length: openPlaceholderCount }, (_, i) => (
            <li
              key={`open-${i}`}
              className="flex items-center justify-between rounded-xl border border-dashed border-white/15 bg-black/15 px-3.5 py-3 text-xs text-white/45"
            >
              <span>Open Seat</span>
              <span>Share invite link</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Token Colour & Launch Controls */}
      <section className="rounded-2xl border border-white/15 bg-slate-900/75 p-4 shadow-xl backdrop-blur-md sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white sm:text-lg">
            Choose Your Token Colour
          </h2>
          {self && (
            <span className="text-xs text-white/65">
              Playing as{" "}
              <strong className="text-white">{COLOUR_META[self.colour].label}</strong>
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {PLAYER_COLOURS.map((colour) => {
            const isMine = self?.colour === colour;
            const isTaken = takenColours.has(colour);
            const hex = COLOUR_META[colour].hex;
            return (
              <button
                key={colour}
                type="button"
                disabled={busy || isTaken}
                onClick={() => runAction(() => onSelectColour(colour))}
                aria-label={`Choose ${COLOUR_META[colour].label}`}
                aria-pressed={isMine}
                className={`relative flex min-h-[60px] touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition ${
                  isMine
                    ? "border-white bg-white/15 font-bold shadow-md ring-2 ring-white/40"
                    : isTaken
                      ? "cursor-not-allowed border-white/5 bg-black/25 opacity-35"
                      : "border-white/15 bg-slate-950/60 hover:border-white/45 hover:bg-white/5"
                }`}
              >
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${hex}26` }}
                >
                  <PlayerSymbol colour={colour} size={18} />
                </span>
                <span className="text-[11px]">{COLOUR_META[colour].label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 space-y-4 border-t border-white/10 pt-4">
          {snapshot.you.isHost && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-white/75">
                  Board Size
                </span>
                <span className="text-white/55">
                  Must fit at least {minHouses} houses
                </span>
              </div>
              <div
                className="grid grid-cols-5 gap-1.5 sm:gap-2"
                role="group"
                aria-label="Board houses"
              >
                {[4, 5, 6, 7, 8].map((n) => {
                  const disabled = n < minHouses || busy;
                  const active = effectiveHouseCount === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => setHouseCount(n)}
                      className={`flex touch-manipulation flex-col items-center rounded-xl border px-2 py-2 text-center transition ${
                        active
                          ? "border-indigo-400 bg-indigo-500/25 text-white ring-1 ring-indigo-300/60"
                          : disabled
                            ? "cursor-not-allowed border-white/5 bg-black/20 text-white/25"
                            : "border-white/15 bg-slate-950/60 text-white/80 hover:border-white/40"
                      }`}
                    >
                      <span className="text-sm font-bold">{n}</span>
                      <span className="text-[10px] opacity-75">
                        {HOUSE_LABELS[n]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(() => onToggleReady(!self?.ready))}
              className={`w-full touch-manipulation rounded-xl px-5 py-3 font-semibold transition active:translate-y-[1px] disabled:opacity-50 sm:w-auto ${
                self?.ready
                  ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30"
                  : "bg-[#4f46e5] text-white shadow-[0_3px_0_0_#312e81] hover:bg-[#6366f1]"
              }`}
            >
              {self?.ready ? "Cancel Ready" : "Mark Ready"}
            </button>

            {snapshot.you.isHost ? (
              <button
                type="button"
                disabled={busy || !allReady || !onStartGame}
                onClick={() =>
                  onStartGame && runAction(() => onStartGame(effectiveHouseCount))
                }
                className="w-full touch-manipulation rounded-xl bg-white px-6 py-3 font-bold text-[#0f172a] shadow-[0_3px_0_0_#cbd5e1] transition hover:bg-white/90 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none sm:w-auto"
              >
                Start Game
              </button>
            ) : (
              <p className="text-center text-xs text-white/65 sm:text-right">
                {allReady
                  ? `All set! Waiting for ${hostPlayer?.displayName ?? "the host"} to start…`
                  : "Tap Mark Ready once your colour is picked."}
              </p>
            )}
          </div>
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
