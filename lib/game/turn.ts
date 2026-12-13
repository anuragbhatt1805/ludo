import {
  GHAR_PROGRESS,
  cloneState,
  getHouseIndex,
  goalProgress,
  isGoal,
  isInGoalColumn,
  toTrackSquare,
} from "./board";
import { resolveCaptures } from "./capture";
import { isSameMove, legalMoves, normalizeMove } from "./moves";
import {
  GameEvent,
  GameState,
  Move,
  RuleError,
  RuleResult,
  TimeoutResult,
  TurnEndReason,
} from "./types";

const MAX_CONSECUTIVE_MISSES = 5;

function getActiveSeatsOrdered(state: GameState): number[] {
  const excluded = new Set([...state.finishOrder, ...state.removedOrder]);
  return Object.keys(state.tokens)
    .map(Number)
    .filter((seat) => !excluded.has(seat))
    .sort((a, b) => getHouseIndex(state, a) - getHouseIndex(state, b));
}

function getNextActiveSeat(state: GameState, currentSeat: number): number | null {
  const active = getActiveSeatsOrdered(state);
  if (active.length <= 1) {
    return null;
  }

  const currentHouse = getHouseIndex(state, currentSeat);
  const next = active.find((seat) => getHouseIndex(state, seat) > currentHouse);
  return next !== undefined ? next : active[0]!;
}

function endTurn(
  state: GameState,
  endedSeat: number,
  reason: TurnEndReason,
  events: GameEvent[],
): void {
  state.sequence = [];
  state.pending = [];
  state.endAfterPending = false;

  const remaining = getActiveSeatsOrdered(state);
  if (remaining.length <= 1) {
    if (remaining.length === 1) {
      state.finishOrder.push(remaining[0]!);
    }
    state.phase = "finished";
    events.push({
      type: "turn_ended",
      seat: endedSeat,
      nextSeat: null,
      reason,
    });
    const winnerSeat = state.finishOrder[0] ?? endedSeat;
    events.push({
      type: "win",
      seat: winnerSeat,
      finishOrder: [...state.finishOrder],
      removedOrder: [...state.removedOrder],
    });
    return;
  }

  const nextSeat = getNextActiveSeat(state, endedSeat)!;
  state.turnSeat = nextSeat;
  state.phase = "rolling";
  events.push({
    type: "turn_ended",
    seat: endedSeat,
    nextSeat,
    reason,
  });
}

export function applyRoll(state: GameState, die: number): RuleResult {
  if (state.phase === "finished") {
    throw new RuleError("GAME_FINISHED", "Game has already finished.");
  }
  if (state.phase !== "rolling") {
    throw new RuleError("NOT_ROLLING", "Cannot roll outside the rolling phase.");
  }
  if (!Number.isInteger(die) || die < 1 || die > 6) {
    throw new RuleError("INVALID_DIE", `Die value must be 1..6, got ${die}.`);
  }

  const next = cloneState(state);
  const events: GameEvent[] = [{ type: "roll", seat: next.turnSeat, die }];
  next.sequence.push(die);

  if (die === 6) {
    if (next.sequence.length === 3) {
      next.sequence = [];
      const keptPending = next.pending.length > 0;
      events.push({
        type: "three_sixes",
        seat: next.turnSeat,
        keptPending,
      });

      if (keptPending) {
        next.endAfterPending = true;
        next.phase = "moving";
        if (legalMoves(next).length === 0) {
          endTurn(next, next.turnSeat, "no_moves", events);
        }
      } else {
        endTurn(next, next.turnSeat, "three_sixes", events);
      }
      return { state: next, events };
    }

    // 1st or 2nd 6: continue rolling
    return { state: next, events };
  }

  // Non-6: append sequence to pending and transition to moving
  next.pending.push(...next.sequence);
  next.sequence = [];
  next.phase = "moving";

  if (legalMoves(next).length === 0) {
    endTurn(next, next.turnSeat, "no_moves", events);
  }

  return { state: next, events };
}

export function applyMove(state: GameState, move: Move): RuleResult {
  if (state.phase === "finished") {
    throw new RuleError("GAME_FINISHED", "Game has already finished.");
  }
  if (state.phase !== "moving") {
    throw new RuleError("NOT_MOVING", "Cannot move outside the moving phase.");
  }

  const normalized = normalizeMove(move);
  const validMoves = legalMoves(state);
  if (!validMoves.some((candidate) => isSameMove(candidate, normalized))) {
    throw new RuleError("ILLEGAL_MOVE", "Move is not legal in the current state.");
  }

  const next = cloneState(state);
  const events: GameEvent[] = [];
  const seat = next.turnSeat;
  const seatTokens = next.tokens[String(seat)]!;

  // Remove one occurrence of the used number from pending
  const numIdx = next.pending.indexOf(normalized.number);
  next.pending.splice(numIdx, 1);

  const fromProgress = seatTokens[normalized.tokenIds[0]!]!;
  const toProgress =
    fromProgress === GHAR_PROGRESS
      ? 0
      : normalized.mode === "single"
        ? fromProgress + normalized.number
        : fromProgress + normalized.number / 2;

  for (const id of normalized.tokenIds) {
    seatTokens[id] = toProgress;
  }

  if (fromProgress === GHAR_PROGRESS) {
    const startSquare = toTrackSquare(
      getHouseIndex(next, seat),
      0,
      next.houseCount,
    )!;
    events.push({
      type: "leave_ghar",
      seat,
      tokenIds: normalized.tokenIds,
      square: startSquare,
    });
  } else {
    events.push({
      type: "move",
      seat,
      tokenIds: normalized.tokenIds,
      number: normalized.number,
      mode: normalized.mode,
      from: fromProgress,
      to: toProgress,
    });
  }

  if (
    !isInGoalColumn(fromProgress, next.houseCount) &&
    isInGoalColumn(toProgress, next.houseCount)
  ) {
    events.push({
      type: "enter_column",
      seat,
      tokenIds: normalized.tokenIds,
      progress: toProgress,
    });
  }

  const reachedGoal = isGoal(toProgress, next.houseCount);
  if (reachedGoal) {
    events.push({
      type: "goal",
      seat,
      tokenIds: normalized.tokenIds,
    });
  }

  const victims = resolveCaptures(next, seat, normalized.mode, toProgress);
  const didCapture = victims.length > 0;
  if (didCapture) {
    events.push({ type: "capture", seat, victims });
  }

  // Check if all 4 tokens reached Goal before granting any Goal bonus roll
  const goal = goalProgress(next.houseCount);
  if (seatTokens.every((pos) => pos === goal)) {
    next.finishOrder.push(seat);
    events.push({
      type: "player_finished",
      seat,
      rank: next.finishOrder.length,
    });
    endTurn(next, seat, "finished", events);
    return { state: next, events };
  }

  if ((didCapture || reachedGoal) && !next.endAfterPending) {
    next.phase = "rolling";
    next.sequence = [];
    events.push({
      type: "bonus_roll",
      seat,
      reason: didCapture ? "capture" : "goal",
    });
    return { state: next, events };
  }

  if (next.pending.length === 0 || legalMoves(next).length === 0) {
    endTurn(
      next,
      seat,
      next.pending.length === 0 ? "done" : "no_moves",
      events,
    );
  }

  return { state: next, events };
}

export function applyTimeout(
  state: GameState,
  currentMissCount: number,
): TimeoutResult {
  if (state.phase === "finished") {
    throw new RuleError("GAME_FINISHED", "Game has already finished.");
  }

  const next = cloneState(state);
  const seat = next.turnSeat;
  const newMissCount = currentMissCount + 1;
  const events: GameEvent[] = [{ type: "timeout", seat, missCount: newMissCount }];

  const removed = newMissCount >= MAX_CONSECUTIVE_MISSES;
  if (removed) {
    next.tokens[String(seat)] = [
      GHAR_PROGRESS,
      GHAR_PROGRESS,
      GHAR_PROGRESS,
      GHAR_PROGRESS,
    ];
    next.removedOrder.push(seat);
    events.push({ type: "player_removed", seat, reason: "timeout" });
  }

  endTurn(next, seat, "timeout", events);
  return { state: next, events, newMissCount, removed };
}
