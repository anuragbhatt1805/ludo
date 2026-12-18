"use client";

import type { RoomSnapshot } from "@/lib/server/repo";
import { AdSlot } from "./AdSlot";
import { PlayerSymbol } from "./PlayerSymbol";

interface ResultsProps {
  room: RoomSnapshot;
  onLeave: () => void;
}

export function Results({ room, onLeave }: ResultsProps) {
  const ranked = [...room.players].sort((a, b) => {
    const ra = a.rank ?? 99;
    const rb = b.rank ?? 99;
    return ra - rb;
  });

  const winner = ranked.find((p) => p.rank === 1) ?? ranked[0];
  const isSelfWinner = winner?.userId === room.you.userId;

  return (
    <section className="mx-auto w-full max-w-xl py-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--ink-muted)]">
          Final Standings · Room {room.inviteCode}
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
          Match Results
        </h1>
        {winner && (
          <p className="mt-2 font-display text-lg italic text-[var(--ink-muted)]">
            {isSelfWinner
              ? "Victory — You claimed first place."
              : `${winner.displayName} claims first place.`}
          </p>
        )}
      </div>

      <ol className="mt-4 divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
        {ranked.map((player) => {
          const isLeft = player.state === "removed";
          const isSelf = player.userId === room.you.userId;
          const rankNum = player.rank ?? 99;

          return (
            <li
              key={player.userId}
              className={`flex items-center justify-between gap-4 py-4 ${
                isLeft ? "opacity-55" : ""
              }`}
            >
              <div className="flex min-w-0 items-center gap-4">
                <span className="w-9 shrink-0 font-display text-2xl font-semibold text-[var(--ink-primary)]">
                  #{player.rank ?? "-"}
                </span>
                <PlayerSymbol colour={player.colour} size={22} />
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-base font-medium text-[var(--ink-primary)]">
                    {player.displayName}
                  </span>
                  {isSelf && (
                    <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      (You)
                    </span>
                  )}
                </div>
              </div>

              <span
                className={`shrink-0 text-[11px] font-medium uppercase tracking-[0.16em] ${
                  isLeft
                    ? "text-[var(--ink-danger)]"
                    : rankNum === 1
                      ? "text-[var(--ink-primary)]"
                      : "text-[var(--ink-muted)]"
                }`}
              >
                {isLeft ? "LEFT" : rankNum === 1 ? "Winner" : "Finished"}
              </span>
            </li>
          );
        })}
      </ol>

      <button
        type="button"
        onClick={onLeave}
        className="mt-8 w-full touch-manipulation bg-[var(--ink-primary)] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[var(--bg-surface)] transition hover:bg-[var(--ink-hover)]"
      >
        Leave Room
      </button>

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LOBBY}
        format="horizontal"
        className="mt-8 w-full"
      />
    </section>
  );
}
