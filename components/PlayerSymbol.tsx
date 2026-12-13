import { COLOUR_META, type PlayerColour } from "@/lib/game/constants";

interface PlayerSymbolProps {
  colour: PlayerColour;
  size?: number;
  className?: string;
}

export function PlayerSymbol({
  colour,
  size = 18,
  className = "",
}: PlayerSymbolProps) {
  const meta = COLOUR_META[colour];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-label={`${meta.label} ${meta.symbol}`}
      className={className}
    >
      {meta.symbol === "circle" && (
        <circle cx="12" cy="12" r="9" fill={meta.hex} stroke="#fff" strokeWidth="1.5" />
      )}
      {meta.symbol === "square" && (
        <rect x="4" y="4" width="16" height="16" rx="2" fill={meta.hex} stroke="#fff" strokeWidth="1.5" />
      )}
      {meta.symbol === "triangle" && (
        <polygon points="12,3 21,20 3,20" fill={meta.hex} stroke="#fff" strokeWidth="1.5" />
      )}
      {meta.symbol === "diamond" && (
        <polygon points="12,2 22,12 12,22 2,12" fill={meta.hex} stroke="#fff" strokeWidth="1.5" />
      )}
      {meta.symbol === "star" && (
        <polygon
          points="12,2 15,9 22,9 16.5,14 18.5,21 12,17 5.5,21 7.5,14 2,9 9,9"
          fill={meta.hex}
          stroke="#fff"
          strokeWidth="1.3"
        />
      )}
      {meta.symbol === "hexagon" && (
        <polygon
          points="12,2 20.5,7 20.5,17 12,22 3.5,17 3.5,7"
          fill={meta.hex}
          stroke="#fff"
          strokeWidth="1.5"
        />
      )}
      {meta.symbol === "heart" && (
        <path
          d="M12 21s-8-5.2-8-11.2A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8 3.2C20 15.8 12 21 12 21z"
          fill={meta.hex}
          stroke="#fff"
          strokeWidth="1.5"
        />
      )}
      {meta.symbol === "cross" && (
        <path
          d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z"
          fill={meta.hex}
          stroke="#fff"
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
}
