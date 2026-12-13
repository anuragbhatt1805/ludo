"use client";

import { useEffect, useMemo, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/client/supabase";
import {
  summarizeMatchHistory,
  type MatchHistoryRow,
} from "@/lib/match-history";

interface MatchHistoryCardProps {
  isAnonymous: boolean;
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function MatchHistoryCard({ isAnonymous }: MatchHistoryCardProps) {
  const [rows, setRows] = useState<MatchHistoryRow[]>([]);
  const [loading, setLoading] = useState(!isAnonymous);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAnonymous) {
      return;
    }

    let active = true;
    const supabase = createBrowserSupabaseClient();

    supabase
      .from("match_history")
      .select("id, room_id, players, rank, finished_at")
      .order("finished_at", { ascending: false })
      .limit(25)
      .then(({ data, error: queryErr }) => {
        if (!active) return;
        if (queryErr) {
          setError("Could not load match history.");
        } else {
          setRows((data ?? []) as MatchHistoryRow[]);
          setError(null);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAnonymous]);

  const summary = useMemo(() => summarizeMatchHistory(rows), [rows]);

  if (isAnonymous) {
    return (
      <section className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-xs text-white/70">
        Sign in or upgrade with Google above to record match history &amp; stats.
      </section>
    );
  }

  return (
    <section className="w-full space-y-3 rounded-2xl border border-white/15 bg-slate-900/75 p-4 shadow-[0_20px_50px_rgba(2,6,23,0.65)] backdrop-blur-md sm:p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Your Match History</h2>
        {summary.bestRank !== null && (
          <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-200">
            Best #{summary.bestRank}
          </span>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-white/60">Loading recent matches…</p>
      ) : error ? (
        <p className="text-xs text-red-200">{error}</p>
      ) : rows.length === 0 ? (
        <p className="text-xs text-white/65">
          No completed matches yet. Finish a game to build your record.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2">
              <p className="text-lg font-bold text-white">{summary.totalMatches}</p>
              <p className="text-[11px] text-white/60">Matches</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2">
              <p className="text-lg font-bold text-amber-300">{summary.wins}</p>
              <p className="text-[11px] text-white/60">Wins (#1)</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2">
              <p className="text-lg font-bold text-emerald-300">{summary.winRatePct}%</p>
              <p className="text-[11px] text-white/60">Win Rate</p>
            </div>
          </div>

          <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {rows.slice(0, 10).map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-black/25 px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-bold ${
                      row.rank === 1
                        ? "bg-amber-400/25 text-amber-200"
                        : row.rank <= 3
                          ? "bg-indigo-500/25 text-indigo-200"
                          : "bg-white/10 text-white/75"
                    }`}
                  >
                    #{row.rank}
                  </span>
                  <span className="text-white/85">
                    {row.players}-player match
                  </span>
                </div>
                <span className="text-white/55">
                  {formatDateLabel(row.finished_at)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
