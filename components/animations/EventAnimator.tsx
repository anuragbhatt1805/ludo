"use client";

import { useEffect, useState } from "react";
import { PlayerSymbol } from "@/components/PlayerSymbol";
import type { PlayerColour } from "@/lib/game/constants";
import type { GameEvent } from "@/lib/game/types";
import type { LobbyPlayerView } from "@/lib/server/repo";

interface ToastTemplate {
  text: string;
  styleClass: string;
  tone: "normal" | "danger" | "gold" | "info";
}

interface ActiveToast {
  id: number;
  text: string;
  colour: PlayerColour | null;
  styleClass: string;
  tone: ToastTemplate["tone"];
}

function seatPlayer(
  players: LobbyPlayerView[],
  seat: number,
): LobbyPlayerView | undefined {
  return players.find((p) => p.seat === seat);
}

function pickVariant(variants: readonly ToastTemplate[], seed: number): ToastTemplate {
  return variants[seed % variants.length]!;
}

export function buildToastForEvent(
  ev: GameEvent,
  players: LobbyPlayerView[],
  seed = 0,
): { text: string; colour: PlayerColour | null; styleClass: string; tone: ToastTemplate["tone"] } | null {
  const nameOf = (seat: number) =>
    seatPlayer(players, seat)?.displayName ?? `Player ${seat + 1}`;
  const colourOf = (seat: number): PlayerColour | null =>
    seatPlayer(players, seat)?.colour ?? null;

  switch (ev.type) {
    case "starting_roll": {
      const name = nameOf(ev.winnerSeat);
      return {
        text: `${name} won the opening roll and starts!`,
        colour: colourOf(ev.winnerSeat),
        styleClass: "animate-ludo-pop",
        tone: "gold",
      };
    }
    case "roll": {
      if (ev.die !== 6) return null;
      return {
        text: `${nameOf(ev.seat)} rolled a 6 — roll again!`,
        colour: colourOf(ev.seat),
        styleClass: "animate-ludo-pop",
        tone: "info",
      };
    }
    case "three_sixes": {
      const name = nameOf(ev.seat);
      return {
        text: ev.keptPending
          ? `${name} rolled three 6s — using kept numbers only`
          : `${name} rolled three 6s — turn forfeited!`,
        colour: colourOf(ev.seat),
        styleClass: "animate-ludo-shake",
        tone: "danger",
      };
    }
    case "leave_ghar": {
      const name = nameOf(ev.seat);
      const chosen = pickVariant(
        [
          { text: `${name} deployed a token out of Ghar!`, styleClass: "animate-ludo-pop", tone: "normal" },
          { text: `${name} entered the Start Square!`, styleClass: "animate-ludo-slide", tone: "normal" },
          { text: `Out of Ghar — ${name} joins the track!`, styleClass: "animate-ludo-glow", tone: "normal" },
        ],
        seed,
      );
      return { ...chosen, colour: colourOf(ev.seat) };
    }
    case "capture": {
      const attacker = nameOf(ev.seat);
      const victims = ev.victims.map((v) => nameOf(v.seat)).join(", ");
      const chosen = pickVariant(
        [
          { text: `${attacker} captured ${victims} back to Ghar!`, styleClass: "animate-ludo-shake", tone: "danger" },
          { text: `Direct hit! ${attacker} sent ${victims} home!`, styleClass: "animate-ludo-pop", tone: "danger" },
          { text: `${attacker} knocked ${victims} off the track!`, styleClass: "animate-ludo-glow", tone: "danger" },
        ],
        seed,
      );
      return { ...chosen, colour: colourOf(ev.seat) };
    }
    case "enter_column": {
      const name = nameOf(ev.seat);
      const chosen = pickVariant(
        [
          { text: `${name} reached their Safe Column!`, styleClass: "animate-ludo-slide", tone: "info" },
          { text: `Home stretch! ${name} entered Safe Column`, styleClass: "animate-ludo-glow", tone: "info" },
        ],
        seed,
      );
      return { ...chosen, colour: colourOf(ev.seat) };
    }
    case "goal": {
      const name = nameOf(ev.seat);
      const count = ev.tokenIds.length > 1 ? `${ev.tokenIds.length} tokens` : "a token";
      const chosen = pickVariant(
        [
          { text: `${name} landed ${count} in the Goal!`, styleClass: "animate-ludo-pop", tone: "gold" },
          { text: `Goal scored! ${name} got ${count} home!`, styleClass: "animate-ludo-glow", tone: "gold" },
          { text: `Safe in Goal for ${name}!`, styleClass: "animate-ludo-slide", tone: "gold" },
        ],
        seed,
      );
      return { ...chosen, colour: colourOf(ev.seat) };
    }
    case "bonus_roll": {
      const reasonText = ev.reason === "capture" ? "capture" : "goal";
      return {
        text: `Bonus roll for ${nameOf(ev.seat)} (${reasonText})!`,
        colour: colourOf(ev.seat),
        styleClass: "animate-ludo-glow",
        tone: "info",
      };
    }
    case "player_finished": {
      return {
        text: `${nameOf(ev.seat)} finished in #${ev.rank} place!`,
        colour: colourOf(ev.seat),
        styleClass: "animate-ludo-pop",
        tone: "gold",
      };
    }
    case "timeout": {
      return {
        text: `${nameOf(ev.seat)} timed out (${ev.missCount}/5 misses)`,
        colour: colourOf(ev.seat),
        styleClass: "animate-ludo-shake",
        tone: "danger",
      };
    }
    case "player_removed": {
      return {
        text:
          ev.reason === "leave"
            ? `${nameOf(ev.seat)} left the room`
            : `${nameOf(ev.seat)} was removed after 5 misses`,
        colour: colourOf(ev.seat),
        styleClass: "animate-ludo-shake",
        tone: "danger",
      };
    }
    case "turn_ended": {
      if (ev.reason !== "no_moves") return null;
      return {
        text: `No legal moves — ${nameOf(ev.seat)}'s turn passes`,
        colour: colourOf(ev.seat),
        styleClass: "animate-ludo-slide",
        tone: "normal",
      };
    }
    case "win": {
      const name = nameOf(ev.seat);
      const chosen = pickVariant(
        [
          { text: `${name} wins the match!`, styleClass: "animate-ludo-pop", tone: "gold" },
          { text: `Champion crowned: ${name}!`, styleClass: "animate-ludo-glow", tone: "gold" },
          { text: `Victory! ${name} takes 1st place!`, styleClass: "animate-ludo-slide", tone: "gold" },
        ],
        seed,
      );
      return { ...chosen, colour: colourOf(ev.seat) };
    }
    default:
      return null;
  }
}

interface EventAnimatorProps {
  events: GameEvent[];
  players: LobbyPlayerView[];
}

const TONE_CLASSES: Record<ToastTemplate["tone"], string> = {
  normal: "border-[var(--ink-primary)] bg-[var(--bg-panel)] text-[var(--ink-primary)]",
  info: "border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]",
  danger: "border-[var(--ink-danger)] bg-[var(--bg-panel)] text-[var(--ink-danger)]",
  gold: "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)]",
};

export function EventAnimator({ events, players }: EventAnimatorProps) {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);

  useEffect(() => {
    if (events.length === 0) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const created: ActiveToast[] = [];
    events.forEach((ev, idx) => {
      const built = buildToastForEvent(
        ev,
        players,
        Math.floor(Math.random() * 12) + idx,
      );
      if (!built) return;
      created.push({
        id: Date.now() + idx * 17 + Math.floor(Math.random() * 10),
        text: built.text,
        colour: built.colour,
        styleClass: reducedMotion ? "" : built.styleClass,
        tone: built.tone,
      });
    });

    if (created.length === 0) return;

    const addTimer = setTimeout(() => {
      setToasts((prev) => [...prev, ...created].slice(-3));
    }, 0);

    const removeTimer = setTimeout(() => {
      const ids = new Set(created.map((c) => c.id));
      setToasts((prev) => prev.filter((t) => !ids.has(t.id)));
    }, 1600);

    return () => {
      clearTimeout(addTimer);
      clearTimeout(removeTimer);
    };
  }, [events, players]);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 z-40 flex flex-col items-center gap-1.5 px-3 sm:top-4 sm:gap-2 sm:px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex max-w-[calc(100vw-1.5rem)] items-center gap-2 border px-4 py-1.5 text-center text-xs font-medium tracking-wide shadow-sm sm:text-sm ${TONE_CLASSES[t.tone]} ${t.styleClass}`}
        >
          {t.colour && <PlayerSymbol colour={t.colour} size={15} />}
          <span className="leading-snug">{t.text}</span>
        </div>
      ))}
    </div>
  );
}
