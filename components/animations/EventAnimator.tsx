"use client";

import { useEffect, useState } from "react";
import type { GameEvent } from "@/lib/game/types";

export type AnimatedEventKind =
  | "leave_ghar"
  | "capture"
  | "enter_column"
  | "goal"
  | "win";

const ANIMATION_VARIANTS: Record<
  AnimatedEventKind,
  readonly { label: string; styleClass: string }[]
> = {
  leave_ghar: [
    { label: "Token deployed!", styleClass: "animate-ludo-pop" },
    { label: "Out of Ghar!", styleClass: "animate-ludo-slide" },
    { label: "Onto the Start Square!", styleClass: "animate-ludo-glow" },
  ],
  capture: [
    { label: "Captured!", styleClass: "animate-ludo-shake" },
    { label: "Sent back to Ghar!", styleClass: "animate-ludo-pop" },
    { label: "Direct hit!", styleClass: "animate-ludo-glow" },
  ],
  enter_column: [
    { label: "Home stretch!", styleClass: "animate-ludo-slide" },
    { label: "Safe Column reached!", styleClass: "animate-ludo-glow" },
  ],
  goal: [
    { label: "Goal reached!", styleClass: "animate-ludo-pop" },
    { label: "Safe in Goal!", styleClass: "animate-ludo-glow" },
    { label: "Home sweet Goal!", styleClass: "animate-ludo-slide" },
  ],
  win: [
    { label: "Victory!", styleClass: "animate-ludo-pop" },
    { label: "Champion crowned!", styleClass: "animate-ludo-glow" },
    { label: "Match complete!", styleClass: "animate-ludo-slide" },
  ],
};

interface ActiveToast {
  id: number;
  kind: AnimatedEventKind;
  label: string;
  styleClass: string;
}

interface EventAnimatorProps {
  events: GameEvent[];
}

export function EventAnimator({ events }: EventAnimatorProps) {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);

  useEffect(() => {
    const animatedTypes = new Set<AnimatedEventKind>([
      "leave_ghar",
      "capture",
      "enter_column",
      "goal",
      "win",
    ]);

    const matching = events.filter((e): e is GameEvent & { type: AnimatedEventKind } =>
      animatedTypes.has(e.type as AnimatedEventKind),
    );
    if (matching.length === 0) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const created: ActiveToast[] = matching.map((ev, idx) => {
      const variants = ANIMATION_VARIANTS[ev.type];
      const chosen = variants[Math.floor(Math.random() * variants.length)]!;
      return {
        id: Date.now() + idx,
        kind: ev.type,
        label: chosen.label,
        styleClass: reducedMotion ? "" : chosen.styleClass,
      };
    });

    const addTimer = setTimeout(() => {
      setToasts((prev) => [...prev.slice(-2), ...created]);
    }, 0);

    const removeTimer = setTimeout(() => {
      const ids = new Set(created.map((c) => c.id));
      setToasts((prev) => prev.filter((t) => !ids.has(t.id)));
    }, 1000);

    return () => {
      clearTimeout(addTimer);
      clearTimeout(removeTimer);
    };
  }, [events]);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-4 z-40 flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-full border border-white/30 bg-[#a4161a]/95 px-4 py-1.5 text-sm font-bold text-white shadow-lg ${t.styleClass}`}
        >
          {t.label}
        </div>
      ))}
    </div>
  );
}
