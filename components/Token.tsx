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
}: TokenProps) {
  const meta = COLOUR_META[colour];
  const r = radius;

  return (
    <g
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={label}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      style={{
        transform: `translate(${x}px, ${y}px)`,
        transition: animated ? "transform 65ms linear" : undefined,
        cursor: onClick ? "pointer" : "default",
      }}
    >
      {/* Subtle ground shadow */}
      <ellipse
        cx={0}
        cy={r * 0.48}
        rx={r * 0.85}
        ry={r * 0.36}
        fill="#000000"
        fillOpacity={0.35}
      />

      {highlighted && (
        <circle
          cy={-r * 0.15}
          r={r + 5}
          fill="none"
          stroke="#fbbf24"
          strokeWidth={2.5}
          strokeDasharray="4 2"
        />
      )}

      {capturing && (
        <circle
          cy={-r * 0.15}
          r={r + 6}
          fill="none"
          stroke="#fca5a5"
          strokeWidth={2.5}
          strokeOpacity={0.9}
        />
      )}

      {/* Pin body inspired by classic board pawns */}
      <path
        d={`M 0 ${r * 0.55} C ${-r * 0.95} ${-r * 0.05}, ${-r * 0.95} ${-r * 1.15}, 0 ${-r * 1.15} C ${r * 0.95} ${-r * 1.15}, ${r * 0.95} ${-r * 0.05}, 0 ${r * 0.55} Z`}
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth={1.6}
      />
      <circle
        cx={0}
        cy={-r * 0.42}
        r={r * 0.58}
        fill={meta.hex}
        stroke="#0f172a"
        strokeOpacity={0.25}
        strokeWidth={1}
      />

      {/* Distinct accessibility symbol */}
      {meta.symbol === "circle" && (
        <circle cx={0} cy={-r * 0.42} r={r * 0.23} fill="#ffffff" fillOpacity={0.92} />
      )}
      {meta.symbol === "square" && (
        <rect
          x={-r * 0.22}
          y={-r * 0.64}
          width={r * 0.44}
          height={r * 0.44}
          fill="#ffffff"
          fillOpacity={0.92}
        />
      )}
      {meta.symbol === "triangle" && (
        <polygon
          points={`0,${-r * 0.72} ${r * 0.26},${-r * 0.24} ${-r * 0.26},${-r * 0.24}`}
          fill="#ffffff"
          fillOpacity={0.92}
        />
      )}
      {meta.symbol === "diamond" && (
        <polygon
          points={`0,${-r * 0.74} ${r * 0.3},${-r * 0.42} 0,${-r * 0.1} ${-r * 0.3},${-r * 0.42}`}
          fill="#ffffff"
          fillOpacity={0.92}
        />
      )}
      {(meta.symbol === "star" ||
        meta.symbol === "hexagon" ||
        meta.symbol === "heart" ||
        meta.symbol === "cross") && (
        <text
          y={-r * 0.22}
          textAnchor="middle"
          fill="#ffffff"
          fontSize={r * 0.62}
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
