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
  onSelectHouseCount?: (houseCount: number) => Promise<void>;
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
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Lobby({
  snapshot,
  onSelectColour,
  onToggleReady,
  onSelectHouseCount,
  onStartGame,
  onLeave,
  error,
}: LobbyProps) {
  const minHouses = Math.max(4, snapshot.players.length);
  const [optimisticHouseCount, setOptimisticHouseCount] = useState<number | null>(
    null,
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [busy, setBusy] = useState(false);

  const serverHouses = Math.max(minHouses, snapshot.houseCount ?? minHouses);
  const effectiveHouseCount = Math.max(
    minHouses,
    optimisticHouseCount ?? serverHouses,
  );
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
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 py-3 sm:py-5">
      <div className="grid w-full grid-cols-1 items-start gap-8 lg:grid-cols-[1.45fr_370px] lg:gap-10">
        {/* Left: Editorial Tabletop Preview */}
        <section className="flex w-full flex-col items-center">
          <div className="mb-4 flex w-full max-w-[min(94vw,76dvh)] items-baseline justify-between border-b border-[var(--border-hairline)] pb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)] lg:max-w-[min(100%,76dvh)]">
            <span>
              Table Layout · {effectiveHouseCount}-House {HOUSE_LABELS[effectiveHouseCount]}
            </span>
            <span className={allReady ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"}>
              {snapshot.players.length < 2
                ? "Awaiting Players"
                : allReady
                  ? "Ready to Begin"
                  : `${readyCount}/${snapshot.players.length} Ready`}
            </span>
          </div>

          <LobbyBoardPreview
            players={snapshot.players}
            houseCount={effectiveHouseCount}
            youUserId={snapshot.you.userId}
            size="lobby"
            onSelectColour={(colour) => {
              void runAction(() => onSelectColour(colour));
            }}
            disabled={busy}
          />
          <p className="mt-3 text-center text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Click any open home on the board or pick a colour on the right
          </p>
        </section>

        {/* Right: Swiss Editorial Staging Column */}
        <aside className="w-full space-y-6 lg:border-l lg:border-[var(--border-hairline)] lg:pl-10">
          {/* Room Invite Header */}
          <div className="border-b border-[var(--border-hairline)] pb-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
                Private Room
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(onLeave)}
                className="touch-manipulation text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--ink-danger)] underline-offset-4 transition hover:underline disabled:opacity-45"
              >
                Leave
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
              <h1 className="font-display text-3xl font-semibold tracking-wider text-[var(--ink-primary)]">
                {snapshot.inviteCode}
              </h1>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="touch-manipulation border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--ink-primary)] transition hover:border-[var(--ink-primary)]"
                >
                  {copiedCode ? "Copied" : "Copy Code"}
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="touch-manipulation border border-[var(--ink-primary)] bg-[var(--bg-panel)] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--ink-primary)] transition hover:bg-[var(--ink-primary)] hover:text-[var(--bg-surface)]"
                >
                  {copiedLink ? "Link Copied!" : "Copy Invite Link"}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="border border-[var(--ink-danger)]/40 bg-[var(--bg-danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--ink-danger)]"
            >
              {error}
            </p>
          )}

          {/* Seated Players List */}
          <div className="space-y-3 border-b border-[var(--border-hairline)] pb-5">
            <div className="flex items-baseline justify-between text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              <span>Players ({snapshot.players.length}/8)</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-[var(--border-hairline)]">
              {snapshot.players.map((p) => {
                const isSelf = p.userId === snapshot.you.userId;
                return (
                  <li
                    key={p.userId}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerSymbol colour={p.colour} size={18} />
                      <span className="truncate font-medium text-[var(--ink-primary)]">
                        {p.displayName}
                      </span>
                      {isSelf && (
                        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                          (You)
                        </span>
                      )}
                      {p.isHost && (
                        <span className="border border-[var(--border-hairline)] px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                          Host
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                        p.ready ? "text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
                      }`}
                    >
                      {p.ready ? "Ready" : "Waiting"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Token Colour Picker */}
          <div className="space-y-3 border-b border-[var(--border-hairline)] pb-5">
            <div className="flex items-baseline justify-between text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              <span>Token Colour</span>
              {self && (
                <span className="text-[var(--ink-primary)]">{COLOUR_META[self.colour].label}</span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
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
                    className={`flex touch-manipulation flex-col items-center gap-1.5 border py-2.5 text-[10px] font-medium uppercase tracking-[0.1em] transition ${
                      isMine
                        ? "border-[var(--ink-primary)] bg-[var(--bg-panel)] text-[var(--ink-primary)] ring-1 ring-[var(--ink-primary)]"
                        : isTaken
                          ? "cursor-not-allowed border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-[var(--ink-muted)] opacity-35"
                          : "border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-muted)] hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <PlayerSymbol colour={colour} size={18} />
                    <span>{COLOUR_META[colour].label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Host Board Geometry Selector */}
          {snapshot.you.isHost ? (
            <div className="space-y-3 border-b border-[var(--border-hairline)] pb-5">
              <div className="flex items-baseline justify-between text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                <span>Board Geometry</span>
                <span>Min {minHouses}</span>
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
                      onClick={() => {
                        setOptimisticHouseCount(n);
                        if (onSelectHouseCount) {
                          void runAction(() => onSelectHouseCount(n)).finally(() => {
                            setOptimisticHouseCount(null);
                          });
                        }
                      }}
                      className={`flex touch-manipulation flex-col items-center gap-1 border py-2.5 text-center transition ${
                        active
                          ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]"
                          : disabled
                            ? "cursor-not-allowed border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-muted)] opacity-35"
                            : "border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]"
                      }`}
                    >
                      <BoardShapeIcon sides={n} />
                      <span className="font-display text-sm font-semibold">{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="border-b border-[var(--border-hairline)] pb-5 text-xs leading-relaxed text-[var(--ink-muted)]">
              {hostPlayer?.displayName ?? "The host"} selected a {effectiveHouseCount}-house ({HOUSE_LABELS[effectiveHouseCount]}) board.
            </p>
          )}

          {/* Editorial Action Footer */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(() => onToggleReady(!self?.ready))}
              className={`flex-1 touch-manipulation border px-4 py-3 text-xs font-medium uppercase tracking-[0.16em] transition disabled:opacity-45 ${
                self?.ready
                  ? "border-[var(--ink-primary)] bg-[var(--bg-panel)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                  : "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] hover:bg-[var(--ink-hover)]"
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
                className="flex-1 touch-manipulation border border-[var(--ink-primary)] bg-[var(--ink-primary)] px-4 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[var(--bg-surface)] transition hover:bg-[var(--ink-hover)] disabled:cursor-not-allowed disabled:border-[var(--border-hairline)] disabled:bg-[var(--border-hairline)] disabled:text-[var(--ink-muted)]"
              >
                Start Game
              </button>
            )}
          </div>
        </aside>
      </div>

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LOBBY}
        format="horizontal"
        className="mx-auto w-full max-w-3xl"
      />
    </div>
  );
}
