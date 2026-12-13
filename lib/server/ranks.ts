import type { GameState } from "@/lib/game";
import type { RoomPlayerRow } from "./repo";

export function computeFinalRanks(
  players: RoomPlayerRow[],
  state: GameState,
): { user_id: string; miss_count: number; state: string; rank: number }[] {
  const seatToPlayer = new Map(players.map((p) => [p.seat, p]));
  const total = players.length;
  const updates: {
    user_id: string;
    miss_count: number;
    state: string;
    rank: number;
  }[] = [];

  state.finishOrder.forEach((seat, idx) => {
    const p = seatToPlayer.get(seat);
    if (!p) return;
    updates.push({
      user_id: p.user_id,
      miss_count: p.miss_count,
      state: "finished",
      rank: idx + 1,
    });
  });

  // First removed player ranks last (FR-18 / ludo-rules.md §12)
  state.removedOrder.forEach((seat, idx) => {
    const p = seatToPlayer.get(seat);
    if (!p) return;
    updates.push({
      user_id: p.user_id,
      miss_count: p.miss_count,
      state: "removed",
      rank: total - idx,
    });
  });

  return updates;
}
