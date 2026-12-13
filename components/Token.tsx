"use client";

import { COLOUR_META, type PlayerColour } from "@/lib/game/constants";

interface TokenProps {
  x: number;
  y: number;
  colour: PlayerColour;
  radius: number;
  highlighted?: boolean;
  animated?: boolean;
  capturing?: boolean;
  label: string;
  onClick?: () => void;
  onHoverChange?: (hovering: boolean) => void;
}

export function Token({
  x,
  y,
  colour,
  radius,
  highlighted = false,
  animated = false,
  capturing = false,
  label,
  onClick,
  onHoverChange,
}: TokenProps) {
  const meta = COLOUR_META[colour];
  const r = radius;

  return (
    <g
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={label}
      onClick={onClick}
      onMouseEnter={onHoverChange ? () => onHoverChange(true) : undefined}
      onMouseLeave={onHoverChange ? () => onHoverChange(false) : undefined}
      onFocus={onHoverChange ? () => onHoverChange(true) : undefined}
      onBlur={onHoverChange ? () => onHoverChange(false) : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      style={{
        transform: `translate(${x}px, ${y}px)`,
        transition: animated
          ? capturing
            ? "transform 55ms linear"
            : "transform 110ms linear"
          : undefined,
        cursor: onClick ? "pointer" : "default",
      }}
    >
      {/* Subtle ground shadow */}
      <ellipse
        cx={0}
        cy={r * 0.72}
        rx={r * 0.8}
        ry={r * 0.3}
        fill="#000000"
        fillOpacity={0.35}
      />

      {highlighted && (
        <g>
          <circle
            cy={r * 0.05}
            r={r + 5}
            fill="none"
            stroke="#111827"
            strokeWidth={4}
            strokeOpacity={0.65}
          />
          <circle
            cy={r * 0.05}
            r={r + 5}
            fill="none"
            stroke="#facc15"
            strokeWidth={2.4}
            strokeDasharray="4 2"
          />
          <polygon
            points={`0,${-r * 1.15} ${-r * 0.42},${-r * 1.65} ${r * 0.42},${-r * 1.65}`}
            fill="#facc15"
            stroke="#111827"
            strokeWidth={1.4}
          />
        </g>
      )}

      {capturing && (
        <circle
          cy={r * 0.05}
          r={r + 5}
          fill="none"
          stroke="#fca5a5"
          strokeWidth={2.5}
          strokeOpacity={0.9}
        />
      )}

      {/* Pin body centered cleanly inside the square */}
      <path
        d={`M 0 ${r * 0.78} C ${-r * 0.92} ${r * 0.16}, ${-r * 0.92} ${-r * 0.92}, 0 ${-r * 0.92} C ${r * 0.92} ${-r * 0.92}, ${r * 0.92} ${r * 0.16}, 0 ${r * 0.78} Z`}
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth={1.6}
      />
      <circle
        cx={0}
        cy={-r * 0.18}
        r={r * 0.56}
        fill={meta.hex}
        stroke="#0f172a"
        strokeOpacity={0.25}
        strokeWidth={1}
      />

      {/* Distinct accessibility symbol */}
      {meta.symbol === "circle" && (
        <circle cx={0} cy={-r * 0.18} r={r * 0.22} fill="#ffffff" fillOpacity={0.92} />
      )}
      {meta.symbol === "square" && (
        <rect
          x={-r * 0.21}
          y={-r * 0.39}
          width={r * 0.42}
          height={r * 0.42}
          fill="#ffffff"
          fillOpacity={0.92}
        />
      )}
      {meta.symbol === "triangle" && (
        <polygon
          points={`0,${-r * 0.46} ${r * 0.25},${r * 0.02} ${-r * 0.25},${r * 0.02}`}
          fill="#ffffff"
          fillOpacity={0.92}
        />
      )}
      {meta.symbol === "diamond" && (
        <polygon
          points={`0,${-r * 0.48} ${r * 0.28},${-r * 0.18} 0,${r * 0.12} ${-r * 0.28},${-r * 0.18}`}
          fill="#ffffff"
          fillOpacity={0.92}
        />
      )}
      {(meta.symbol === "star" ||
        meta.symbol === "hexagon" ||
        meta.symbol === "heart" ||
        meta.symbol === "cross") && (
        <text
          y={r * 0.02}
          textAnchor="middle"
          fill="#ffffff"
          fontSize={r * 0.6}
          fontWeight="bold"
        >
          {meta.symbol === "star"
            ? "★"
            : meta.symbol === "hexagon"
              ? "⬡"
              : meta.symbol === "heart"
                ? "♥"
                : "+"}
        </text>
      )}
    </g>
  );
}
