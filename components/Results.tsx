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
      <div className="border-b border-[#E5E1D9] pb-6 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#6B655D]">
          Final Standings · Room {room.inviteCode}
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-[#171512] sm:text-5xl">
          Match Results
        </h1>
        {winner && (
          <p className="mt-2 font-display text-lg italic text-[#6B655D]">
            {isSelfWinner
              ? "Victory — You claimed first place."
              : `${winner.displayName} claims first place.`}
          </p>
        )}
      </div>

      <ol className="mt-4 divide-y divide-[#E5E1D9] border-b border-[#E5E1D9]">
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
                <span className="w-9 shrink-0 font-display text-2xl font-semibold text-[#171512]">
                  #{player.rank ?? "-"}
                </span>
                <PlayerSymbol colour={player.colour} size={22} />
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-base font-medium text-[#171512]">
                    {player.displayName}
                  </span>
                  {isSelf && (
                    <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#6B655D]">
                      (You)
                    </span>
                  )}
                </div>
              </div>

              <span
                className={`shrink-0 text-[11px] font-medium uppercase tracking-[0.16em] ${
                  isLeft
                    ? "text-[#7f1d1d]"
                    : rankNum === 1
                      ? "text-[#171512]"
                      : "text-[#6B655D]"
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
        className="mt-8 w-full touch-manipulation bg-[#171512] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[#F9F7F2] transition hover:bg-[#2E2A25]"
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
