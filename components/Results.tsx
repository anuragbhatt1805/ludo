"use client";

import type { RoomSnapshot } from "@/lib/server/repo";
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
    <section className="mx-auto w-full max-w-lg rounded-2xl border border-white/20 bg-black/35 p-6 shadow-2xl">
      <h1 className="text-center text-3xl font-bold">Match Results</h1>
      <p className="mt-1 text-center text-sm text-white/75">
        Room {room.inviteCode}
      </p>

      <ol className="mt-6 space-y-2.5">
        {ranked.map((player) => (
          <li
            key={player.userId}
            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <span className="w-7 text-lg font-bold text-amber-300">
                #{player.rank ?? "-"}
              </span>
              <PlayerSymbol colour={player.colour} size={22} />
              <span className="font-medium">{player.displayName}</span>
            </div>
            <span className="text-xs uppercase tracking-wider text-white/60">
              {player.state === "removed" ? "Removed" : "Finished"}
            </span>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={onLeave}
        className="mt-6 w-full rounded-xl bg-[#a4161a] px-4 py-3 font-semibold text-white transition hover:bg-[#ba181b]"
      >
        Leave Room
      </button>
    </section>
  );
}
