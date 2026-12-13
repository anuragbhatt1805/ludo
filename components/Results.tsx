"use client";

import { COLOUR_META } from "@/lib/game/constants";
import type { RoomSnapshot } from "@/lib/server/repo";
import { AdSlot } from "./AdSlot";
import { PlayerSymbol } from "./PlayerSymbol";

interface ResultsProps {
  room: RoomSnapshot;
  onLeave: () => void;
}

const RANK_STYLE: Record<number, { ring: string; badge: string; label: string }> = {
  1: {
    ring: "border-amber-300/60 bg-amber-400/10 ring-1 ring-amber-300/30",
    badge: "bg-amber-400 text-[#0f172a]",
    label: "Winner",
  },
  2: {
    ring: "border-slate-300/45 bg-slate-300/10",
    badge: "bg-slate-200 text-[#0f172a]",
    label: "2nd Place",
  },
  3: {
    ring: "border-orange-300/45 bg-orange-500/10",
    badge: "bg-orange-300 text-[#0f172a]",
    label: "3rd Place",
  },
};

export function Results({ room, onLeave }: ResultsProps) {
  const ranked = [...room.players].sort((a, b) => {
    const ra = a.rank ?? 99;
    const rb = b.rank ?? 99;
    return ra - rb;
  });

  const winner = ranked.find((p) => p.rank === 1) ?? ranked[0];
  const isSelfWinner = winner?.userId === room.you.userId;

  return (
    <section className="mx-auto w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-slate-900/80 shadow-[0_20px_50px_rgba(2,6,23,0.75)] backdrop-blur-md">
      <div
        className="h-1 w-full bg-gradient-to-r from-[#ef233c] via-[#16a34a] via-[#facc15] to-[#0ea5e9]"
        aria-hidden="true"
      />

      <div className="p-5 sm:p-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/40 bg-amber-400/15 shadow-lg">
            <svg viewBox="0 0 24 24" className="h-8 w-8 text-amber-300" aria-hidden="true">
              <path
                fill="currentColor"
                d="M7 4h10v2h3a1 1 0 0 1 1 1v2a4 4 0 0 1-4 4h-.3A5.5 5.5 0 0 1 13 15.9V18h3v2H8v-2h3v-2.1A5.5 5.5 0 0 1 7.3 13H7a4 4 0 0 1-4-4V7a1 1 0 0 1 1-1h3V4Zm-2 4v1a2 2 0 0 0 2 2h.1V8H5Zm12 3a2 2 0 0 0 2-2V8h-2.1v3H17Z"
              />
            </svg>
          </div>

          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 font-mono text-[11px] font-semibold tracking-widest text-white/75">
            ROOM {room.inviteCode}
          </span>
          <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            Match Results
          </h1>
          {winner && (
            <p className="mt-1 text-sm font-medium text-amber-200">
              {isSelfWinner
                ? "Victory! You claimed 1st place!"
                : `${winner.displayName} takes the crown!`}
            </p>
          )}
        </div>

        <ol className="mt-5 space-y-2.5">
          {ranked.map((player) => {
            const isLeft = player.state === "removed";
            const isSelf = player.userId === room.you.userId;
            const rankNum = player.rank ?? 99;
            const style = !isLeft ? RANK_STYLE[rankNum] : undefined;
            const hex = COLOUR_META[player.colour].hex;

            return (
              <li
                key={player.userId}
                className={`relative flex items-center justify-between gap-2 overflow-hidden rounded-xl border px-3.5 py-3 ${
                  style?.ring ??
                  (isLeft
                    ? "border-white/10 bg-black/25 opacity-70"
                    : "border-white/10 bg-slate-950/60")
                }`}
              >
                <span
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: hex }}
                  aria-hidden="true"
                />

                <div className="flex min-w-0 items-center gap-3 pl-1">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                      style?.badge ?? "bg-white/10 text-white/80"
                    }`}
                  >
                    #{player.rank ?? "-"}
                  </span>
                  <PlayerSymbol colour={player.colour} size={22} />
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-semibold text-white">
                      {player.displayName}
                    </span>
                    {isSelf && (
                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        You
                      </span>
                    )}
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    isLeft
                      ? "bg-red-950/75 text-red-200"
                      : rankNum === 1
                        ? "bg-amber-400/20 text-amber-200"
                        : "bg-white/10 text-white/75"
                  }`}
                >
                  {isLeft ? "LEFT" : (style?.label ?? "Finished")}
                </span>
              </li>
            );
          })}
        </ol>

        <button
          type="button"
          onClick={onLeave}
          className="mt-6 w-full touch-manipulation rounded-xl bg-[#4f46e5] px-4 py-3 font-semibold text-white shadow-[0_3px_0_0_#312e81] transition hover:bg-[#6366f1] active:translate-y-[1px]"
        >
          Leave Room
        </button>

        <AdSlot
          slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LOBBY}
          format="horizontal"
          className="mt-5 w-full"
        />
      </div>
    </section>
  );
}
