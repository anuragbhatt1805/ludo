"use client";

import { useEffect, useState } from "react";

interface TimerProps {
  deadlineAt: string | null;
  serverTime: string | null;
  activeLabel: string;
}

export function Timer({ deadlineAt, serverTime, activeLabel }: TimerProps) {
  const [clockOffsetMs] = useState(() =>
    serverTime ? Date.parse(serverTime) - Date.now() : 0,
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (!deadlineAt) return 0;
    const diff = Date.parse(deadlineAt) - (Date.now() + clockOffsetMs);
    return Math.max(0, Math.ceil(diff / 1000));
  });

  useEffect(() => {
    if (!deadlineAt) {
      return;
    }

    const update = () => {
      const targetMs = Date.parse(deadlineAt);
      const serverNow = Date.now() + clockOffsetMs;
      const secs = Math.max(0, Math.ceil((targetMs - serverNow) / 1000));
      setSecondsLeft(secs);
    };

    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [deadlineAt, clockOffsetMs]);

  if (!deadlineAt) {
    return null;
  }

  const pct = Math.min(100, Math.max(0, (secondsLeft / 30) * 100));
  const urgent = secondsLeft <= 5;
  const warning = secondsLeft <= 10 && secondsLeft > 5;

  return (
    <div
      className="flex items-center gap-3"
      aria-label={`Turn timer for ${activeLabel}: ${secondsLeft} seconds`}
    >
      <div className="h-[3px] flex-1 overflow-hidden bg-[var(--border-hairline)]">
        <div
          className={`h-full transition-all duration-200 ${
            urgent
              ? "bg-[var(--ink-danger)]"
              : warning
                ? "bg-[var(--ink-warning)]"
                : "bg-[var(--ink-primary)]"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={`min-w-[2.25rem] text-right font-display text-lg font-semibold tabular-nums ${
          urgent
            ? "text-[var(--ink-danger)]"
            : warning
              ? "text-[var(--ink-warning)]"
              : "text-[var(--ink-primary)]"
        }`}
      >
        {secondsLeft}s
      </span>
    </div>
  );
}
