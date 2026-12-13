import { describe, expect, it } from "vitest";
import {
  GHAR_PROGRESS,
  computeMovePreview,
  createInitialState,
  goalProgress,
} from "@/lib/game";
import { buildBoardGeometry } from "@/lib/game/svg-board";

describe("computeMovePreview", () => {
  it("detects lone opponent capture at destination without mutating input state", () => {
    const state = createInitialState([0, 1], 4, 0);
    state.phase = "moving";
    state.turnSeat = 0;
    state.pending = [4];
    // On a 2-player 4-house board, seat 1 is opposite at house 2 (+26 track squares).
    // Seat 1 progress 1 is track square 27 (non-safe), matching seat 0 progress 27.
    state.tokens["0"] = [23, GHAR_PROGRESS, GHAR_PROGRESS, GHAR_PROGRESS];
    state.tokens["1"] = [1, GHAR_PROGRESS, GHAR_PROGRESS, GHAR_PROGRESS];

    const geom = buildBoardGeometry(4);
    const preview = computeMovePreview(state, geom, {
      tokenIds: [0],
      number: 4,
      mode: "single",
    });

    expect(preview.toProgress).toBe(27);
    expect(preview.steps).toBe(4);
    expect(preview.captureCount).toBe(1);
    expect(preview.captures[0]?.seat).toBe(1);
    // Input state remains untouched
    expect(state.tokens["1"]?.[0]).toBe(1);
  });

  it("identifies Goal landing and Pair half-distance moves accurately", () => {
    const goal = goalProgress(4);
    const state = createInitialState([0, 1], 4, 0);
    state.phase = "moving";
    state.turnSeat = 0;
    state.pending = [4];
    state.tokens["0"] = [goal - 2, goal - 2, GHAR_PROGRESS, GHAR_PROGRESS];

    const geom = buildBoardGeometry(4);
    const preview = computeMovePreview(state, geom, {
      tokenIds: [0, 1],
      number: 4,
      mode: "pair",
    });

    expect(preview.steps).toBe(2);
    expect(preview.toProgress).toBe(goal);
    expect(preview.isGoalLanding).toBe(true);
    expect(preview.captureCount).toBe(0);
  });
});
