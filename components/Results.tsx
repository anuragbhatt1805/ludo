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

  return (
    <section className="mx-auto w-full max-w-lg rounded-2xl border border-white/20 bg-black/35 p-4 shadow-2xl sm:p-6">
      <h1 className="text-center text-2xl font-bold sm:text-3xl">Match Results</h1>
      <p className="mt-1 text-center text-sm text-white/75">
        Room {room.inviteCode}
      </p>

      <ol className="mt-5 space-y-2.5 sm:mt-6">
        {ranked.map((player) => (
          <li
            key={player.userId}
            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 sm:px-4 sm:py-3"
          >
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <span className="w-7 shrink-0 text-base font-bold text-amber-300 sm:text-lg">
                #{player.rank ?? "-"}
              </span>
              <PlayerSymbol colour={player.colour} size={22} />
              <span className="truncate font-medium">{player.displayName}</span>
            </div>
            <span className="shrink-0 text-xs uppercase tracking-wider text-white/60">
              {player.state === "removed" ? "LEFT" : "Finished"}
            </span>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={onLeave}
        className="mt-6 w-full touch-manipulation rounded-xl bg-[#4f46e5] px-4 py-3 font-semibold text-white transition hover:bg-[#6366f1]"
      >
        Leave Room
      </button>

      <AdSlot
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_LOBBY}
        format="horizontal"
        className="mt-5 w-full"
      />
    </section>
  );
}
