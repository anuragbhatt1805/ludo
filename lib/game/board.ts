import { GameState, RuleError, TokenTuple } from "./types";

export const SQUARES_PER_HOUSE = 13;
export const GOAL_COLUMN_LENGTH = 5;
export const MIN_HOUSES = 4;
export const MAX_HOUSES = 8;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const TOKENS_PER_PLAYER = 4;
export const GHAR_PROGRESS = -1;

export function validatePlayerAndHouseCount(
  playerCount: number,
  houseCount: number,
): void {
  if (!Number.isInteger(playerCount) || playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    throw new RuleError(
      "INVALID_SETUP",
      `Player count must be between ${MIN_PLAYERS} and ${MAX_PLAYERS}.`,
    );
  }
  if (!Number.isInteger(houseCount) || houseCount < MIN_HOUSES || houseCount > MAX_HOUSES) {
    throw new RuleError(
      "INVALID_SETUP",
      `House count must be between ${MIN_HOUSES} and ${MAX_HOUSES}.`,
    );
  }
  if (houseCount < playerCount) {
    throw new RuleError(
      "INVALID_SETUP",
      `House count (${houseCount}) cannot be fewer than player count (${playerCount}).`,
    );
  }
}

export function trackLength(houseCount: number): number {
  return SQUARES_PER_HOUSE * houseCount;
}

export function maxTrackProgress(houseCount: number): number {
  return SQUARES_PER_HOUSE * houseCount - 2;
}

export function columnStartProgress(houseCount: number): number {
  return SQUARES_PER_HOUSE * houseCount - 1;
}

export function goalProgress(houseCount: number): number {
  return SQUARES_PER_HOUSE * houseCount + 4;
}

export function isOnTrack(progress: number, houseCount: number): boolean {
  return progress >= 0 && progress <= maxTrackProgress(houseCount);
}

export function isInGoalColumn(progress: number, houseCount: number): boolean {
  return (
    progress >= columnStartProgress(houseCount) &&
    progress < goalProgress(houseCount)
  );
}

export function isGoal(progress: number, houseCount: number): boolean {
  return progress === goalProgress(houseCount);
}

export function getHouseIndex(state: GameState, seat: number): number {
  const mapped = state.houses?.[String(seat)];
  return mapped !== undefined ? mapped : seat;
}

export function toTrackSquare(
  houseIndex: number,
  progress: number,
  houseCount: number,
): number | null {
  if (!isOnTrack(progress, houseCount)) {
    return null;
  }
  return (houseIndex * SQUARES_PER_HOUSE + progress) % trackLength(houseCount);
}

export function safeSquares(houseCount: number): Set<number> {
  const squares = new Set<number>();
  for (let h = 0; h < houseCount; h += 1) {
    squares.add(h * SQUARES_PER_HOUSE);
    squares.add(h * SQUARES_PER_HOUSE + 8);
  }
  return squares;
}

export function isSafeTrackSquare(square: number, houseCount: number): boolean {
  return safeSquares(houseCount).has(square);
}

export function assignHouses(
  seats: number[],
  houseCount: number,
): Record<string, number> {
  const uniqueSeats = [...new Set(seats)].sort((a, b) => a - b);
  validatePlayerAndHouseCount(uniqueSeats.length, houseCount);

  const houses: Record<string, number> = {};
  for (let i = 0; i < uniqueSeats.length; i += 1) {
    const seat = uniqueSeats[i]!;
    houses[String(seat)] = Math.floor((i * houseCount) / uniqueSeats.length);
  }
  return houses;
}

export function createInitialState(
  seats: number[],
  houseCount: number,
  startingSeat?: number,
): GameState {
  const uniqueSeats = [...new Set(seats)].sort((a, b) => a - b);
  const houses = assignHouses(uniqueSeats, houseCount);

  const firstSeat =
    startingSeat !== undefined ? startingSeat : uniqueSeats[0]!;
  if (!uniqueSeats.includes(firstSeat)) {
    throw new RuleError(
      "INVALID_SETUP",
      `Starting seat ${firstSeat} is not in the room.`,
    );
  }

  const tokens: Record<string, TokenTuple> = {};
  for (const seat of uniqueSeats) {
    tokens[String(seat)] = [-1, -1, -1, -1];
  }

  return {
    houseCount,
    turnSeat: firstSeat,
    phase: "rolling",
    sequence: [],
    pending: [],
    endAfterPending: false,
    tokens,
    houses,
    finishOrder: [],
    removedOrder: [],
  };
}

export function cloneState(state: GameState): GameState {
  const tokens: Record<string, TokenTuple> = {};
  for (const [seat, tuple] of Object.entries(state.tokens)) {
    tokens[seat] = [tuple[0], tuple[1], tuple[2], tuple[3]];
  }

  return {
    houseCount: state.houseCount,
    turnSeat: state.turnSeat,
    phase: state.phase,
    sequence: [...state.sequence],
    pending: [...state.pending],
    endAfterPending: state.endAfterPending,
    tokens,
    houses: state.houses ? { ...state.houses } : undefined,
    finishOrder: [...state.finishOrder],
    removedOrder: [...state.removedOrder],
  };
}
