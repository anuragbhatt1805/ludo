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
    <div className="space-y-1.5" aria-label={`Turn timer for ${activeLabel}`}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-white/70">Time left</span>
        <span
          className={`font-mono text-sm font-bold ${
            urgent
              ? "text-red-300"
              : warning
                ? "text-amber-300"
                : "text-white"
          }`}
        >
          {secondsLeft}s
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
        <div
          className={`h-full transition-all duration-200 ${
            urgent
              ? "bg-red-400"
              : warning
                ? "bg-amber-400"
                : "bg-emerald-400"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
