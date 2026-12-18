"use client";

import { useMemo } from "react";
import { assignHouses } from "@/lib/game";
import { COLOUR_META, PLAYER_COLOURS, type PlayerColour } from "@/lib/game/constants";
import { buildBoardGeometry } from "@/lib/game/svg-board";
import type { LobbyPlayerView } from "@/lib/server/repo";
import { Token } from "./Token";

interface LobbyBoardPreviewProps {
  players: LobbyPlayerView[];
  houseCount: number;
  youUserId: string;
  size?: "showcase" | "lobby";
}

export function assignPreviewHouses(
  players: Pick<LobbyPlayerView, "seat">[],
  houseCount: number,
): Record<string, number> {
  const seats = [...new Set(players.map((p) => p.seat))].sort((a, b) => a - b);
  if (seats.length === 0) {
    return {};
  }
  if (seats.length === 1) {
    return { [String(seats[0]!)]: 0 };
  }
  const safeHouses = Math.max(4, Math.min(8, Math.max(houseCount, seats.length)));
  return assignHouses(seats, safeHouses);
}

export function LobbyBoardPreview({
  players,
  houseCount,
  youUserId,
  size = "showcase",
}: LobbyBoardPreviewProps) {
  const safeHouses = Math.max(4, Math.min(8, Math.max(houseCount, players.length)));
  const geom = useMemo(() => buildBoardGeometry(safeHouses), [safeHouses]);

  const houseDetails = useMemo(() => {
    const mapping = assignPreviewHouses(players, safeHouses);
    const byHouse = new Map<
      number,
      { colour: PlayerColour; player: LobbyPlayerView | null }
    >();
    const usedColours = new Set<PlayerColour>();

    for (const p of players) {
      const h = mapping[String(p.seat)];
      if (h !== undefined) {
        usedColours.add(p.colour);
        byHouse.set(h, { colour: p.colour, player: p });
      }
    }

    const freeColours = PLAYER_COLOURS.filter((c) => !usedColours.has(c));
    let nextIdx = 0;
    for (let h = 0; h < safeHouses; h += 1) {
      if (!byHouse.has(h)) {
        const colour =
          freeColours[nextIdx] ?? PLAYER_COLOURS[h % PLAYER_COLOURS.length]!;
        nextIdx += 1;
        byHouse.set(h, { colour, player: null });
      }
    }

    return byHouse;
  }, [players, safeHouses]);

  const tokenRadius = Math.round(geom.cellSize * 0.36);

  return (
    <div className="relative flex w-full flex-col items-center">
      <svg
        viewBox={`0 0 ${geom.viewBoxSize} ${geom.viewBoxSize}`}
        className={`mx-auto aspect-square w-full select-none ${
          size === "lobby"
            ? "max-w-[min(94vw,76dvh)] lg:max-w-[min(100%,76dvh)]"
            : "max-w-[min(86vw,440px)] lg:max-w-[540px]"
        }`}
        role="img"
        aria-label={`Live preview of ${safeHouses}-house board showing seated players`}
      >
        {/* Outer tabletop board border */}
        <polygon
          points={geom.boardOutline.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="var(--board-frame)"
          stroke="var(--board-frame)"
          strokeWidth={5}
          strokeLinejoin="round"
        />

        {/* Houses & Seated Players */}
        {geom.ghars.map((ghar) => {
          const info = houseDetails.get(ghar.houseIndex);
          const meta = info ? COLOUR_META[info.colour] : COLOUR_META.red;
          const hex = meta.hex;
          const player = info?.player ?? null;
          const isYou = player?.userId === youUserId;
          const outerPts = ghar.outerPolygon.map((p) => `${p.x},${p.y}`).join(" ");
          const innerPts = ghar.innerPolygon.map((p) => `${p.x},${p.y}`).join(" ");

          return (
            <g key={`preview-ghar-${ghar.houseIndex}`}>
              <polygon
                points={outerPts}
                fill={hex}
                stroke={isYou ? "#fbbf24" : "#1e293b"}
                strokeWidth={isYou ? 4 : 2}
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
                <g key={idx}>
                  <circle
                    cx={slot.x}
                    cy={slot.y}
                    r={tokenRadius + 3}
                    fill={hex}
                    fillOpacity={player ? 0.22 : 0.16}
                    stroke={hex}
                    strokeWidth={2}
                  />
                  {player && (
                    <Token
                      x={slot.x}
                      y={slot.y}
                      colour={info!.colour}
                      radius={tokenRadius}
                      highlighted={isYou && idx === 0}
                      label={`${player.displayName} token preview`}
                    />
                  )}
                </g>
              ))}

              {/* Player nameplate or Open Seat marker */}
              {player ? (
                <g
                  transform={`translate(${ghar.nameplatePos.x}, ${ghar.nameplatePos.y}) rotate(${ghar.nameplateAngleDeg})`}
                >
                  <rect
                    x={-Math.max(ghar.nameplateWidth / 2, 58)}
                    y={-13}
                    width={Math.max(ghar.nameplateWidth, 116)}
                    height={26}
                    rx={2}
                    fill={hex}
                    stroke={isYou ? "#171512" : "#171512"}
                    strokeWidth={isYou ? 2.6 : 1.5}
                  />
                  <text
                    x={0}
                    y={4}
                    textAnchor="middle"
                    fill={meta.contrastHex}
                    fontSize="12"
                    fontWeight="700"
                  >
                    {player.displayName === "You"
                      ? "You"
                      : isYou
                        ? `${player.displayName.slice(0, 10)} (You)`
                        : player.displayName.slice(0, 13)}
                    {player.ready ? " ✓" : ""}
                  </text>
                </g>
              ) : (
                <g
                  transform={`translate(${ghar.nameplatePos.x}, ${ghar.nameplatePos.y}) rotate(${ghar.nameplateAngleDeg})`}
                >
                  <rect
                    x={-42}
                    y={-10}
                    width={84}
                    height={20}
                    rx={2}
                    fill="var(--bg-surface)"
                    stroke="var(--border-board)"
                    strokeWidth={1.2}
                  />
                  <text
                    x={0}
                    y={3.5}
                    textAnchor="middle"
                    fill="var(--ink-muted)"
                    fontSize="9.5"
                    fontWeight="600"
                    letterSpacing="0.4"
                  >
                    OPEN SEAT
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Goal wedges */}
        {geom.goalWedges.map((wedge) => {
          const info = houseDetails.get(wedge.houseIndex);
          const hex = info ? COLOUR_META[info.colour].hex : "#475569";
          return (
            <polygon
              key={`preview-goal-${wedge.houseIndex}`}
              points={wedge.polygon.map((p) => `${p.x},${p.y}`).join(" ")}
              fill={hex}
              stroke="#1e293b"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          );
        })}

        <circle
          cx={geom.center.x}
          cy={geom.center.y}
          r={safeHouses <= 4 ? 17 : 18}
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
        >
          GOAL
        </text>

        {/* Track cells */}
        {geom.trackCells.map((cell) => {
          const startInfo =
            cell.startHouse !== null
              ? houseDetails.get(cell.startHouse)
              : undefined;
          const startMeta = startInfo ? COLOUR_META[startInfo.colour] : undefined;
          const fillHex = startMeta ? startMeta.hex : "#faf8f5";
          return (
            <g
              key={`preview-track-${cell.square}`}
              transform={`translate(${cell.x}, ${cell.y}) rotate(${cell.angleDeg})`}
            >
              <polygon
                points={cell.localPolygon.map((p) => `${p.x},${p.y}`).join(" ")}
                fill={fillHex}
                stroke="#334155"
                strokeWidth={1.2}
                strokeLinejoin="round"
              />
              {cell.startHouse !== null && startMeta && (
                <text
                  x="0"
                  y={cell.size * 0.18}
                  textAnchor="middle"
                  fill={startMeta.contrastHex}
                  fontSize={cell.size * 0.45}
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
                  fontSize={cell.size * 0.48}
                >
                  ☆
                </text>
              )}
            </g>
          );
        })}

        {/* Goal columns */}
        {geom.columnCells.map((cell) => {
          const info = houseDetails.get(cell.houseIndex);
          const hex = info ? COLOUR_META[info.colour].hex : "#64748b";
          return (
            <g
              key={`preview-col-${cell.houseIndex}-${cell.step}`}
              transform={`translate(${cell.x}, ${cell.y}) rotate(${cell.angleDeg})`}
            >
              <polygon
                points={cell.localPolygon.map((p) => `${p.x},${p.y}`).join(" ")}
                fill={hex}
                stroke="#334155"
                strokeWidth={1.2}
                strokeLinejoin="round"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
