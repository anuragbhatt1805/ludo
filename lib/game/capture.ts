import {
  GHAR_PROGRESS,
  getHouseIndex,
  isSafeTrackSquare,
  toTrackSquare,
} from "./board";
import { CapturedVictim, GameState, MoveMode } from "./types";

export function resolveCaptures(
  state: GameState,
  attackerSeat: number,
  attackerMode: MoveMode,
  attackerNewProgress: number,
): CapturedVictim[] {
  const attackerHouse = getHouseIndex(state, attackerSeat);
  const targetSquare = toTrackSquare(
    attackerHouse,
    attackerNewProgress,
    state.houseCount,
  );

  if (targetSquare === null || isSafeTrackSquare(targetSquare, state.houseCount)) {
    return [];
  }

  const victims: CapturedVictim[] = [];

  for (const [seatKey, tuple] of Object.entries(state.tokens)) {
    const opponentSeat = Number(seatKey);
    if (opponentSeat === attackerSeat) {
      continue;
    }

    const opponentHouse = getHouseIndex(state, opponentSeat);
    const matchingTokenIds: number[] = [];

    for (let id = 0; id < tuple.length; id += 1) {
      const square = toTrackSquare(opponentHouse, tuple[id]!, state.houseCount);
      if (square === targetSquare) {
        matchingTokenIds.push(id);
      }
    }

    if (matchingTokenIds.length === 0) {
      continue;
    }

    const canCapture =
      attackerMode === "single"
        ? matchingTokenIds.length === 1
        : matchingTokenIds.length === 1 || matchingTokenIds.length === 2;

    if (!canCapture) {
      continue;
    }

    for (const id of matchingTokenIds) {
      tuple[id] = GHAR_PROGRESS;
    }

    victims.push({
      seat: opponentSeat,
      tokenIds: matchingTokenIds,
      square: targetSquare,
    });
  }

  return victims;
}
