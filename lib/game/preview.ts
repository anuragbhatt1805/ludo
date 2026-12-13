import { GHAR_PROGRESS, cloneState, getHouseIndex, isGoal } from "./board";
import { resolveCaptures } from "./capture";
import { getTokenCoordinates, type BoardGeometry, type Point } from "./svg-board";
import type { CapturedVictim, GameState, Move } from "./types";

export interface MoveTargetPreview {
  move: Move;
  sourcePoint: Point;
  targetPoint: Point;
  steps: number;
  toProgress: number;
  isGoalLanding: boolean;
  captures: CapturedVictim[];
  captureCount: number;
}

/**
 * Computes source/destination SVG coordinates and any opponent tokens that
 * would be captured by executing `move` in `state`.
 */
export function computeMovePreview(
  state: GameState,
  geom: BoardGeometry,
  move: Move,
): MoveTargetPreview {
  const seat = state.turnSeat;
  const house = getHouseIndex(state, seat);
  const tokenId = move.tokenIds[0] ?? 0;
  const fromProgress = state.tokens[String(seat)]?.[tokenId] ?? GHAR_PROGRESS;

  const toProgress =
    fromProgress === GHAR_PROGRESS
      ? 0
      : move.mode === "pair"
        ? fromProgress + move.number / 2
        : fromProgress + move.number;

  const steps =
    fromProgress === GHAR_PROGRESS
      ? 0
      : move.mode === "pair"
        ? move.number / 2
        : move.number;

  const sourcePoint = getTokenCoordinates(geom, house, tokenId, fromProgress);
  const targetPoint = getTokenCoordinates(geom, house, tokenId, toProgress);
  const isGoalLanding = isGoal(toProgress, state.houseCount);
  const captures =
    fromProgress === GHAR_PROGRESS
      ? []
      : resolveCaptures(cloneState(state), seat, move.mode, toProgress);
  const captureCount = captures.reduce(
    (sum, victim) => sum + victim.tokenIds.length,
    0,
  );

  return {
    move,
    sourcePoint,
    targetPoint,
    steps,
    toProgress,
    isGoalLanding,
    captures,
    captureCount,
  };
}
