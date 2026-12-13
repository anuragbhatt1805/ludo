"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getHouseIndex, goalProgress } from "@/lib/game";
import {
  getTokenCoordinates,
  type BoardGeometry,
  type Point,
} from "@/lib/game/svg-board";
import type { GameEvent, GameState } from "@/lib/game/types";

export type BoardEffectKind =
  | "capture_hammer"
  | "capture_cry"
  | "capture_laugh"
  | "leave_ghar"
  | "enter_column"
  | "goal"
  | "win";

export interface BoardEffectItem {
  id: string;
  kind: BoardEffectKind;
  emoji: string;
  secondaryEmoji?: string;
  from: Point;
  to: Point;
  secondaryPoint?: Point;
}

function pick<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.floor(rng() * items.length) % items.length;
  return items[idx]!;
}

export function buildBoardEffectsForEvents(
  geom: BoardGeometry,
  state: GameState,
  events: GameEvent[],
  rng: () => number = Math.random,
  idPrefix = "fx",
): BoardEffectItem[] {
  const items: BoardEffectItem[] = [];

  events.forEach((ev, idx) => {
    const id = `${idPrefix}-${idx}-${Math.floor(rng() * 10000)}`;

    if (ev.type === "capture" && ev.victims.length > 0) {
      const attackerHouse = getHouseIndex(state, ev.seat);
      const attackerGhar = geom.ghars[attackerHouse]?.center ?? geom.center;
      const firstVictim = ev.victims[0]!;
      const victimHouse = getHouseIndex(state, firstVictim.seat);
      const victimGhar = geom.ghars[victimHouse]?.center ?? geom.center;

      const variant = pick(["hammer", "cry", "laugh"] as const, rng);
      if (variant === "hammer") {
        items.push({
          id,
          kind: "capture_hammer",
          emoji: "🔨",
          from: attackerGhar,
          to: victimGhar,
        });
      } else if (variant === "cry") {
        items.push({
          id,
          kind: "capture_cry",
          emoji: "😭",
          from: victimGhar,
          to: victimGhar,
        });
      } else {
        items.push({
          id,
          kind: "capture_laugh",
          emoji: "😂",
          secondaryEmoji: "😵‍💫",
          from: attackerGhar,
          to: attackerGhar,
          secondaryPoint: victimGhar,
        });
      }
      return;
    }

    if (ev.type === "leave_ghar") {
      const house = getHouseIndex(state, ev.seat);
      const startPt = getTokenCoordinates(geom, house, ev.tokenIds[0] ?? 0, 0);
      const emoji = pick(["🚀", "😎", "💨"] as const, rng);
      items.push({
        id,
        kind: "leave_ghar",
        emoji,
        from: startPt,
        to: startPt,
      });
      return;
    }

    if (ev.type === "enter_column") {
      const house = getHouseIndex(state, ev.seat);
      const colPt = getTokenCoordinates(
        geom,
        house,
        ev.tokenIds[0] ?? 0,
        ev.progress,
      );
      const emoji = pick(["🛡️", "😌", "✨"] as const, rng);
      items.push({
        id,
        kind: "enter_column",
        emoji,
        from: colPt,
        to: colPt,
      });
      return;
    }

    if (ev.type === "goal") {
      const house = getHouseIndex(state, ev.seat);
      const goalPt = getTokenCoordinates(
        geom,
        house,
        ev.tokenIds[0] ?? 0,
        goalProgress(geom.houseCount),
      );
      const emoji = pick(["🥳", "🎯", "🤩"] as const, rng);
      items.push({
        id,
        kind: "goal",
        emoji,
        from: goalPt,
        to: goalPt,
      });
      return;
    }

    if (ev.type === "win") {
      const house = getHouseIndex(state, ev.seat);
      const winnerGhar = geom.ghars[house]?.center ?? geom.center;
      const emoji = pick(["👑", "🏆", "🎉"] as const, rng);
      items.push({
        id,
        kind: "win",
        emoji,
        secondaryEmoji: "🎉",
        from: geom.center,
        to: geom.center,
        secondaryPoint: winnerGhar,
      });
    }
  });

  return items;
}

interface BoardEffectsProps {
  geom: BoardGeometry;
  state: GameState;
  events: GameEvent[];
}

export function BoardEffects({ geom, state, events }: BoardEffectsProps) {
  const [effects, setEffects] = useState<BoardEffectItem[]>([]);
  const lastEventsRef = useRef<GameEvent[]>(events);

  useEffect(() => {
    if (events === lastEventsRef.current || events.length === 0) {
      return;
    }
    lastEventsRef.current = events;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      return;
    }

    const created = buildBoardEffectsForEvents(
      geom,
      state,
      events,
      Math.random,
      String(Date.now()),
    );
    if (created.length === 0) {
      return;
    }

    const addTimer = setTimeout(() => {
      setEffects((prev) => [...prev.slice(-4), ...created]);
    }, 0);

    const removeTimer = setTimeout(() => {
      const ids = new Set(created.map((c) => c.id));
      setEffects((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 1050);

    return () => {
      clearTimeout(addTimer);
      clearTimeout(removeTimer);
    };
  }, [events, geom, state]);

  if (effects.length === 0) {
    return null;
  }

  return (
    <g style={{ pointerEvents: "none" }} aria-hidden="true">
      {effects.map((fx) => {
        if (fx.kind === "capture_hammer") {
          const hammerVars = {
            "--fx-from-x": `${fx.from.x}px`,
            "--fx-from-y": `${fx.from.y}px`,
            "--fx-to-x": `${fx.to.x}px`,
            "--fx-to-y": `${fx.to.y}px`,
          } as CSSProperties;

          return (
            <g key={fx.id}>
              <g transform={`translate(${fx.to.x}, ${fx.to.y})`}>
                <circle
                  r={22}
                  fill="none"
                  stroke="#fca5a5"
                  strokeWidth={4}
                  className="animate-board-shockwave"
                />
              </g>
              <g style={hammerVars} className="animate-board-hammer">
                <text
                  x={0}
                  y={14}
                  textAnchor="middle"
                  fontSize="44"
                >
                  {fx.emoji}
                </text>
              </g>
            </g>
          );
        }

        return (
          <g key={fx.id}>
            <g transform={`translate(${fx.to.x}, ${fx.to.y})`}>
              <g className="animate-board-float">
                <circle
                  r={26}
                  fill="#000000"
                  fillOpacity={0.45}
                  stroke="#ffffff"
                  strokeOpacity={0.55}
                  strokeWidth={1.5}
                />
                <text x={0} y={11} textAnchor="middle" fontSize="34">
                  {fx.emoji}
                </text>
              </g>
            </g>

            {fx.secondaryEmoji && fx.secondaryPoint && (
              <g
                transform={`translate(${fx.secondaryPoint.x}, ${fx.secondaryPoint.y})`}
              >
                <g className="animate-board-float">
                  <circle
                    r={22}
                    fill="#000000"
                    fillOpacity={0.45}
                    stroke="#ffffff"
                    strokeOpacity={0.45}
                    strokeWidth={1.5}
                  />
                  <text x={0} y={9} textAnchor="middle" fontSize="28">
                    {fx.secondaryEmoji}
                  </text>
                </g>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
