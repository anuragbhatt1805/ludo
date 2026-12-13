export const PLAYER_COLOURS = [
  "red",
  "green",
  "yellow",
  "blue",
  "orange",
  "purple",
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
  contrastHex: string;
  symbol: PlayerSymbol;
}

export const COLOUR_META: Record<PlayerColour, ColourMeta> = {
  red: {
    colour: "red",
    label: "Red",
    hex: "#ef233c",
    contrastHex: "#ffffff",
    symbol: "circle",
  },
  green: {
    colour: "green",
    label: "Green",
    hex: "#16a34a",
    contrastHex: "#ffffff",
    symbol: "square",
  },
  yellow: {
    colour: "yellow",
    label: "Yellow",
    hex: "#facc15",
    contrastHex: "#1e293b",
    symbol: "triangle",
  },
  blue: {
    colour: "blue",
    label: "Blue",
    hex: "#0ea5e9",
    contrastHex: "#ffffff",
    symbol: "diamond",
  },
  orange: {
    colour: "orange",
    label: "Orange",
    hex: "#f97316",
    contrastHex: "#ffffff",
    symbol: "hexagon",
  },
  purple: {
    colour: "purple",
    label: "Purple",
    hex: "#a855f7",
    contrastHex: "#ffffff",
    symbol: "star",
  },
  pink: {
    colour: "pink",
    label: "Pink",
    hex: "#ec4899",
    contrastHex: "#ffffff",
    symbol: "heart",
  },
  teal: {
    colour: "teal",
    label: "Dark Teal",
    hex: "#0f766e",
    contrastHex: "#ffffff",
    symbol: "cross",
  },
};
