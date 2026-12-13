"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  GHAR_PROGRESS,
  cloneState,
  computeMovePreview,
  findUnambiguousAutoMove,
  getHouseIndex,
  isGoal,
  isInGoalColumn,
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
import { AdSlot } from "./AdSlot";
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

export type TokenStage = "home" | "active" | "safe_col" | "goal";

export interface PlayerTokenSummary {
  home: number;
  active: number;
  safeCol: number;
  goal: number;
  stages: TokenStage[];
}

export function summarizePlayerTokens(
  tuple: TokenTuple | undefined,
  houseCount: number,
): PlayerTokenSummary {
  const list = tuple ?? [GHAR_PROGRESS, GHAR_PROGRESS, GHAR_PROGRESS, GHAR_PROGRESS];
  let home = 0;
  let active = 0;
  let safeCol = 0;
  let goal = 0;
  const stages: TokenStage[] = list.map((progress) => {
    if (progress === GHAR_PROGRESS) {
      home += 1;
      return "home";
    }
    if (isGoal(progress, houseCount)) {
      goal += 1;
      return "goal";
    }
    if (isInGoalColumn(progress, houseCount)) {
      safeCol += 1;
      return "safe_col";
    }
    active += 1;
    return "active";
  });
  return { home, active, safeCol, goal, stages };
}

function isInteractiveElementFocused(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    tag === "BUTTON" ||
    tag === "A"
  );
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
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [hoveredTokenId, setHoveredTokenId] = useState<number | null>(null);
  const [hoveredExplicitMove, setHoveredExplicitMove] = useState<Move | null>(null);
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
      setHoveredTokenId(null);
      setHoveredExplicitMove(null);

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
  const canRollDie = isMyTurn && state.phase === "rolling" && !busy;

  const movePreviews = useMemo(() => {
    if (!isMyTurn || busy || state.phase !== "moving") {
      return [];
    }

    let candidates: Move[] = [];
    if (hoveredExplicitMove) {
      candidates = [hoveredExplicitMove];
    } else if (pairChoice) {
      candidates = [pairChoice.pairMove, pairChoice.singleMove];
    } else if (hoveredTokenId !== null && selectedNumber !== null) {
      const seen = new Set<string>();
      for (const m of allLegalMoves) {
        if (m.number !== selectedNumber || !m.tokenIds.includes(hoveredTokenId)) {
          continue;
        }
        const key = `${m.mode}:${m.number}:${m.mode === "pair" ? "pair" : m.tokenIds[0]}`;
        if (!seen.has(key)) {
          seen.add(key);
          candidates.push(m);
        }
      }
    }

    return candidates.map((m) => computeMovePreview(state, geom, m));
  }, [
    allLegalMoves,
    busy,
    geom,
    hoveredExplicitMove,
    hoveredTokenId,
    isMyTurn,
    pairChoice,
    selectedNumber,
    state,
  ]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && confirmLeaveOpen) {
        e.preventDefault();
        setConfirmLeaveOpen(false);
        return;
      }

      if (
        (e.code === "Space" || e.key === " ") &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.defaultPrevented &&
        canRollDie &&
        !guideOpen &&
        !confirmLeaveOpen &&
        !isInteractiveElementFocused(e.target)
      ) {
        e.preventDefault();
        setPairChoice(null);
        void onRoll();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canRollDie, confirmLeaveOpen, guideOpen, onRoll]);

  async function handleConfirmLeave() {
    setLeaving(true);
    try {
      await onLeave();
    } finally {
      setLeaving(false);
      setConfirmLeaveOpen(false);
    }
  }

  function handleLeaveClick() {
    if (isViewer || state.phase === "finished") {
      void onLeave();
      return;
    }
    setConfirmLeaveOpen(true);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-3 sm:gap-4 lg:flex-row lg:items-start lg:justify-center">
      {/* SVG Board with snug card wrap, zoom & centered pan support */}
      <div className="w-full rounded-2xl border border-white/15 bg-slate-900/60 p-2 shadow-2xl sm:p-2.5 lg:w-fit">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-white/85">
              {state.houseCount}-House Board
            </span>
            {state.phase !== "finished" && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isMyTurn
                    ? "bg-indigo-500/25 text-indigo-200 ring-1 ring-indigo-400/40"
                    : "bg-white/10 text-white/70"
                }`}
              >
                {isMyTurn
                  ? state.phase === "rolling"
                    ? "Your Turn · Roll"
                    : "Your Turn · Move"
                  : `${activePlayer?.displayName ?? "Opponent"}'s Turn`}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="flex touch-manipulation items-center gap-1 rounded border border-amber-300/40 bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-100 transition hover:bg-amber-500/25 sm:py-0.5"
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
                  className={`touch-manipulation rounded px-2 py-1 font-semibold sm:py-0.5 ${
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
          className="max-h-[70dvh] w-full overflow-auto rounded-xl sm:max-h-[78dvh] lg:max-h-[86dvh]"
        >
          <svg
            viewBox={`0 0 ${geom.viewBoxSize} ${geom.viewBoxSize}`}
            style={
              zoom === 1
                ? undefined
                : {
                    width: `${zoom * 100}%`,
                    minWidth: `${zoom * 640}px`,
                    maxWidth: "none",
                    aspectRatio: "1 / 1",
                  }
            }
            className={`${
              zoom === 1
                ? "mx-auto aspect-square w-full max-w-[min(94vw,70dvh)] lg:w-[min(60vw,82dvh)] lg:max-w-[760px]"
                : ""
            } block h-auto select-none`}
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
                    fillOpacity={occupied ? 1 : 0.32}
                    stroke={isActiveTurn ? "#fbbf24" : "#1e293b"}
                    strokeWidth={isActiveTurn ? 3.5 : 2}
                    strokeLinejoin="round"
                  />
                  <polygon
                    points={innerPts}
                    fill={occupied ? "#ffffff" : "#e2e8f0"}
                    fillOpacity={occupied ? 1 : 0.72}
                    stroke="#1e293b"
                    strokeOpacity={occupied ? 1 : 0.5}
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
                      fillOpacity={occupied ? 0.28 : 0.12}
                      stroke={hex}
                      strokeOpacity={occupied ? 1 : 0.45}
                      strokeDasharray={occupied ? undefined : "4 3"}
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
              const occupied = Boolean(info?.player);
              const hex = info ? COLOUR_META[info.colour].hex : "#475569";
              return (
                <polygon
                  key={`goal-${wedge.houseIndex}`}
                  points={wedge.polygon.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill={hex}
                  fillOpacity={occupied ? 1 : 0.45}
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
              r={state.houseCount <= 4 ? 17 : 18}
              fill="#0f172a"
              stroke="#ffffff"
              strokeWidth={1.8}
            />
            <text
              x={geom.center.x}
              y={geom.center.y + 3}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="8.5"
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
                  <polygon
                    points={cell.localPolygon.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill={fillHex}
                    fillOpacity={startInfo && !startInfo.player ? 0.52 : 1}
                    stroke="#334155"
                    strokeWidth={1.3}
                    strokeLinejoin="round"
                  />
                  {cell.startHouse !== null && startMeta && (
                    <text
                      x="0"
                      y={cell.size * 0.18}
                      textAnchor="middle"
                      fill={startMeta.contrastHex}
                      fillOpacity={startInfo?.player ? 1 : 0.75}
                      fontSize={cell.size * 0.48}
                      fontWeight="bold"
                    >
                      ★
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
              const occupied = Boolean(info?.player);
              const hex = info ? COLOUR_META[info.colour].hex : "#64748b";
              return (
                <g
                  key={`col-${cell.houseIndex}-${cell.step}`}
                  transform={`translate(${cell.x}, ${cell.y}) rotate(${cell.angleDeg})`}
                >
                  <polygon
                    points={cell.localPolygon.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill={hex}
                    fillOpacity={occupied ? 1 : 0.45}
                    stroke="#334155"
                    strokeWidth={1.3}
                    strokeLinejoin="round"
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
                  onHoverChange={
                    canClick
                      ? (hovering) => {
                          setHoveredTokenId((prev) =>
                            hovering ? t.tokenId : prev === t.tokenId ? null : prev,
                          );
                        }
                      : undefined
                  }
                />
              );
            })}

            {/* Destination square & capture indicator previews */}
            {movePreviews.length > 0 && (
              <g className="pointer-events-none" aria-hidden="true">
                {movePreviews.map((preview, idx) => {
                  const isCapture = preview.captureCount > 0;
                  const isGoalTarget = preview.isGoalLanding;
                  const ringColor = isCapture
                    ? "#ef4444"
                    : isGoalTarget
                      ? "#facc15"
                      : preview.move.mode === "pair"
                        ? "#a5b4fc"
                        : "#38bdf8";
                  const badgeLabel = isCapture
                    ? `⚔ ×${preview.captureCount}`
                    : isGoalTarget
                      ? "★ GOAL"
                      : preview.move.mode === "pair"
                        ? `Pair +${preview.steps}`
                        : preview.steps === 0
                          ? "Enter"
                          : `+${preview.steps}`;
                  const badgeWidth = isCapture ? 46 : isGoalTarget ? 54 : preview.move.mode === "pair" ? 56 : 42;

                  return (
                    <g key={`preview-${preview.move.mode}-${preview.toProgress}-${idx}`}>
                      <line
                        x1={preview.sourcePoint.x}
                        y1={preview.sourcePoint.y}
                        x2={preview.targetPoint.x}
                        y2={preview.targetPoint.y}
                        stroke={ringColor}
                        strokeWidth={2.2}
                        strokeOpacity={0.65}
                        strokeDasharray="6 4"
                      />
                      <circle
                        cx={preview.targetPoint.x}
                        cy={preview.targetPoint.y}
                        r={tokenRadius + 7}
                        fill={ringColor}
                        fillOpacity={isCapture ? 0.22 : 0.14}
                        stroke={ringColor}
                        strokeWidth={2.8}
                        strokeDasharray={isCapture ? "5 3" : "6 3"}
                      />
                      {isCapture && (
                        <circle
                          cx={preview.targetPoint.x}
                          cy={preview.targetPoint.y}
                          r={tokenRadius + 12}
                          fill="none"
                          stroke="#facc15"
                          strokeWidth={1.8}
                          strokeOpacity={0.9}
                        />
                      )}
                      <g
                        transform={`translate(${preview.targetPoint.x}, ${preview.targetPoint.y - tokenRadius - 17})`}
                      >
                        <rect
                          x={-badgeWidth / 2}
                          y={-9}
                          width={badgeWidth}
                          height={18}
                          rx={9}
                          fill="#0f172a"
                          fillOpacity={0.94}
                          stroke={ringColor}
                          strokeWidth={1.5}
                        />
                        <text
                          x={0}
                          y={3.5}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="10"
                          fontWeight="700"
                        >
                          {badgeLabel}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Non-blocking board event effects (hammer, cry, laugh, goal, win) */}
            <BoardEffects geom={geom} state={state} events={latestEvents} />
          </svg>
        </div>
      </div>

      {/* Side HUD */}
      <aside className="flex w-full flex-col gap-3 sm:gap-4 lg:w-80">
        <div className="rounded-2xl border border-white/15 bg-black/25 p-3 shadow-xl sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-white/60 sm:text-xs">
                Room {room.inviteCode}
              </p>
              <p className="truncate text-sm font-semibold">
                {isViewer
                  ? "Viewer Mode"
                  : isMyTurn
                    ? "Your Turn"
                    : `${activePlayer?.displayName ?? "Opponent"}'s Turn`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLeaveClick}
              disabled={leaving}
              className="shrink-0 touch-manipulation rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-1.5 text-xs font-semibold text-red-100 hover:bg-red-900/70 disabled:opacity-50"
            >
              Leave
            </button>
          </div>

          <div className="mt-2.5 sm:mt-3">
            <Timer
              key={deadlineAt ?? "no-deadline"}
              deadlineAt={deadlineAt}
              serverTime={serverTime}
              activeLabel={activePlayer?.displayName ?? "current player"}
            />
          </div>
        </div>

        <div className="sticky bottom-2 z-30 flex flex-col gap-2.5 rounded-2xl border border-white/20 bg-[#0b1120]/95 p-3 shadow-xl backdrop-blur-md sm:p-4 lg:static lg:items-center lg:gap-3 lg:border-white/15 lg:bg-black/25 lg:backdrop-blur-none">
          <div className="flex items-center gap-3 lg:flex-col">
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

            <div className="min-w-0 flex-1 space-y-1.5 lg:w-full lg:flex-none lg:text-center">
              <p className="text-left text-xs text-white/80 lg:text-center">
                {isRolling
                  ? "Rolling die…"
                  : state.phase === "rolling"
                    ? isMyTurn
                      ? (
                        <>
                          <span className="sm:hidden">Tap the die to roll.</span>
                          <span className="hidden sm:inline">
                            Click the die or press{" "}
                            <kbd className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                              Space
                            </kbd>{" "}
                            to roll.
                          </span>
                        </>
                      )
                      : "Waiting for roll…"
                    : state.phase === "moving"
                      ? isMyTurn
                        ? "Select a number & highlighted token."
                        : "Waiting for move…"
                      : "Game finished."}
              </p>

              {(state.sequence.length > 0 || state.pending.length > 0) && (
                <div className="w-full space-y-1.5 border-t border-white/10 pt-2 lg:pt-3">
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
                            className={`touch-manipulation rounded px-2.5 py-1 font-bold transition ${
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
            </div>
          </div>

          {pairChoice && (
            <div className="w-full space-y-2 rounded-xl border border-amber-300/40 bg-amber-950/40 p-2.5 sm:p-3">
              <p className="text-xs font-semibold text-amber-100">
                Move stacked tokens with {pairChoice.pairMove.number}:
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => triggerMove(pairChoice.pairMove)}
                  onMouseEnter={() => setHoveredExplicitMove(pairChoice.pairMove)}
                  onMouseLeave={() => setHoveredExplicitMove(null)}
                  onFocus={() => setHoveredExplicitMove(pairChoice.pairMove)}
                  onBlur={() => setHoveredExplicitMove(null)}
                  className="flex-1 touch-manipulation rounded-lg bg-white px-2.5 py-2 text-xs font-semibold text-[#0f172a] sm:py-1.5"
                >
                  Pair (+{pairChoice.pairMove.number / 2})
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => triggerMove(pairChoice.singleMove)}
                  onMouseEnter={() => setHoveredExplicitMove(pairChoice.singleMove)}
                  onMouseLeave={() => setHoveredExplicitMove(null)}
                  onFocus={() => setHoveredExplicitMove(pairChoice.singleMove)}
                  onBlur={() => setHoveredExplicitMove(null)}
                  className="flex-1 touch-manipulation rounded-lg bg-[#4f46e5] px-2.5 py-2 text-xs font-semibold text-white sm:py-1.5"
                >
                  Single (+{pairChoice.singleMove.number})
                </button>
              </div>
            </div>
          )}

          {allLegalMoves.length > 0 && (
            <div className="hidden w-full space-y-1.5 border-t border-white/10 pt-2 sm:block">
              <p className="text-xs text-white/60">Move options:</p>
              <div className="flex flex-wrap gap-1.5">
                {allLegalMoves.slice(0, 8).map((m, idx) => (
                  <button
                    key={`${m.mode}-${m.number}-${m.tokenIds.join("-")}-${idx}`}
                    type="button"
                    disabled={busy}
                    onClick={() => triggerMove(m)}
                    onMouseEnter={() => setHoveredExplicitMove(m)}
                    onMouseLeave={() => setHoveredExplicitMove(null)}
                    onFocus={() => setHoveredExplicitMove(m)}
                    onBlur={() => setHoveredExplicitMove(null)}
                    className="touch-manipulation rounded border border-white/20 bg-white/10 px-2 py-1 text-xs font-medium hover:bg-white/25"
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

        {/* Rich Player Cards */}
        <div className="rounded-2xl border border-white/15 bg-black/25 p-3 shadow-xl sm:p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white/85">Players</h2>
            <span className="text-[11px] text-white/50">
              {room.players.filter((p) => p.state === "active").length} active
            </span>
          </div>
          <ul className="mt-2.5 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 lg:grid-cols-1">
            {room.players.map((p) => {
              const isTurn = p.seat === state.turnSeat && state.phase !== "finished";
              const isSelf = p.userId === room.you.userId;
              const isRemoved = p.state === "removed";
              const misses = p.missCount ?? 0;
              const summary = summarizePlayerTokens(
                state.tokens[String(p.seat)],
                state.houseCount,
              );
              const colourHex = COLOUR_META[p.colour].hex;

              return (
                <li
                  key={p.userId}
                  className={`rounded-xl border px-3 py-2.5 transition ${
                    isTurn
                      ? "border-indigo-400/60 bg-indigo-500/15 ring-1 ring-indigo-300/40"
                      : isRemoved
                        ? "border-white/5 bg-black/20 opacity-65"
                        : "border-white/10 bg-black/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <PlayerSymbol colour={p.colour} size={18} />
                      <span className="truncate font-semibold text-white">
                        {p.displayName}
                      </span>
                      {isSelf && (
                        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white/90">
                          You
                        </span>
                      )}
                      {isTurn && (
                        <span className="rounded bg-indigo-500/35 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-100">
                          Turn
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {misses > 0 && !isRemoved && !p.rank && (
                        <span
                          title={`${misses} of 5 consecutive timeouts before removal`}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            misses >= 3
                              ? "bg-red-500/25 text-red-200"
                              : "bg-amber-500/20 text-amber-200"
                          }`}
                        >
                          {misses}/5 miss
                        </span>
                      )}
                      {isRemoved ? (
                        <span className="rounded bg-red-950/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-200">
                          Left
                        </span>
                      ) : p.rank ? (
                        <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-xs font-bold text-amber-200">
                          #{p.rank}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-white/70">
                          {summary.goal}/4
                        </span>
                      )}
                    </div>
                  </div>

                  {!isRemoved && (
                    <div
                      className="mt-2 flex items-center justify-between gap-2"
                      aria-label={`${p.displayName}: ${summary.goal} in goal, ${summary.safeCol} in safe column, ${summary.active} on track, ${summary.home} at home`}
                    >
                      <div className="flex items-center gap-1.5">
                        {summary.stages.map((stage, idx) => (
                          <span
                            key={idx}
                            title={
                              stage === "goal"
                                ? "Reached Goal"
                                : stage === "safe_col"
                                  ? "In Home Column"
                                  : stage === "active"
                                    ? "On Main Track"
                                    : "In Base Yard"
                            }
                            className="inline-block h-2.5 w-2.5 rounded-full border"
                            style={
                              stage === "goal"
                                ? {
                                    backgroundColor: colourHex,
                                    borderColor: "#fef08a",
                                  }
                                : stage === "safe_col"
                                  ? {
                                      backgroundColor: colourHex,
                                      borderColor: "#ffffff",
                                    }
                                  : stage === "active"
                                    ? {
                                        backgroundColor: `${colourHex}55`,
                                        borderColor: colourHex,
                                      }
                                    : {
                                        backgroundColor: "transparent",
                                        borderColor: "rgba(255,255,255,0.28)",
                                      }
                            }
                          />
                        ))}
                      </div>
                      <span className="text-[10px] text-white/55">
                        {summary.goal === 4
                          ? "Finished"
                          : summary.active + summary.safeCol > 0
                            ? `${summary.active + summary.safeCol} out`
                            : "All home"}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <AdSlot
          slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_BOARD}
          format="rectangle"
          desktopOnly
          className="w-full"
        />
      </aside>

      {confirmLeaveOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-leave-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0f172a] p-5 shadow-2xl">
            <h2 id="confirm-leave-title" className="font-display text-xl font-bold text-white">
              Leave Active Match?
            </h2>
            <p className="mt-2 text-sm text-white/75">
              Leaving now removes your tokens from the board and forfeits this match.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={leaving}
                onClick={() => setConfirmLeaveOpen(false)}
                className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
              >
                Stay in Game
              </button>
              <button
                type="button"
                disabled={leaving}
                onClick={handleConfirmLeave}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
              >
                {leaving ? "Leaving…" : "Confirm Leave"}
              </button>
            </div>
          </div>
        </div>
      )}

      <HelpGuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
