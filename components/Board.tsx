"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  GHAR_PROGRESS,
  cloneState,
  findUnambiguousAutoMove,
  getHouseIndex,
  legalMoves,
  resolveCaptures,
} from "@/lib/game";
import { COLOUR_META, PLAYER_COLOURS, type PlayerColour } from "@/lib/game/constants";
import {
  buildBoardGeometry,
  getCaptureBacktrackPath,
  getTokenCoordinates,
  getTokenPath,
  type Point,
} from "@/lib/game/svg-board";
import type { GameEvent, GameState, Move, TokenTuple } from "@/lib/game/types";
import type { LobbyPlayerView, RoomSnapshot } from "@/lib/server/repo";
import { Die } from "./Die";
import { HelpGuideDrawer } from "./HelpGuideDrawer";
import { PlayerSymbol } from "./PlayerSymbol";
import { Timer } from "./Timer";
import { Token } from "./Token";
import { BoardEffects } from "./animations/BoardEffects";

interface BoardProps {
  room: RoomSnapshot;
  state: GameState;
  latestEvents: GameEvent[];
  lastDie: number | null;
  deadlineAt: string | null;
  serverTime: string | null;
  busy: boolean;
  error: string | null;
  onRoll: () => Promise<void>;
  onMove: (move: Move) => Promise<void>;
  onLeave: () => Promise<void>;
}

interface AnimOverride {
  point: Point;
  capturing: boolean;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function Board({
  room,
  state,
  latestEvents,
  lastDie,
  deadlineAt,
  serverTime,
  busy,
  error,
  onRoll,
  onMove,
  onLeave,
}: BoardProps) {
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const [guideOpen, setGuideOpen] = useState(false);
  const [animOverrides, setAnimOverrides] = useState<
    Record<string, AnimOverride>
  >({});

  const geom = useMemo(
    () => buildBoardGeometry(state.houseCount),
    [state.houseCount],
  );

  const isViewer = room.you.role === "viewer";
  const isMyTurn = !isViewer && room.you.seat === state.turnSeat;
  const activePlayer = room.players.find((p) => p.seat === state.turnSeat);

  const timersRef = useRef<Map<string, ReturnType<typeof setInterval>>>(
    new Map(),
  );
  const timeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const boardScrollRef = useRef<HTMLDivElement | null>(null);
  const optimisticKeysRef = useRef<Set<string>>(new Set());
  const pendingServerKeysRef = useRef<Set<string>>(new Set());
  const autoMovedKeyRef = useRef<string | null>(null);
  const prevTokensRef = useRef<Record<string, TokenTuple>>(
    cloneState(state).tokens,
  );
  const lastEventsRef = useRef<GameEvent[]>(latestEvents);

  const clearTokenTimer = useCallback((key: string) => {
    const existing = timersRef.current.get(key);
    if (existing !== undefined) {
      clearInterval(existing);
      timersRef.current.delete(key);
    }
  }, []);

  const clearAllAnimations = useCallback(() => {
    for (const timer of timersRef.current.values()) {
      clearInterval(timer);
    }
    timersRef.current.clear();
    for (const t of timeoutsRef.current) {
      clearTimeout(t);
    }
    timeoutsRef.current.clear();
    setAnimOverrides({});
  }, []);

  useEffect(() => {
    const el = boardScrollRef.current;
    if (!el) return;
    const rafId = requestAnimationFrame(() => {
      el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
      el.scrollTop = Math.max(0, (el.scrollHeight - el.clientHeight) / 2);
    });
    return () => cancelAnimationFrame(rafId);
  }, [zoom]);

  useEffect(() => {
    const timers = timersRef.current;
    const timeouts = timeoutsRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearInterval(timer);
      }
      for (const t of timeouts) {
        clearTimeout(t);
      }
    };
  }, []);

  const animateAlongPath = useCallback(
    (
      key: string,
      path: Point[],
      stepMs: number,
      capturing: boolean,
      holdUntilServer = false,
      onComplete?: () => void,
    ) => {
      if (prefersReducedMotion() || path.length <= 1) {
        onComplete?.();
        return;
      }

      clearTokenTimer(key);
      let stepIdx = 0;

      setAnimOverrides((prev) => ({
        ...prev,
        [key]: { point: path[0]!, capturing },
      }));

      const timer = setInterval(() => {
        stepIdx += 1;
        if (stepIdx >= path.length) {
          clearTokenTimer(key);
          if (!holdUntilServer || !pendingServerKeysRef.current.has(key)) {
            setAnimOverrides((prev) => {
              if (!(key in prev)) return prev;
              const next = { ...prev };
              delete next[key];
              return next;
            });
          } else {
            setAnimOverrides((prev) => {
              const curr = prev[key];
              if (!curr) return prev;
              return { ...prev, [key]: { ...curr, capturing: false } };
            });
          }
          onComplete?.();
          return;
        }
        setAnimOverrides((prev) => ({
          ...prev,
          [key]: { point: path[stepIdx]!, capturing },
        }));
      }, stepMs);

      timersRef.current.set(key, timer);
    },
    [clearTokenTimer],
  );

  // Trigger step-by-step forward & capture backtrack animations from SSE / server events
  useEffect(() => {
    const prevTokens = prevTokensRef.current;
    const isNewBatch = latestEvents !== lastEventsRef.current;
    lastEventsRef.current = latestEvents;
    prevTokensRef.current = cloneState(state).tokens;

    if (!isNewBatch || latestEvents.length === 0) {
      return;
    }

    let forwardDelayMs = 0;

    for (const ev of latestEvents) {
      if (ev.type === "leave_ghar" || ev.type === "move") {
        const from = ev.type === "leave_ghar" ? GHAR_PROGRESS : ev.from;
        const to = ev.type === "leave_ghar" ? 0 : ev.to;
        const house = getHouseIndex(state, ev.seat);
        const stepMs = ev.type === "leave_ghar" ? 300 : 115;

        for (const tokenId of ev.tokenIds) {
          const path = getTokenPath(geom, house, tokenId, from, to);
          const moveDur = Math.max(240, (path.length - 1) * stepMs);
          forwardDelayMs = Math.max(forwardDelayMs, moveDur);
          const tokKey = `${ev.seat}:${tokenId}`;
          const optKey = `move:${ev.seat}:${tokenId}:${to}`;

          if (optimisticKeysRef.current.delete(optKey)) {
            pendingServerKeysRef.current.delete(tokKey);
            // Release held optimistic final override if forward animation already completed
            if (!timersRef.current.has(tokKey)) {
              const clearT = setTimeout(() => {
                timeoutsRef.current.delete(clearT);
                setAnimOverrides((prev) => {
                  if (!(tokKey in prev)) return prev;
                  const next = { ...prev };
                  delete next[tokKey];
                  return next;
                });
              }, 0);
              timeoutsRef.current.add(clearT);
            }
            continue;
          }

          const t = setTimeout(() => {
            timeoutsRef.current.delete(t);
            animateAlongPath(tokKey, path, stepMs, false);
          }, 0);
          timeoutsRef.current.add(t);
        }
      } else if (ev.type === "capture") {
        for (const victim of ev.victims) {
          const victimHouse = getHouseIndex(state, victim.seat);
          const prevTuple = prevTokens[String(victim.seat)];
          for (const tokenId of victim.tokenIds) {
            const tokKey = `${victim.seat}:${tokenId}`;
            const optKey = `cap:${victim.seat}:${tokenId}`;
            if (optimisticKeysRef.current.delete(optKey)) {
              pendingServerKeysRef.current.delete(tokKey);
              if (!timersRef.current.has(tokKey)) {
                const clearT = setTimeout(() => {
                  timeoutsRef.current.delete(clearT);
                  setAnimOverrides((prev) => {
                    if (!(tokKey in prev)) return prev;
                    const next = { ...prev };
                    delete next[tokKey];
                    return next;
                  });
                }, 0);
                timeoutsRef.current.add(clearT);
              }
              continue;
            }
            const fromProg = prevTuple?.[tokenId] ?? 0;
            const backtrack = getCaptureBacktrackPath(
              geom,
              victimHouse,
              tokenId,
              fromProg,
            );
            const backtrackStepMs = Math.max(
              55,
              Math.min(90, Math.floor(1600 / Math.max(1, backtrack.length - 1))),
            );
            const t = setTimeout(() => {
              timeoutsRef.current.delete(t);
              animateAlongPath(tokKey, backtrack, backtrackStepMs, true);
            }, forwardDelayMs);
            timeoutsRef.current.add(t);
          }
        }
      }
    }
  }, [animateAlongPath, geom, latestEvents, state]);

  const allLegalMoves = useMemo(
    () => (isMyTurn && state.phase === "moving" ? legalMoves(state) : []),
    [isMyTurn, state],
  );

  const usableNumbers = useMemo(
    () => [...new Set(allLegalMoves.map((m) => m.number))],
    [allLegalMoves],
  );
  const [preferredNumber, setPreferredNumber] = useState<number | null>(null);
  const selectedNumber =
    preferredNumber !== null && usableNumbers.includes(preferredNumber)
      ? preferredNumber
      : (usableNumbers[0] ?? null);

  const [pairChoice, setPairChoice] = useState<{
    singleMove: Move;
    pairMove: Move;
  } | null>(null);

  const houseDetails = useMemo(() => {
    const occupiedColours = new Set<PlayerColour>();
    const byHouse = new Map<
      number,
      { colour: PlayerColour; player: LobbyPlayerView | null }
    >();

    for (const p of room.players) {
      const h = getHouseIndex(state, p.seat);
      occupiedColours.add(p.colour);
      byHouse.set(h, { colour: p.colour, player: p });
    }

    const fallbackPool = PLAYER_COLOURS.filter((c) => !occupiedColours.has(c));
    let poolIdx = 0;
    for (let h = 0; h < state.houseCount; h += 1) {
      if (!byHouse.has(h)) {
        const colour = fallbackPool[poolIdx % fallbackPool.length] ?? PLAYER_COLOURS[h % PLAYER_COLOURS.length]!;
        poolIdx += 1;
        byHouse.set(h, { colour, player: null });
      }
    }
    return byHouse;
  }, [room.players, state]);

  const tokenPositions = useMemo(() => {
    const raw: {
      seat: number;
      tokenId: number;
      colour: PlayerColour;
      x: number;
      y: number;
      progress: number;
    }[] = [];

    for (const p of room.players) {
      if (p.state === "removed") continue;
      const tuple = state.tokens[String(p.seat)];
      if (!tuple) continue;
      const h = getHouseIndex(state, p.seat);
      for (let tokenId = 0; tokenId < tuple.length; tokenId += 1) {
        const progress = tuple[tokenId]!;
        const pt = getTokenCoordinates(geom, h, tokenId, progress);
        raw.push({
          seat: p.seat,
          tokenId,
          colour: p.colour,
          x: pt.x,
          y: pt.y,
          progress,
        });
      }
    }

    // Offset stacked tokens at the exact same board coordinate
    const groups = new Map<string, typeof raw>();
    for (const item of raw) {
      const key = `${Math.round(item.x)}:${Math.round(item.y)}`;
      const arr = groups.get(key) ?? [];
      arr.push(item);
      groups.set(key, arr);
    }

    for (const group of groups.values()) {
      if (group.length <= 1) continue;
      const offset = Math.round(geom.cellSize * 0.2);
      group.forEach((item, idx) => {
        const angle = (idx * 2 * Math.PI) / group.length;
        item.x += Math.cos(angle) * offset;
        item.y += Math.sin(angle) * offset;
      });
    }

    return raw;
  }, [geom, room.players, state]);

  function movesForToken(tokenId: number): Move[] {
    if (!isMyTurn || state.phase !== "moving" || selectedNumber === null) {
      return [];
    }
    return allLegalMoves.filter(
      (m) => m.number === selectedNumber && m.tokenIds.includes(tokenId),
    );
  }

  const triggerMove = useCallback(
    (chosen: Move) => {
      setPairChoice(null);

      const seat = state.turnSeat;
      const seatTuple = state.tokens[String(seat)];
      const house = getHouseIndex(state, seat);

      if (seatTuple && !prefersReducedMotion()) {
        const fromProgress = seatTuple[chosen.tokenIds[0]!]!;
        const toProgress =
          fromProgress === GHAR_PROGRESS
            ? 0
            : chosen.mode === "single"
              ? fromProgress + chosen.number
              : fromProgress + chosen.number / 2;

        const forwardStepMs = fromProgress === GHAR_PROGRESS ? 300 : 115;

        // Preview captures locally so victim backtrack starts smoothly while request is in-flight
        const simState = cloneState(state);
        const predictedVictims = resolveCaptures(
          simState,
          seat,
          chosen.mode,
          toProgress,
        );

        let forwardTotalMs = 260;
        for (const tokenId of chosen.tokenIds) {
          const path = getTokenPath(
            geom,
            house,
            tokenId,
            fromProgress,
            toProgress,
          );
          forwardTotalMs = Math.max(
            forwardTotalMs,
            (path.length - 1) * forwardStepMs,
          );
          const tokKey = `${seat}:${tokenId}`;
          optimisticKeysRef.current.add(`move:${seat}:${tokenId}:${toProgress}`);
          pendingServerKeysRef.current.add(tokKey);
          animateAlongPath(tokKey, path, forwardStepMs, false, true);
        }

        if (predictedVictims.length > 0) {
          const t = setTimeout(() => {
            timeoutsRef.current.delete(t);
            for (const victim of predictedVictims) {
              const victimHouse = getHouseIndex(state, victim.seat);
              const victimTuple = state.tokens[String(victim.seat)];
              for (const tokenId of victim.tokenIds) {
                const victimFrom = victimTuple?.[tokenId] ?? 0;
                const backtrack = getCaptureBacktrackPath(
                  geom,
                  victimHouse,
                  tokenId,
                  victimFrom,
                );
                const backtrackStepMs = Math.max(
                  55,
                  Math.min(
                    90,
                    Math.floor(1600 / Math.max(1, backtrack.length - 1)),
                  ),
                );
                const tokKey = `${victim.seat}:${tokenId}`;
                optimisticKeysRef.current.add(`cap:${victim.seat}:${tokenId}`);
                pendingServerKeysRef.current.add(tokKey);
                animateAlongPath(tokKey, backtrack, backtrackStepMs, true, true);
              }
            }
          }, forwardTotalMs);
          timeoutsRef.current.add(t);
        }
      }

      onMove(chosen).catch(() => {
        optimisticKeysRef.current.clear();
        pendingServerKeysRef.current.clear();
        clearAllAnimations();
      });
    },
    [animateAlongPath, clearAllAnimations, geom, onMove, state],
  );

  // Automatically execute the move when only one legal move choice exists
  const autoMove = useMemo(
    () => (isMyTurn && !busy ? findUnambiguousAutoMove(state) : null),
    [busy, isMyTurn, state],
  );
  const stateSignature = `${state.turnSeat}:${state.phase}:${state.pending.join(",")}:${JSON.stringify(state.tokens)}`;

  useEffect(() => {
    if (!autoMove) {
      return;
    }
    if (autoMovedKeyRef.current === stateSignature) {
      return;
    }
    autoMovedKeyRef.current = stateSignature;

    const timer = setTimeout(() => {
      timeoutsRef.current.delete(timer);
      triggerMove(autoMove);
    }, 260);
    timeoutsRef.current.add(timer);
  }, [autoMove, stateSignature, triggerMove]);

  function handleTokenClick(seat: number, tokenId: number) {
    if (!isMyTurn || seat !== room.you.seat || busy) return;
    const candidates = movesForToken(tokenId);
    if (candidates.length === 0) return;

    const single = candidates.find((m) => m.mode === "single");
    const pair = candidates.find((m) => m.mode === "pair");

    if (single && pair) {
      setPairChoice({ singleMove: single, pairMove: pair });
      return;
    }

    const chosen = pair ?? single ?? candidates[0]!;
    triggerMove(chosen);
  }

  const tokenRadius = Math.round(geom.cellSize * 0.38);
  const isRolling = busy && state.phase === "rolling" && isMyTurn;

  return (
    <div className="mx-auto flex w-full flex-col gap-4 lg:flex-row lg:items-center">
      {/* SVG Board with zoom & centered pan support */}
      <div className="min-w-0 flex-1 rounded-2xl border border-white/15 bg-black/25 p-3 shadow-2xl">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-white/75">
          <span>{state.houseCount}-House Board</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="flex items-center gap-1 rounded border border-amber-300/40 bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-100 transition hover:bg-amber-500/25"
            >
              <span aria-hidden="true">?</span>
              <span>Rules &amp; Guide</span>
            </button>
            <div className="flex items-center gap-1" role="group" aria-label="Board zoom">
              {([1, 1.5, 2] as const).map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  aria-pressed={zoom === z}
                  className={`rounded px-2 py-0.5 font-semibold ${
                    zoom === z
                      ? "bg-white text-[#0f172a]"
                      : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  {z}x
                </button>
              ))}
            </div>
          </div>
        </div>
        <div
          ref={boardScrollRef}
          className="max-h-[82vh] w-full overflow-auto rounded-xl"
        >
          <svg
            viewBox={`0 0 ${geom.viewBoxSize} ${geom.viewBoxSize}`}
            style={
              zoom === 1
                ? {
                    width: "min(100%, 78vh)",
                    maxWidth: "860px",
                    aspectRatio: "1 / 1",
                  }
                : {
                    width: `${zoom * 100}%`,
                    minWidth: `${zoom * 640}px`,
                    maxWidth: "none",
                    aspectRatio: "1 / 1",
                  }
            }
            className={`${zoom === 1 ? "mx-auto" : ""} block h-auto select-none`}
            role="img"
            aria-label={`${state.houseCount}-house Ludo board`}
          >
            {/* Interlocking board outer backing */}
            <polygon
              points={geom.boardOutline.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="#0f172a"
              stroke="#020617"
              strokeWidth={6}
              strokeLinejoin="round"
            />

            {/* Ghar corner/wedge bases */}
            {geom.ghars.map((ghar) => {
              const info = houseDetails.get(ghar.houseIndex);
              const meta = info ? COLOUR_META[info.colour] : COLOUR_META.red;
              const hex = meta.hex;
              const occupied = Boolean(info?.player);
              const isActiveTurn =
                occupied &&
                info?.player?.seat === state.turnSeat &&
                state.phase !== "finished";
              const outerPts = ghar.outerPolygon
                .map((p) => `${p.x},${p.y}`)
                .join(" ");
              const innerPts = ghar.innerPolygon
                .map((p) => `${p.x},${p.y}`)
                .join(" ");

              return (
                <g key={`ghar-${ghar.houseIndex}`}>
                  <polygon
                    points={outerPts}
                    fill={hex}
                    stroke="#1e293b"
                    strokeWidth={2}
                    strokeLinejoin="round"
                  />
                  <polygon
                    points={innerPts}
                    fill="#ffffff"
                    stroke="#1e293b"
                    strokeWidth={1.6}
                    strokeLinejoin="round"
                  />
                  {ghar.slots.map((slot, idx) => (
                    <circle
                      key={idx}
                      cx={slot.x}
                      cy={slot.y}
                      r={tokenRadius + 3}
                      fill={hex}
                      fillOpacity={0.28}
                      stroke={hex}
                      strokeWidth={2}
                    />
                  ))}

                  {/* Player nameplate along outer Ghar edge */}
                  {info?.player && (
                    <g
                      transform={`translate(${ghar.nameplatePos.x}, ${ghar.nameplatePos.y}) rotate(${ghar.nameplateAngleDeg})`}
                    >
                      <rect
                        x={-ghar.nameplateWidth / 2}
                        y={-13}
                        width={ghar.nameplateWidth}
                        height={26}
                        rx={8}
                        fill={hex}
                        stroke={isActiveTurn ? "#fbbf24" : "#1e293b"}
                        strokeWidth={isActiveTurn ? 3 : 1.5}
                      />
                      <text
                        x={0}
                        y={5}
                        textAnchor="middle"
                        fill={meta.contrastHex}
                        fontSize="13"
                        fontWeight="700"
                      >
                        {info.player.displayName.slice(0, 14)}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Center Goal wedges meeting at center */}
            {geom.goalWedges.map((wedge) => {
              const info = houseDetails.get(wedge.houseIndex);
              const hex = info ? COLOUR_META[info.colour].hex : "#475569";
              return (
                <polygon
                  key={`goal-${wedge.houseIndex}`}
                  points={wedge.polygon.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill={hex}
                  stroke="#1e293b"
                  strokeWidth={1.8}
                  strokeLinejoin="round"
                />
              );
            })}

            {/* Center Goal emblem */}
            <circle
              cx={geom.center.x}
              cy={geom.center.y}
              r={state.houseCount <= 4 ? 22 : 24}
              fill="#0f172a"
              stroke="#ffffff"
              strokeWidth={2}
            />
            <text
              x={geom.center.x}
              y={geom.center.y + 4}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="10"
              fontWeight="800"
              letterSpacing="0.5"
            >
              GOAL
            </text>

            {/* Shared track cells */}
            {geom.trackCells.map((cell) => {
              const startInfo =
                cell.startHouse !== null
                  ? houseDetails.get(cell.startHouse)
                  : undefined;
              const startMeta = startInfo
                ? COLOUR_META[startInfo.colour]
                : undefined;
              const arrowInfo =
                cell.arrowHouse !== null
                  ? houseDetails.get(cell.arrowHouse)
                  : undefined;
              const fillHex = startMeta ? startMeta.hex : "#faf8f5";

              return (
                <g
                  key={`track-${cell.square}`}
                  transform={`translate(${cell.x}, ${cell.y}) rotate(${cell.angleDeg})`}
                >
                  <rect
                    x={-cell.size / 2}
                    y={-cell.size / 2}
                    width={cell.size}
                    height={cell.size}
                    fill={fillHex}
                    stroke="#334155"
                    strokeWidth={1.3}
                  />
                  {cell.startHouse !== null && startMeta && (
                    <text
                      x="0"
                      y={cell.size * 0.16}
                      textAnchor="middle"
                      fill={startMeta.contrastHex}
                      fontSize={cell.size * 0.48}
                      fontWeight="bold"
                    >
                      ↓
                    </text>
                  )}
                  {cell.startHouse === null && cell.isSafe && (
                    <text
                      x="0"
                      y={cell.size * 0.18}
                      textAnchor="middle"
                      fill="#475569"
                      fontSize={cell.size * 0.52}
                    >
                      ☆
                    </text>
                  )}
                  {arrowInfo && (
                    <text
                      x="0"
                      y={cell.size * 0.18}
                      textAnchor="middle"
                      fill={COLOUR_META[arrowInfo.colour].hex}
                      fontSize={cell.size * 0.52}
                      fontWeight="bold"
                    >
                      ↓
                    </text>
                  )}
                </g>
              );
            })}

            {/* Goal / Safe Columns */}
            {geom.columnCells.map((cell) => {
              const info = houseDetails.get(cell.houseIndex);
              const hex = info ? COLOUR_META[info.colour].hex : "#64748b";
              return (
                <g
                  key={`col-${cell.houseIndex}-${cell.step}`}
                  transform={`translate(${cell.x}, ${cell.y}) rotate(${cell.angleDeg})`}
                >
                  <rect
                    x={-cell.size / 2}
                    y={-cell.size / 2}
                    width={cell.size}
                    height={cell.size}
                    fill={hex}
                    stroke="#334155"
                    strokeWidth={1.3}
                  />
                </g>
              );
            })}

            {/* Tokens */}
            {tokenPositions.map((t) => {
              const animKey = `${t.seat}:${t.tokenId}`;
              const override = animOverrides[animKey];
              const renderX = override ? override.point.x : t.x;
              const renderY = override ? override.point.y : t.y;
              const canClick =
                isMyTurn &&
                !busy &&
                state.phase === "moving" &&
                t.seat === room.you.seat &&
                movesForToken(t.tokenId).length > 0;
              return (
                <Token
                  key={`tok-${t.seat}-${t.tokenId}`}
                  x={renderX}
                  y={renderY}
                  colour={t.colour}
                  radius={tokenRadius}
                  highlighted={canClick}
                  animated={Boolean(override)}
                  capturing={Boolean(override?.capturing)}
                  label={`Seat ${t.seat} token ${t.tokenId + 1}`}
                  onClick={canClick ? () => handleTokenClick(t.seat, t.tokenId) : undefined}
                />
              );
            })}

            {/* Non-blocking board event effects (hammer, cry, laugh, goal, win) */}
            <BoardEffects geom={geom} state={state} events={latestEvents} />
          </svg>
        </div>
      </div>

      {/* Side HUD */}
      <aside className="w-full space-y-4 lg:w-80">
        <div className="rounded-2xl border border-white/15 bg-black/25 p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/60">
                Room {room.inviteCode}
              </p>
              <p className="text-sm font-semibold">
                {isViewer
                  ? "Viewer Mode"
                  : isMyTurn
                    ? "Your Turn"
                    : `${activePlayer?.displayName ?? "Opponent"}'s Turn`}
              </p>
            </div>
            <button
              type="button"
              onClick={onLeave}
              className="rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 text-xs font-semibold text-red-100 hover:bg-red-900/70"
            >
              Leave
            </button>
          </div>

          <div className="mt-3">
            <Timer
              key={deadlineAt ?? "no-deadline"}
              deadlineAt={deadlineAt}
              serverTime={serverTime}
              activeLabel={activePlayer?.displayName ?? "current player"}
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/15 bg-black/25 p-4 shadow-xl">
          <Die
            value={lastDie}
            canRoll={isMyTurn && state.phase === "rolling"}
            busy={busy}
            rolling={isRolling}
            onRoll={() => {
              setPairChoice(null);
              void onRoll();
            }}
          />

          <p className="text-xs text-white/75">
            {isRolling
              ? "Rolling die…"
              : state.phase === "rolling"
                ? isMyTurn
                  ? "Click the die to roll."
                  : "Waiting for roll…"
                : state.phase === "moving"
                  ? isMyTurn
                    ? "Select a number & highlighted token."
                    : "Waiting for move…"
                  : "Game finished."}
          </p>

          {(state.sequence.length > 0 || state.pending.length > 0) && (
            <div className="w-full space-y-1.5 border-t border-white/10 pt-3">
              {state.sequence.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-white/60">Rolled:</span>
                  {state.sequence.map((n, i) => (
                    <span
                      key={i}
                      className="rounded bg-white/15 px-2 py-0.5 font-bold"
                    >
                      {n}
                    </span>
                  ))}
                </div>
              )}

              {state.pending.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-white/60">Unused:</span>
                  {state.pending.map((n, i) => {
                    const usable = usableNumbers.includes(n);
                    const active = n === selectedNumber;
                    return (
                      <button
                        key={`${n}-${i}`}
                        type="button"
                        disabled={!usable}
                        onClick={() => {
                          setPreferredNumber(n);
                          setPairChoice(null);
                        }}
                        className={`rounded px-2.5 py-1 font-bold transition ${
                          !usable
                            ? "cursor-not-allowed bg-white/5 text-white/35 line-through"
                            : active
                              ? "bg-white text-[#0f172a]"
                              : "bg-white/15 text-white hover:bg-white/25"
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {pairChoice && (
            <div className="w-full space-y-2 rounded-xl border border-amber-300/40 bg-amber-950/40 p-3">
              <p className="text-xs font-semibold text-amber-100">
                Move stacked tokens with {pairChoice.pairMove.number}:
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => triggerMove(pairChoice.pairMove)}
                  className="flex-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0f172a]"
                >
                  Pair (+{pairChoice.pairMove.number / 2})
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => triggerMove(pairChoice.singleMove)}
                  className="flex-1 rounded-lg bg-[#4f46e5] px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  Single (+{pairChoice.singleMove.number})
                </button>
              </div>
            </div>
          )}

          {allLegalMoves.length > 0 && (
            <div className="w-full space-y-1.5 border-t border-white/10 pt-2">
              <p className="text-xs text-white/60">Keyboard move options:</p>
              <div className="flex flex-wrap gap-1.5">
                {allLegalMoves.slice(0, 8).map((m, idx) => (
                  <button
                    key={`${m.mode}-${m.number}-${m.tokenIds.join("-")}-${idx}`}
                    type="button"
                    disabled={busy}
                    onClick={() => triggerMove(m)}
                    className="rounded border border-white/20 bg-white/10 px-2 py-1 text-xs font-medium hover:bg-white/25"
                  >
                    {m.mode === "pair"
                      ? `Pair T${m.tokenIds.map((id) => id + 1).join("+")} (${m.number})`
                      : `T${m.tokenIds[0]! + 1} (${m.number})`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="w-full rounded-lg bg-red-950/80 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}
        </div>

        {/* Player list */}
        <div className="rounded-2xl border border-white/15 bg-black/25 p-4 shadow-xl">
          <h2 className="text-sm font-semibold text-white/80">Players</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {room.players.map((p) => (
              <li
                key={p.userId}
                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 ${
                  p.seat === state.turnSeat && state.phase !== "finished"
                    ? "bg-white/15 ring-1 ring-white/40"
                    : "bg-black/20"
                }`}
              >
                <div className="flex items-center gap-2">
                  <PlayerSymbol colour={p.colour} size={18} />
                  <span>{p.displayName}</span>
                </div>
                <span className="text-xs text-white/60">
                  {p.state === "removed" ? "Left" : p.rank ? `#${p.rank}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <HelpGuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
