import { describe, expect, it } from "vitest";
import { summarizeMatchHistory } from "@/lib/match-history";

describe("summarizeMatchHistory", () => {
  it("returns zeroed stats when empty", () => {
    expect(summarizeMatchHistory([])).toEqual({
      totalMatches: 0,
      wins: 0,
      podiums: 0,
      winRatePct: 0,
      bestRank: null,
    });
  });

  it("computes wins, podiums, win rate, and best rank", () => {
    const summary = summarizeMatchHistory([
      { id: 1, room_id: "r1", players: 4, rank: 1, finished_at: "2026-12-10T10:00:00Z" },
      { id: 2, room_id: "r2", players: 6, rank: 3, finished_at: "2026-12-11T10:00:00Z" },
      { id: 3, room_id: "r3", players: 4, rank: 4, finished_at: "2026-12-12T10:00:00Z" },
      { id: 4, room_id: "r4", players: 2, rank: 1, finished_at: "2026-12-13T10:00:00Z" },
    ]);

    expect(summary).toEqual({
      totalMatches: 4,
      wins: 2,
      podiums: 3,
      winRatePct: 50,
      bestRank: 1,
    });
  });
});
