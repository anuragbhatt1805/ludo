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
      <section className="w-full text-xs leading-relaxed text-[var(--ink-muted)]">
        Sign in or upgrade with Google above to maintain a permanent match archive.
      </section>
    );
  }

  return (
    <section className="w-full space-y-4">
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          03 · Match Archive
        </p>
        {summary.bestRank !== null && (
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--ink-primary)]">
            Best #{summary.bestRank}
          </span>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-[var(--ink-muted)]">Loading match archive…</p>
      ) : error ? (
        <p className="text-xs text-[var(--ink-danger)]">{error}</p>
      ) : rows.length === 0 ? (
        <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
          No completed matches recorded yet. Finish a game to begin your archive.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 border-y border-[var(--border-hairline)] py-3 text-center">
            <div>
              <p className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                {summary.totalMatches}
              </p>
              <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Matches
              </p>
            </div>
            <div className="border-x border-[var(--border-hairline)]">
              <p className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                {summary.wins}
              </p>
              <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Wins (#1)
              </p>
            </div>
            <div>
              <p className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                {summary.winRatePct}%
              </p>
              <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Win Rate
              </p>
            </div>
          </div>

          <ul className="max-h-48 divide-y divide-[var(--border-hairline)] overflow-y-auto text-xs">
            {rows.slice(0, 10).map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="font-display text-base font-semibold text-[var(--ink-primary)]">
                    #{row.rank}
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    {row.players}-player match
                  </span>
                </div>
                <span className="text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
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
