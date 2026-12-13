"use client";

import { useMemo, useState } from "react";
import { getHouseIndex, legalMoves } from "@/lib/game";
import { COLOUR_META, type PlayerColour } from "@/lib/game/constants";
import { buildBoardGeometry, getTokenCoordinates } from "@/lib/game/svg-board";
import type { GameState, Move } from "@/lib/game/types";
import type { RoomSnapshot } from "@/lib/server/repo";
import { Die } from "./Die";
import { PlayerSymbol } from "./PlayerSymbol";
import { Timer } from "./Timer";
import { Token } from "./Token";

interface BoardProps {
  room: RoomSnapshot;
  state: GameState;
  lastDie: number | null;
  deadlineAt: string | null;
  serverTime: string | null;
  busy: boolean;
  error: string | null;
  onRoll: () => Promise<void>;
  onMove: (move: Move) => Promise<void>;
  onLeave: () => Promise<void>;
}

export function Board({
  room,
  state,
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
  const geom = useMemo(
    () => buildBoardGeometry(state.houseCount),
    [state.houseCount],
  );

  const isViewer = room.you.role === "viewer";
  const isMyTurn = !isViewer && room.you.seat === state.turnSeat;
  const activePlayer = room.players.find((p) => p.seat === state.turnSeat);

  const allLegalMoves = useMemo(
    () => (isMyTurn && state.phase === "moving" ? legalMoves(state) : []),
    [isMyTurn, state],
  );

  const uniquePending = useMemo(
    () => [...new Set(state.pending)],
    [state.pending],
  );
  const [preferredNumber, setPreferredNumber] = useState<number | null>(null);
  const selectedNumber =
    preferredNumber !== null && uniquePending.includes(preferredNumber)
      ? preferredNumber
      : (uniquePending[0] ?? null);

  const [pairChoice, setPairChoice] = useState<{
    singleMove: Move;
    pairMove: Move;
  } | null>(null);

  const houseColours = useMemo(() => {
    const map = new Map<number, PlayerColour>();
    for (const p of room.players) {
      const h = getHouseIndex(state, p.seat);
      map.set(h, p.colour);
    }
    return map;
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
      const offset = geom.houseCount <= 4 ? 8 : 6;
      group.forEach((item, idx) => {
        const angle = (idx * 2 * Math.PI) / group.length;
        item.x += Math.cos(angle) * offset;
        item.y += Math.sin(angle) * offset;
      });
    }

    return raw;
  }, [geom, room.players, state]);

  function movesForToken(tokenId: number): Move[] {
    if (!isMyTurn || state.phase !== "moving") return [];
    const matching = allLegalMoves.filter((m) => m.tokenIds.includes(tokenId));
    if (selectedNumber !== null) {
      const withSelected = matching.filter((m) => m.number === selectedNumber);
      if (withSelected.length > 0) return withSelected;
    }
    return matching;
  }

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
    setPairChoice(null);
    void onMove(chosen);
  }

  const tokenRadius = state.houseCount <= 4 ? 14 : state.houseCount <= 6 ? 11 : 9;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 lg:flex-row lg:items-start">
      {/* SVG Board with zoom & pan support for 5-8 houses on mobile */}
      <div className="w-full flex-1 rounded-2xl border border-white/15 bg-black/25 p-3 shadow-2xl">
        <div className="mb-2 flex items-center justify-between text-xs text-white/75">
          <span>{state.houseCount}-House Board</span>
          <div className="flex items-center gap-1" role="group" aria-label="Board zoom">
            {([1, 1.5, 2] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                aria-pressed={zoom === z}
                className={`rounded px-2 py-0.5 font-semibold ${
                  zoom === z
                    ? "bg-white text-[#5a0f1b]"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                {z}x
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-auto rounded-xl">
          <svg
            viewBox={`0 0 ${geom.viewBoxSize} ${geom.viewBoxSize}`}
            style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? "640px" : "none" }}
            className="mx-auto block h-auto select-none"
            role="img"
            aria-label={`${state.houseCount}-house Ludo board`}
          >
          {/* Center Goal */}
          <circle
            cx={geom.center.x}
            cy={geom.center.y}
            r={state.houseCount <= 4 ? 64 : 80}
            fill="#2b070e"
            stroke="#ffffff"
            strokeOpacity={0.35}
            strokeWidth={3}
          />
          <text
            x={geom.center.x}
            y={geom.center.y + 6}
            textAnchor="middle"
            fill="#ffffff"
            fontSize="20"
            fontWeight="700"
            opacity={0.75}
          >
            GOAL
          </text>

          {/* Ghar boxes */}
          {geom.ghars.map((ghar) => {
            const colour = houseColours.get(ghar.houseIndex);
            const hex = colour ? COLOUR_META[colour].hex : "#4b5563";
            const boxSize = state.houseCount <= 4 ? 132 : state.houseCount <= 6 ? 94 : 72;
            return (
              <g key={`ghar-${ghar.houseIndex}`}>
                <rect
                  x={ghar.center.x - boxSize / 2}
                  y={ghar.center.y - boxSize / 2}
                  width={boxSize}
                  height={boxSize}
                  rx={16}
                  fill={hex}
                  fillOpacity={0.22}
                  stroke={hex}
                  strokeWidth={2.5}
                />
                {ghar.slots.map((slot, idx) => (
                  <circle
                    key={idx}
                    cx={slot.x}
                    cy={slot.y}
                    r={tokenRadius + 2}
                    fill="#1f0509"
                    stroke={hex}
                    strokeOpacity={0.7}
                    strokeWidth={1.5}
                  />
                ))}
              </g>
            );
          })}

          {/* Shared track cells */}
          {geom.trackCells.map((cell) => {
            const startColour =
              cell.startHouse !== null ? houseColours.get(cell.startHouse) : undefined;
            const fillHex = startColour
              ? COLOUR_META[startColour].hex
              : cell.isSafe
                ? "#52222c"
                : "#2d0b12";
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
                  rx={4}
                  fill={fillHex}
                  fillOpacity={startColour ? 0.55 : 0.9}
                  stroke="#ffffff"
                  strokeOpacity={0.35}
                  strokeWidth={1.2}
                />
                {cell.isSafe && (
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={cell.size * 0.4}
                    opacity={0.75}
                  >
                    ★
                  </text>
                )}
              </g>
            );
          })}

          {/* Goal / Safe Columns */}
          {geom.columnCells.map((cell) => {
            const colour = houseColours.get(cell.houseIndex);
            const hex = colour ? COLOUR_META[colour].hex : "#6b7280";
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
                  rx={4}
                  fill={hex}
                  fillOpacity={0.45}
                  stroke="#ffffff"
                  strokeOpacity={0.45}
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          {/* Tokens */}
          {tokenPositions.map((t) => {
            const canClick =
              isMyTurn &&
              state.phase === "moving" &&
              t.seat === room.you.seat &&
              movesForToken(t.tokenId).length > 0;
            return (
              <Token
                key={`tok-${t.seat}-${t.tokenId}`}
                x={t.x}
                y={t.y}
                colour={t.colour}
                radius={tokenRadius}
                highlighted={canClick}
                label={`Seat ${t.seat} token ${t.tokenId + 1}`}
                onClick={canClick ? () => handleTokenClick(t.seat, t.tokenId) : undefined}
              />
            );
          })}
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
                {isViewer ? "Viewer Mode" : isMyTurn ? "Your Turn" : `${activePlayer?.displayName ?? "Opponent"}'s Turn`}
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
            onRoll={() => {
              setPairChoice(null);
              void onRoll();
            }}
          />

          <p className="text-xs text-white/75">
            {state.phase === "rolling"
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
                    const active = n === selectedNumber;
                    return (
                      <button
                        key={`${n}-${i}`}
                        type="button"
                        onClick={() => {
                          setPreferredNumber(n);
                          setPairChoice(null);
                        }}
                        className={`rounded px-2.5 py-1 font-bold transition ${
                          active
                            ? "bg-white text-[#5a0f1b]"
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
                  onClick={() => {
                    const m = pairChoice.pairMove;
                    setPairChoice(null);
                    void onMove(m);
                  }}
                  className="flex-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5a0f1b]"
                >
                  Pair (+{pairChoice.pairMove.number / 2})
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const m = pairChoice.singleMove;
                    setPairChoice(null);
                    void onMove(m);
                  }}
                  className="flex-1 rounded-lg bg-[#a4161a] px-2.5 py-1.5 text-xs font-semibold text-white"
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
                    onClick={() => {
                      setPairChoice(null);
                      void onMove(m);
                    }}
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
                  {p.rank ? `#${p.rank}` : p.state === "removed" ? "Offline" : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
