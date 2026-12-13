export const PLAYER_COLOURS = [
  "red",
  "green",
  "yellow",
  "blue",
  "purple",
  "orange",
  "pink",
  "teal",
] as const;

export type PlayerColour = (typeof PLAYER_COLOURS)[number];

export type PlayerSymbol =
  | "circle"
  | "square"
  | "triangle"
  | "diamond"
  | "star"
  | "hexagon"
  | "heart"
  | "cross";

export interface ColourMeta {
  colour: PlayerColour;
  label: string;
  hex: string;
  symbol: PlayerSymbol;
}

export const COLOUR_META: Record<PlayerColour, ColourMeta> = {
  red: { colour: "red", label: "Red", hex: "#e5383b", symbol: "circle" },
  green: { colour: "green", label: "Green", hex: "#2dc653", symbol: "square" },
  yellow: { colour: "yellow", label: "Yellow", hex: "#f4c430", symbol: "triangle" },
  blue: { colour: "blue", label: "Blue", hex: "#2563eb", symbol: "diamond" },
  purple: { colour: "purple", label: "Purple", hex: "#9333ea", symbol: "star" },
  orange: { colour: "orange", label: "Orange", hex: "#f97316", symbol: "hexagon" },
  pink: { colour: "pink", label: "Pink", hex: "#ec4899", symbol: "heart" },
  teal: { colour: "teal", label: "Teal", hex: "#14b8a6", symbol: "cross" },
};
