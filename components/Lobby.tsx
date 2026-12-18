"use client";

import { useState } from "react";
import { COLOUR_META, PLAYER_COLOURS, type PlayerColour } from "@/lib/game/constants";
import type { RoomSnapshot } from "@/lib/server/repo";
import { AdSlot } from "./AdSlot";
import { LobbyBoardPreview } from "./LobbyBoardPreview";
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

function BoardShapeIcon({ sides }: { sides: number }) {
  const pts: string[] = [];
  for (let i = 0; i < sides; i += 1) {
    const angle =
      -Math.PI / 2 +
      (i * 2 * Math.PI) / sides +
      (sides === 4 ? Math.PI / 4 : 0);
    const r = sides === 4 ? 10.5 : 9.5;
    pts.push(
      `${(12 + Math.cos(angle) * r).toFixed(1)},${(12 + Math.sin(angle) * r).toFixed(1)}`,
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <polygon
        points={pts.join(" ")}
        fill="currentColor"
        fillOpacity={0.2}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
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
    <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6">
      <div className="grid w-full grid-cols-1 items-center gap-6 lg:grid-cols-[1.15fr_390px] lg:gap-8">
        {/* Left: Live Interactive Table Preview floating on felt */}
        <div className="flex flex-col items-center">
          <div className="mb-2 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="rounded-full border border-white/15 bg-slate-950/70 px-3 py-1 font-semibold text-white/85">
              Live Table Preview · {effectiveHouseCount}-House {HOUSE_LABELS[effectiveHouseCount]}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold ${
                allReady
                  ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                  : "border border-amber-300/35 bg-amber-500/15 text-amber-200"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  allReady ? "animate-pulse bg-emerald-400" : "bg-amber-300"
                }`}
                aria-hidden="true"
              />
              {snapshot.players.length < 2
                ? "Waiting for friends"
                : allReady
                  ? "All Ready!"
                  : `${readyCount}/${snapshot.players.length} Ready`}
            </span>
          </div>

          <LobbyBoardPreview
            players={snapshot.players}
            houseCount={effectiveHouseCount}
            youUserId={snapshot.you.userId}
          />
        </div>

        {/* Right: Unified Tabletop Staging Dock */}
        <aside className="w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950/80 shadow-[0_22px_55px_rgba(2,6,23,0.8)] backdrop-blur-md">
          <div
            className="h-1 w-full bg-gradient-to-r from-[#ef233c] via-[#16a34a] via-[#facc15] to-[#0ea5e9]"
            aria-hidden="true"
          />

          <div className="space-y-5 p-4 sm:p-5">
            {/* Room Code + Invite Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
              <div>
                <p className="text-[11px] font-semibold text-white/55">
                  Room Invite Code
                </p>
                <div className="mt-0.5 flex items-center gap-2">
                  <h1 className="font-mono text-2xl font-bold tracking-widest text-white">
                    {snapshot.inviteCode}
                  </h1>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="touch-manipulation rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-white/75 transition hover:bg-white/15 hover:text-white"
                  >
                    {copiedCode ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className={`touch-manipulation rounded-full border px-3 py-1.5 text-xs font-bold transition ${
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
                  className="touch-manipulation rounded-full border border-red-400/40 bg-red-950/65 px-3 py-1.5 text-xs font-bold text-red-100 transition hover:bg-red-900/75 disabled:opacity-50"
                >
                  Leave
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-400/35 bg-red-950/85 px-3.5 py-2 text-xs text-red-100"
              >
                {error}
              </p>
            )}

            {/* Compact Seated Players Strip */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white/85">
                  Seated ({snapshot.players.length}/8)
                </span>
                <span className="text-white/50">See board preview for positions</span>
              </div>
              <ul className="flex flex-wrap gap-1.5">
                {snapshot.players.map((p) => {
                  const hex = COLOUR_META[p.colour].hex;
                  const isSelf = p.userId === snapshot.you.userId;
                  return (
                    <li
                      key={p.userId}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                        p.ready
                          ? "border-emerald-400/40 bg-emerald-500/15 text-white"
                          : "border-white/15 bg-slate-900/80 text-white/85"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full ring-1 ring-white/40"
                        style={{ backgroundColor: hex }}
                        aria-hidden="true"
                      />
                      <span className="max-w-[110px] truncate font-semibold">
                        {p.displayName}
                      </span>
                      {isSelf && (
                        <span className="text-[10px] font-bold text-amber-200">
                          (You)
                        </span>
                      )}
                      {p.isHost && (
                        <span className="text-[10px] text-amber-300" title="Host">
                          ★
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold ${
                          p.ready ? "text-emerald-300" : "text-white/45"
                        }`}
                      >
                        {p.ready ? "✓" : "…"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Tactile Colour Chips */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white/85">Pick Your Colour</span>
                {self && (
                  <span className="font-semibold text-white/70">
                    {COLOUR_META[self.colour].label}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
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
                      className={`flex touch-manipulation flex-col items-center gap-1 rounded-xl border py-2 text-[11px] transition ${
                        isMine
                          ? "border-white bg-white/15 font-bold text-white ring-2 ring-amber-300/70"
                          : isTaken
                            ? "cursor-not-allowed border-white/5 bg-black/25 opacity-30"
                            : "border-white/15 bg-slate-900/70 text-white/80 hover:border-white/45 hover:bg-white/5"
                      }`}
                    >
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-full shadow-inner"
                        style={{ backgroundColor: `${hex}28` }}
                      >
                        <PlayerSymbol colour={colour} size={18} />
                      </span>
                      <span>{COLOUR_META[colour].label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Host Board Shape Selector (Updates Preview Live) */}
            {snapshot.you.isHost ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white/85">Board Houses</span>
                  <span className="text-white/50">Updates preview</span>
                </div>
                <div
                  className="grid grid-cols-5 gap-1.5"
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
                        className={`flex touch-manipulation flex-col items-center gap-0.5 rounded-xl border py-2 text-center transition ${
                          active
                            ? "border-amber-300/80 bg-amber-400/15 font-bold text-amber-100 ring-1 ring-amber-300/50"
                            : disabled
                              ? "cursor-not-allowed border-white/5 bg-black/20 text-white/25"
                              : "border-white/15 bg-slate-900/70 text-white/75 hover:border-white/40"
                        }`}
                      >
                        <BoardShapeIcon sides={n} />
                        <span className="text-xs font-bold">{n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/65">
                {hostPlayer?.displayName ?? "The host"} chooses the final board size (4–8 houses) when starting.
              </p>
            )}

            {/* Launch Footer */}
            <div className="flex flex-col gap-2.5 border-t border-white/10 pt-4 sm:flex-row">
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(() => onToggleReady(!self?.ready))}
                className={`flex-1 touch-manipulation rounded-xl px-4 py-3 text-sm font-bold transition active:translate-y-[1px] disabled:opacity-50 ${
                  self?.ready
                    ? "border border-emerald-400/45 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30"
                    : "bg-[#4f46e5] text-white shadow-[0_4px_0_0_#312e81] hover:bg-[#6366f1]"
                }`}
              >
                {self?.ready ? "Cancel Ready" : "Mark Ready"}
              </button>

              {snapshot.you.isHost && (
                <button
                  type="button"
                  disabled={busy || !allReady || !onStartGame}
                  onClick={() =>
                    onStartGame && runAction(() => onStartGame(effectiveHouseCount))
                  }
                  className="flex-1 touch-manipulation rounded-xl bg-white px-4 py-3 text-sm font-extrabold text-[#0f172a] shadow-[0_4px_0_0_#cbd5e1] transition hover:bg-white/90 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                >
                  Start Game
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LOBBY}
        format="horizontal"
        className="w-full max-w-3xl"
      />
    </div>
  );
}
