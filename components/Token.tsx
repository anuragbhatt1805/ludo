"use client";

import { COLOUR_META, type PlayerColour } from "@/lib/game/constants";

interface TokenProps {
  x: number;
  y: number;
  colour: PlayerColour;
  radius: number;
  highlighted?: boolean;
  label: string;
  onClick?: () => void;
}

export function Token({
  x,
  y,
  colour,
  radius,
  highlighted = false,
  label,
  onClick,
}: TokenProps) {
  const meta = COLOUR_META[colour];

  return (
    <g
      transform={`translate(${x}, ${y})`}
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
      style={{ cursor: onClick ? "pointer" : "default" }}
    >
      {highlighted && (
        <circle
          r={radius + 5}
          fill="none"
          stroke="#ffffff"
          strokeWidth={2.5}
          strokeDasharray="4 2"
        />
      )}
      <circle
        r={radius}
        fill={meta.hex}
        stroke="#ffffff"
        strokeWidth={2}
      />
      {meta.symbol === "circle" && (
        <circle r={radius * 0.4} fill="#ffffff" fillOpacity={0.9} />
      )}
      {meta.symbol === "square" && (
        <rect
          x={-radius * 0.38}
          y={-radius * 0.38}
          width={radius * 0.76}
          height={radius * 0.76}
          fill="#ffffff"
          fillOpacity={0.9}
        />
      )}
      {meta.symbol === "triangle" && (
        <polygon
          points={`0,${-radius * 0.48} ${radius * 0.44},${radius * 0.38} ${-radius * 0.44},${radius * 0.38}`}
          fill="#ffffff"
          fillOpacity={0.9}
        />
      )}
      {meta.symbol === "diamond" && (
        <polygon
          points={`0,${-radius * 0.5} ${radius * 0.5},0 0,${radius * 0.5} ${-radius * 0.5},0`}
          fill="#ffffff"
          fillOpacity={0.9}
        />
      )}
      {(meta.symbol === "star" ||
        meta.symbol === "hexagon" ||
        meta.symbol === "heart" ||
        meta.symbol === "cross") && (
        <text
          y={radius * 0.34}
          textAnchor="middle"
          fill="#ffffff"
          fontSize={radius * 0.95}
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
