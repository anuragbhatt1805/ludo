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
        rx="8"
        fill={muted ? "var(--die-muted-bg)" : active ? "var(--ink-primary)" : "var(--bg-panel)"}
        stroke={muted ? "var(--border-board)" : "var(--ink-primary)"}
        strokeWidth="6"
      />
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={10}
          fill={
            muted
              ? "var(--ink-faint)"
              : active
                ? value === 6
                  ? "#FACC15"
                  : "var(--bg-surface)"
                : value === 6
                  ? "var(--ink-danger)"
                  : "var(--ink-primary)"
          }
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
      className={`group relative flex h-16 w-16 shrink-0 touch-manipulation items-center justify-center border-2 bg-[var(--bg-panel)] transition sm:h-[72px] sm:w-[72px] ${
        rolling
          ? "animate-die-roll border-[var(--ink-primary)] ring-2 ring-[var(--ink-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]"
          : canRoll && !busy
            ? "border-[var(--ink-primary)] ring-2 ring-[var(--ink-primary)] ring-offset-2 ring-offset-[var(--bg-surface)] hover:bg-[var(--die-surface)] active:translate-y-[1px]"
            : "border-[var(--border-strong)] bg-[var(--die-surface)]"
      }`}
    >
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
            fill={isSix ? "var(--ink-danger)" : "var(--ink-primary)"}
          />
        ))}
        {!shownValue && (
          <text
            x="50"
            y="56"
            textAnchor="middle"
            fill={canRoll ? "var(--ink-primary)" : "var(--ink-faint)"}
            fontSize={canRoll ? "20" : "22"}
            fontWeight="700"
            letterSpacing="2"
          >
            {canRoll ? "ROLL" : "—"}
          </text>
        )}
      </svg>
    </button>
  );
}
