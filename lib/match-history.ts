export interface MatchHistoryRow {
  id: number;
  room_id: string;
  players: number;
  rank: number;
  finished_at: string;
}

export interface MatchHistorySummary {
  totalMatches: number;
  wins: number;
  podiums: number;
  winRatePct: number;
  bestRank: number | null;
}

export function summarizeMatchHistory(
  rows: MatchHistoryRow[],
): MatchHistorySummary {
  const totalMatches = rows.length;
  if (totalMatches === 0) {
    return {
      totalMatches: 0,
      wins: 0,
      podiums: 0,
      winRatePct: 0,
      bestRank: null,
    };
  }

  let wins = 0;
  let podiums = 0;
  let bestRank = Number.POSITIVE_INFINITY;

  for (const row of rows) {
    if (row.rank === 1) wins += 1;
    if (row.rank >= 1 && row.rank <= 3) podiums += 1;
    if (row.rank >= 1 && row.rank < bestRank) bestRank = row.rank;
  }

  return {
    totalMatches,
    wins,
    podiums,
    winRatePct: Math.round((wins / totalMatches) * 100),
    bestRank: Number.isFinite(bestRank) ? bestRank : null,
  };
}
