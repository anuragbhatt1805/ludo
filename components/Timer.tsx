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
      className="flex items-center gap-2.5"
      aria-label={`Turn timer for ${activeLabel}: ${secondsLeft} seconds`}
    >
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/40 ring-1 ring-white/10">
        <div
          className={`h-full rounded-full transition-all duration-200 ${
            urgent
              ? "animate-pulse bg-gradient-to-r from-red-500 to-rose-400"
              : warning
                ? "bg-gradient-to-r from-amber-500 to-yellow-300"
                : "bg-gradient-to-r from-emerald-500 to-teal-300"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={`min-w-[2.25rem] text-right font-mono text-xs font-extrabold ${
          urgent
            ? "text-red-300"
            : warning
              ? "text-amber-300"
              : "text-emerald-200"
        }`}
      >
        {secondsLeft}s
      </span>
    </div>
  );
}
