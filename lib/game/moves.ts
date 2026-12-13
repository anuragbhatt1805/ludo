import { GHAR_PROGRESS, goalProgress } from "./board";
import { GameState, Move } from "./types";

export function legalMoves(state: GameState): Move[] {
  if (state.phase !== "moving") {
    return [];
  }

  const seatTokens = state.tokens[String(state.turnSeat)];
  if (!seatTokens || state.pending.length === 0) {
    return [];
  }

  const goal = goalProgress(state.houseCount);
  const uniqueNumbers = [...new Set(state.pending)];
  const moves: Move[] = [];

  for (const num of uniqueNumbers) {
    // Single-token moves
    for (let id = 0; id < seatTokens.length; id += 1) {
      const progress = seatTokens[id]!;
      if (progress === GHAR_PROGRESS) {
        if (num === 6) {
          moves.push({ tokenIds: [id], number: num, mode: "single" });
        }
        continue;
      }

      if (progress + num <= goal) {
        moves.push({ tokenIds: [id], number: num, mode: "single" });
      }
    }

    // Pair moves (only even numbers, 2+ tokens on the same board square)
    if (num % 2 === 0) {
      const half = num / 2;
      const byProgress = new Map<number, number[]>();
      for (let id = 0; id < seatTokens.length; id += 1) {
        const progress = seatTokens[id]!;
        if (progress >= 0 && progress < goal && progress + half <= goal) {
          const group = byProgress.get(progress) ?? [];
          group.push(id);
          byProgress.set(progress, group);
        }
      }

      for (const group of byProgress.values()) {
        if (group.length < 2) {
          continue;
        }
        for (let i = 0; i < group.length; i += 1) {
          for (let j = i + 1; j < group.length; j += 1) {
            moves.push({
              tokenIds: [group[i]!, group[j]!],
              number: num,
              mode: "pair",
            });
          }
        }
      }
    }
  }

  return moves;
}

export function normalizeMove(move: Move): Move {
  return {
    tokenIds: [...move.tokenIds].sort((a, b) => a - b),
    number: move.number,
    mode: move.mode,
  };
}

export function isSameMove(a: Move, b: Move): boolean {
  const na = normalizeMove(a);
  const nb = normalizeMove(b);
  if (
    na.number !== nb.number ||
    na.mode !== nb.mode ||
    na.tokenIds.length !== nb.tokenIds.length
  ) {
    return false;
  }
  return na.tokenIds.every((id, idx) => id === nb.tokenIds[idx]);
}

/**
 * Returns the sole legal move when only one move choice exists (no ambiguity
 * over token, pair/single mode, or pending number order).
 */
export function findUnambiguousAutoMove(state: GameState): Move | null {
  if (state.phase !== "moving") {
    return null;
  }
  const moves = legalMoves(state);
  return moves.length === 1 ? moves[0]! : null;
}
