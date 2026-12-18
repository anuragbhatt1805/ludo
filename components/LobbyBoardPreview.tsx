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
  onSelectColour?: (colour: PlayerColour) => void;
  disabled?: boolean;
}

export interface PreviewHouseDetail {
  colour: PlayerColour;
  player: LobbyPlayerView | null;
}

export function isHouseColourSelectable(params: {
  detail: PreviewHouseDetail;
  usedColours: Set<PlayerColour>;
  hasHandler: boolean;
  disabled?: boolean;
}): boolean {
  const { detail, usedColours, hasHandler, disabled = false } = params;
  return (
    hasHandler &&
    !disabled &&
    detail.player === null &&
    !usedColours.has(detail.colour)
  );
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

export function buildPreviewHouseDetails(
  players: LobbyPlayerView[],
  houseCount: number,
): {
  byHouse: Map<number, PreviewHouseDetail>;
  usedColours: Set<PlayerColour>;
} {
  const safeHouses = Math.max(4, Math.min(8, Math.max(houseCount, players.length)));
  const mapping = assignPreviewHouses(players, safeHouses);
  const byHouse = new Map<number, PreviewHouseDetail>();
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

  return { byHouse, usedColours };
}

export function LobbyBoardPreview({
  players,
  houseCount,
  youUserId,
  size = "showcase",
  onSelectColour,
  disabled = false,
}: LobbyBoardPreviewProps) {
  const safeHouses = Math.max(4, Math.min(8, Math.max(houseCount, players.length)));
  const geom = useMemo(() => buildBoardGeometry(safeHouses), [safeHouses]);

  const { byHouse: houseDetails, usedColours } = useMemo(
    () => buildPreviewHouseDetails(players, safeHouses),
    [players, safeHouses],
  );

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
          const canSelect = Boolean(
            info &&
              isHouseColourSelectable({
                detail: info,
                usedColours,
                hasHandler: Boolean(onSelectColour),
                disabled,
              }),
          );

          const triggerSelect = () => {
            if (canSelect && info && onSelectColour) {
              onSelectColour(info.colour);
            }
          };

          return (
            <g
              key={`preview-ghar-${ghar.houseIndex}`}
              role={canSelect ? "button" : undefined}
              tabIndex={canSelect ? 0 : undefined}
              aria-label={
                canSelect ? `Choose ${meta.label} colour` : undefined
              }
              aria-disabled={
                onSelectColour && !canSelect && !isYou ? true : undefined
              }
              onClick={canSelect ? triggerSelect : undefined}
              onKeyDown={
                canSelect
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        triggerSelect();
                      }
                    }
                  : undefined
              }
              className={
                canSelect
                  ? "group cursor-pointer focus:outline-none"
                  : onSelectColour && player && !isYou
                    ? "cursor-not-allowed"
                    : undefined
              }
            >
              {canSelect && <title>{`Click to choose ${meta.label}`}</title>}
              <polygon
                points={outerPts}
                fill={hex}
                stroke={isYou ? "#fbbf24" : "#1e293b"}
                strokeWidth={isYou ? 4 : 2}
                strokeLinejoin="round"
                className={
                  canSelect
                    ? "transition-[filter] group-hover:brightness-110 group-focus-visible:brightness-110"
                    : undefined
                }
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
                (() => {
                  const openLabel = canSelect
                    ? `PICK ${meta.label.toUpperCase()}`
                    : "OPEN SEAT";
                  const pillW = Math.max(84, openLabel.length * 6.8 + 16);
                  return (
                    <g
                      transform={`translate(${ghar.nameplatePos.x}, ${ghar.nameplatePos.y}) rotate(${ghar.nameplateAngleDeg})`}
                    >
                      <rect
                        x={-pillW / 2}
                        y={-10}
                        width={pillW}
                        height={20}
                        rx={2}
                        fill="var(--bg-surface)"
                        stroke="var(--border-board)"
                        strokeWidth={1.2}
                        className={
                          canSelect
                            ? "transition-colors group-hover:fill-[var(--ink-primary)] group-hover:stroke-[var(--ink-primary)]"
                            : undefined
                        }
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fill="var(--ink-muted)"
                        fontSize="9.5"
                        fontWeight="600"
                        letterSpacing="0.4"
                        className={
                          canSelect
                            ? "transition-colors group-hover:fill-[var(--bg-surface)]"
                            : undefined
                        }
                      >
                        {openLabel}
                      </text>
                    </g>
                  );
                })()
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
