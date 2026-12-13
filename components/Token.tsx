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
      <circle r={radius * 0.4} fill="#ffffff" fillOpacity={0.85} />
    </g>
  );
}
