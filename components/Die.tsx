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
      setCycleFace((prev) => ((prev % 6) + 1));
    }, 80);

    return () => clearInterval(timer);
  }, [rolling]);

  const shownValue = rolling ? cycleFace : value;
  const pips = shownValue ? (PIP_POSITIONS[shownValue] ?? []) : [];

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
      className={`group relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-lg transition ${
        rolling
          ? "animate-die-roll ring-4 ring-amber-300"
          : canRoll && !busy
            ? "ring-4 ring-amber-300/80 hover:scale-105 active:scale-95"
            : "opacity-90"
      }`}
    >
      <svg
        key={rolling ? "rolling" : `settled-${value ?? "none"}`}
        viewBox="0 0 100 100"
        className={`h-12 w-12 ${!rolling && value ? "animate-die-land" : ""}`}
      >
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={8.5} fill="#5a0f1b" />
        ))}
        {!shownValue && (
          <text
            x="50"
            y="58"
            textAnchor="middle"
            fill="#5a0f1b"
            fontSize="26"
            fontWeight="bold"
          >
            ?
          </text>
        )}
      </svg>
    </button>
  );
}
