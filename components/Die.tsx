"use client";

import { useEffect, useState } from "react";

interface DieProps {
  value: number | null;
  canRoll: boolean;
  busy: boolean;
  rolling?: boolean;
  onRoll: () => void;
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 28],
    [72, 28],
    [28, 50],
    [72, 50],
    [28, 72],
    [72, 72],
  ],
};

export function MiniDieFace({
  value,
  active = false,
  muted = false,
  size = 28,
}: {
  value: number;
  active?: boolean;
  muted?: boolean;
  size?: number;
}) {
  const pips = PIP_POSITIONS[value] ?? [];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="22"
        fill={muted ? "#334155" : active ? "#fef08a" : "#ffffff"}
        stroke={active ? "#f59e0b" : muted ? "#475569" : "#cbd5e1"}
        strokeWidth="6"
      />
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={10}
          fill={muted ? "#94a3b8" : value === 6 ? "#dc2626" : "#0f172a"}
        />
      ))}
    </svg>
  );
}

export function Die({
  value,
  canRoll,
  busy,
  rolling = false,
  onRoll,
}: DieProps) {
  const [cycleFace, setCycleFace] = useState<number>(value ?? 1);

  useEffect(() => {
    if (!rolling) {
      return;
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      return;
    }

    const timer = setInterval(() => {
      setCycleFace((prev) => (prev % 6) + 1);
    }, 80);

    return () => clearInterval(timer);
  }, [rolling]);

  const shownValue = rolling ? cycleFace : value;
  const pips = shownValue ? (PIP_POSITIONS[shownValue] ?? []) : [];
  const isSix = shownValue === 6;

  return (
    <button
      type="button"
      disabled={!canRoll || busy}
      onClick={onRoll}
      aria-label={
        rolling
          ? "Rolling die"
          : canRoll
            ? "Roll die"
            : `Die showing ${value ?? "none"}`
      }
      className={`group relative flex h-16 w-16 shrink-0 touch-manipulation items-center justify-center rounded-2xl border border-white/80 bg-gradient-to-br from-white via-slate-50 to-slate-200 transition sm:h-[72px] sm:w-[72px] ${
        rolling
          ? "animate-die-roll shadow-[0_0_24px_rgba(251,191,36,0.7)] ring-4 ring-amber-300"
          : canRoll && !busy
            ? "shadow-[0_5px_0_0_#94a3b8,0_10px_25px_rgba(251,191,36,0.45)] ring-4 ring-amber-300/90 hover:-translate-y-0.5 hover:ring-amber-200 active:translate-y-[3px] active:shadow-[0_2px_0_0_#94a3b8]"
            : "opacity-90 shadow-[0_4px_0_0_#64748b,0_8px_16px_rgba(2,6,23,0.45)]"
      }`}
    >
      {/* Subtle bevel highlight */}
      <span
        className="pointer-events-none absolute inset-x-2 top-1 h-1.5 rounded-full bg-white/80"
        aria-hidden="true"
      />
      <svg
        key={rolling ? "rolling" : `settled-${value ?? "none"}`}
        viewBox="0 0 100 100"
        className={`h-12 w-12 sm:h-14 sm:w-14 ${!rolling && value ? "animate-die-land" : ""}`}
      >
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={9}
            fill={isSix ? "#dc2626" : "#0f172a"}
          />
        ))}
        {!shownValue && (
          <text
            x="50"
            y="57"
            textAnchor="middle"
            fill={canRoll ? "#4338ca" : "#64748b"}
            fontSize={canRoll ? "22" : "24"}
            fontWeight="900"
            letterSpacing="0.8"
          >
            {canRoll ? "ROLL" : "—"}
          </text>
        )}
      </svg>
    </button>
  );
}
