import { describe, expect, it } from "vitest";
import {
  applyMove,
  applyRoll,
  applyTimeout,
  columnStartProgress,
  createInitialState,
  findUnambiguousAutoMove,
  goalProgress,
  legalMoves,
  RuleError,
  safeSquares,
  toTrackSquare,
  trackLength,
  validatePlayerAndHouseCount,
} from "@/lib/game";
import type { GameState } from "@/lib/game";

function makeState(overrides: Partial<GameState> = {}): GameState {
  return {
    houseCount: 4,
    turnSeat: 0,
    phase: "rolling",
    sequence: [],
    pending: [],
    endAfterPending: false,
    tokens: {
      "0": [-1, -1, -1, -1],
      "1": [-1, -1, -1, -1],
    },
    houses: { "0": 0, "1": 2 },
    finishOrder: [],
    removedOrder: [],
    ...overrides,
  };
}

describe("Ludo Rule Engine (R01-R25)", () => {
  it("R01: All in Ghar, roll 3 -> turn passes", () => {
    const s0 = makeState();
    const { state: s1, events } = applyRoll(s0, 3);
    expect(s1.turnSeat).toBe(1);
    expect(s1.phase).toBe("rolling");
    expect(s1.pending).toEqual([]);
    expect(s1.sequence).toEqual([]);
    expect(events.some((e) => e.type === "turn_ended" && e.reason === "no_moves")).toBe(true);
  });

  it("R02: Roll 6 then 4 -> both numbers pending", () => {
    const s0 = makeState();
    const { state: s1 } = applyRoll(s0, 6);
    expect(s1.phase).toBe("rolling");
    expect(s1.sequence).toEqual([6]);

    const { state: s2 } = applyRoll(s1, 4);
    expect(s2.phase).toBe("moving");
    expect(s2.sequence).toEqual([]);
    expect(s2.pending).toEqual([6, 4]);
  });

  it("R03: Leave Ghar with 6, move 4 -> token at progress 4", () => {
    const s0 = makeState({
      phase: "moving",
      pending: [6, 4],
    });
    const { state: s1 } = applyMove(s0, { tokenIds: [0], number: 6, mode: "single" });
    expect(s1.tokens["0"]![0]).toBe(0);
    expect(s1.pending).toEqual([4]);

    const { state: s2 } = applyMove(s1, { tokenIds: [0], number: 4, mode: "single" });
    expect(s2.tokens["0"]![0]).toBe(4);
    expect(s2.turnSeat).toBe(1);
    expect(s2.phase).toBe("rolling");
  });

  it("R04: Roll 6, 6, 6 -> turn lost, no movement", () => {
    const s0 = makeState({
      tokens: {
        "0": [4, -1, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    const { state: s1 } = applyRoll(s0, 6);
    const { state: s2 } = applyRoll(s1, 6);
    const { state: s3, events } = applyRoll(s2, 6);

    expect(s3.turnSeat).toBe(1);
    expect(s3.phase).toBe("rolling");
    expect(s3.sequence).toEqual([]);
    expect(s3.pending).toEqual([]);
    expect(s3.tokens["0"]![0]).toBe(4);
    expect(events.some((e) => e.type === "three_sixes" && !e.keptPending)).toBe(true);
  });

  it("R05: Capture, then three 6s -> kept numbers usable, then turn passes (no new bonus roll)", () => {
    // Seat 0 (house 0) captures seat 1 (house 2, progress 1 = track square 27, unsafe) at progress 27
    // Keep 6 and 5 pending during capture -> bonus roll -> roll 6, 6, 6
    const s0 = makeState({
      phase: "moving",
      pending: [3, 6, 5],
      tokens: {
        "0": [24, 0, -1, -1],
        "1": [1, -1, -1, -1],
      },
    });
    const { state: s1 } = applyMove(s0, { tokenIds: [0], number: 3, mode: "single" });
    expect(s1.phase).toBe("rolling");
    expect(s1.pending).toEqual([6, 5]);
    expect(s1.tokens["1"]![0]).toBe(-1);

    const { state: s2 } = applyRoll(s1, 6);
    const { state: s3 } = applyRoll(s2, 6);
    const { state: s4 } = applyRoll(s3, 6);

    expect(s4.turnSeat).toBe(0);
    expect(s4.phase).toBe("moving");
    expect(s4.endAfterPending).toBe(true);
    expect(s4.pending).toEqual([6, 5]);

    // Put an opponent token at progress 6 for seat 0 to verify kept capture doesn't grant another roll
    const s4WithVictim = makeState({
      ...s4,
      tokens: {
        "0": [26, 0, -1, -1],
        "1": [6, -1, -1, -1], // house 2 progress 6 = square 32; seat 0 progress 6 = square 6
      },
    });
    // Actually place victim at square 6 -> house 2 progress 32 (2*13 + 32 = 58 % 52 = 6)
    s4WithVictim.tokens["1"]![0] = 32;

    const { state: s5 } = applyMove(s4WithVictim, { tokenIds: [1], number: 6, mode: "single" });
    expect(s5.tokens["1"]![0]).toBe(-1); // captured
    expect(s5.phase).toBe("moving"); // NO bonus roll because endAfterPending is true
    expect(s5.pending).toEqual([5]);

    const { state: s6 } = applyMove(s5, { tokenIds: [1], number: 5, mode: "single" });
    expect(s6.tokens["1"]![0]).toBe(-1);
    expect(s6.turnSeat).toBe(1);
    expect(s6.endAfterPending).toBe(false);
  });

  it("R06: Keep 6, 5; bonus roll 6, 6, 5 -> pending is [6, 5, 6, 6, 5]", () => {
    const s0 = makeState({
      phase: "moving",
      pending: [2, 6, 5],
      tokens: {
        "0": [25, -1, -1, -1],
        "1": [1, -1, -1, -1], // track square 27 (unsafe)
      },
    });
    const { state: s1 } = applyMove(s0, { tokenIds: [0], number: 2, mode: "single" });
    expect(s1.phase).toBe("rolling");
    expect(s1.pending).toEqual([6, 5]);

    const { state: s2 } = applyRoll(s1, 6);
    const { state: s3 } = applyRoll(s2, 6);
    const { state: s4 } = applyRoll(s3, 5);
    expect(s4.phase).toBe("moving");
    expect(s4.pending).toEqual([6, 5, 6, 6, 5]);
  });

  it("R07: Pair, number 4 -> pair moves 2 or single moves 4", () => {
    const s0 = makeState({
      phase: "moving",
      pending: [4],
      tokens: {
        "0": [10, 10, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    const moves = legalMoves(s0);
    expect(moves).toContainEqual({ tokenIds: [0, 1], number: 4, mode: "pair" });
    expect(moves).toContainEqual({ tokenIds: [0], number: 4, mode: "single" });
    expect(moves).toContainEqual({ tokenIds: [1], number: 4, mode: "single" });

    const { state: afterPair } = applyMove(s0, {
      tokenIds: [0, 1],
      number: 4,
      mode: "pair",
    });
    expect(afterPair.tokens["0"]).toEqual([12, 12, -1, -1]);

    const { state: afterSingle } = applyMove(s0, {
      tokenIds: [0],
      number: 4,
      mode: "single",
    });
    expect(afterSingle.tokens["0"]).toEqual([14, 10, -1, -1]);
  });

  it("R08: Pair, number 5 -> single only", () => {
    const s0 = makeState({
      phase: "moving",
      pending: [5],
      tokens: {
        "0": [10, 10, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    const moves = legalMoves(s0);
    expect(moves.every((m) => m.mode === "single")).toBe(true);
    expect(moves).toHaveLength(2);
  });

  it("R09: Three stacked, number 6 -> one pair or one token moves", () => {
    const s0 = makeState({
      phase: "moving",
      pending: [6],
      tokens: {
        "0": [10, 10, 10, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    const moves = legalMoves(s0);
    expect(moves.some((m) => m.mode === "pair" && m.tokenIds.length === 2)).toBe(true);
    expect(moves.some((m) => m.mode === "single" && m.tokenIds.length === 1)).toBe(true);
    expect(moves.some((m) => m.tokenIds.length > 2)).toBe(false);

    const { state: s1 } = applyMove(s0, { tokenIds: [0, 1], number: 6, mode: "pair" });
    expect(s1.tokens["0"]).toEqual([13, 13, 10, -1]);
  });

  it("R10: Single lands on lone opponent -> captured, bonus roll", () => {
    // Seat 0 house 0 progress 4 = sq 4; Seat 1 house 2 progress 30 = (26+30)%52 = 4
    const s0 = makeState({
      phase: "moving",
      pending: [3],
      tokens: {
        "0": [1, -1, -1, -1],
        "1": [30, -1, -1, -1],
      },
    });
    const { state: s1, events } = applyMove(s0, {
      tokenIds: [0],
      number: 3,
      mode: "single",
    });
    expect(s1.tokens["1"]![0]).toBe(-1);
    expect(s1.phase).toBe("rolling");
    expect(s1.turnSeat).toBe(0);
    expect(events.some((e) => e.type === "capture")).toBe(true);
    expect(events.some((e) => e.type === "bonus_roll" && e.reason === "capture")).toBe(true);
  });

  it("R11: Single lands on pair -> no capture", () => {
    const s0 = makeState({
      phase: "moving",
      pending: [3],
      tokens: {
        "0": [1, -1, -1, -1],
        "1": [30, 30, -1, -1],
      },
    });
    const { state: s1, events } = applyMove(s0, {
      tokenIds: [0],
      number: 3,
      mode: "single",
    });
    expect(s1.tokens["1"]).toEqual([30, 30, -1, -1]);
    expect(s1.turnSeat).toBe(1);
    expect(events.some((e) => e.type === "capture")).toBe(false);
  });

  it("R12: Second single of same colour lands on your pair -> pair stays", () => {
    // Two singles of seat 0 land sequentially on seat 1's pair at square 4
    const s0 = makeState({
      phase: "moving",
      pending: [3, 2],
      tokens: {
        "0": [1, 2, -1, -1],
        "1": [30, 30, -1, -1],
      },
    });
    const { state: s1 } = applyMove(s0, { tokenIds: [0], number: 3, mode: "single" });
    expect(s1.tokens["1"]).toEqual([30, 30, -1, -1]);

    const { state: s2 } = applyMove(s1, { tokenIds: [1], number: 2, mode: "single" });
    expect(s2.tokens["1"]).toEqual([30, 30, -1, -1]);
    expect(s2.tokens["0"]).toEqual([4, 4, -1, -1]);
  });

  it("R13: Pair lands on pair -> captured", () => {
    const s0 = makeState({
      phase: "moving",
      pending: [6],
      tokens: {
        "0": [1, 1, -1, -1],
        "1": [30, 30, -1, -1],
      },
    });
    const { state: s1, events } = applyMove(s0, {
      tokenIds: [0, 1],
      number: 6,
      mode: "pair",
    });
    expect(s1.tokens["0"]).toEqual([4, 4, -1, -1]);
    expect(s1.tokens["1"]).toEqual([-1, -1, -1, -1]);
    expect(s1.phase).toBe("rolling");
    expect(events.some((e) => e.type === "capture")).toBe(true);
  });

  it("R14: Third colour lands on pair plus lone token -> lone token captured only", () => {
    // House 0 progress 4 = sq 4 (lone)
    // House 1 progress 43 = (13+43)%52 = 4 (pair)
    // House 2 progress 30 = (26+30)%52 = 4 (attacker landing from 27 with 3)
    const s0 = makeState({
      turnSeat: 2,
      phase: "moving",
      pending: [3],
      houses: { "0": 0, "1": 1, "2": 2 },
      tokens: {
        "0": [4, -1, -1, -1],
        "1": [43, 43, -1, -1],
        "2": [27, -1, -1, -1],
      },
    });
    const { state: s1 } = applyMove(s0, { tokenIds: [0], number: 3, mode: "single" });
    expect(s1.tokens["0"]).toEqual([-1, -1, -1, -1]); // lone captured
    expect(s1.tokens["1"]).toEqual([43, 43, -1, -1]); // pair stays
    expect(s1.phase).toBe("rolling"); // bonus roll from capturing lone
  });

  it("R15: Land on either safe square type -> no capture", () => {
    // House 0 Start Square = sq 0 (progress 0); House 2 at progress 26 = sq 0
    const sStart = makeState({
      phase: "moving",
      pending: [6],
      tokens: {
        "0": [-1, -1, -1, -1],
        "1": [26, -1, -1, -1],
      },
    });
    const { state: afterStart } = applyMove(sStart, {
      tokenIds: [0],
      number: 6,
      mode: "single",
    });
    expect(afterStart.tokens["1"]![0]).toBe(26);

    // House 0 +8 safe square = sq 8 (progress 8); House 2 at progress 34 = (26+34)%52 = 8
    const sStar = makeState({
      phase: "moving",
      pending: [4],
      tokens: {
        "0": [4, -1, -1, -1],
        "1": [34, -1, -1, -1],
      },
    });
    const { state: afterStar } = applyMove(sStar, {
      tokenIds: [0],
      number: 4,
      mode: "single",
    });
    expect(afterStar.tokens["1"]![0]).toBe(34);
  });

  it("R16: Pass over an opponent -> no capture", () => {
    const s0 = makeState({
      phase: "moving",
      pending: [5],
      tokens: {
        "0": [2, -1, -1, -1],
        "1": [30, -1, -1, -1], // sq 4
      },
    });
    const { state: s1 } = applyMove(s0, { tokenIds: [0], number: 5, mode: "single" });
    expect(s1.tokens["0"]![0]).toBe(7);
    expect(s1.tokens["1"]![0]).toBe(30);
    expect(s1.turnSeat).toBe(1);
  });

  it("R17: 3 from Goal, number 4 -> not allowed", () => {
    const goal = goalProgress(4); // 56
    const s0 = makeState({
      phase: "moving",
      pending: [4],
      tokens: {
        "0": [goal - 3, -1, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    expect(legalMoves(s0)).toEqual([]);
    expect(() =>
      applyMove(s0, { tokenIds: [0], number: 4, mode: "single" }),
    ).toThrow(RuleError);
  });

  it("R18: Exact number to Goal -> Goal and bonus roll", () => {
    const goal = goalProgress(4);
    const s0 = makeState({
      phase: "moving",
      pending: [3],
      tokens: {
        "0": [goal - 3, 10, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    const { state: s1, events } = applyMove(s0, {
      tokenIds: [0],
      number: 3,
      mode: "single",
    });
    expect(s1.tokens["0"]![0]).toBe(goal);
    expect(s1.phase).toBe("rolling");
    expect(events.some((e) => e.type === "goal")).toBe(true);
    expect(events.some((e) => e.type === "bonus_roll" && e.reason === "goal")).toBe(true);
  });

  it("R19: Pair with exact half number -> both reach Goal", () => {
    const goal = goalProgress(4);
    const s0 = makeState({
      phase: "moving",
      pending: [6],
      tokens: {
        "0": [goal - 3, goal - 3, 0, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    const { state: s1 } = applyMove(s0, {
      tokenIds: [0, 1],
      number: 6,
      mode: "pair",
    });
    expect(s1.tokens["0"]![0]).toBe(goal);
    expect(s1.tokens["0"]![1]).toBe(goal);
    expect(s1.phase).toBe("rolling");
  });

  it("R20: Enter own column -> path correct, opponents never enter", () => {
    const colStart = columnStartProgress(4); // 51
    expect(colStart).toBe(51);
    // House 0 enters its own column at progress 51 -> no shared track square
    expect(toTrackSquare(0, 50, 4)).toBe(50);
    expect(toTrackSquare(0, 51, 4)).toBeNull();
    // Opponent house 1 passes square 51 on shared track at progress 38 -> (13+38)%52 = 51
    expect(toTrackSquare(1, 38, 4)).toBe(51);

    const s0 = makeState({
      phase: "moving",
      pending: [3],
      tokens: {
        "0": [49, -1, -1, -1],
        "1": [38, -1, -1, -1], // on shared square 51
      },
    });
    const { state: s1, events } = applyMove(s0, {
      tokenIds: [0],
      number: 3,
      mode: "single",
    });
    expect(s1.tokens["0"]![0]).toBe(52);
    expect(s1.tokens["1"]![0]).toBe(38); // untouched
    expect(events.some((e) => e.type === "enter_column")).toBe(true);
  });

  it("R21: No usable number -> turn passes", () => {
    const goal = goalProgress(4);
    const s0 = makeState({
      phase: "moving",
      pending: [5],
      tokens: {
        "0": [goal - 2, -1, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    const { state: s1 } = applyMove(
      { ...s0, pending: [2, 5], tokens: { ...s0.tokens, "0": [goal - 4, -1, -1, -1] } },
      { tokenIds: [0], number: 2, mode: "single" },
    );
    // 2 moves token to goal - 2; remaining 5 is unusable -> turn passes
    expect(s1.turnSeat).toBe(1);
    expect(s1.pending).toEqual([]);
  });

  it("R22: Fourth token reaches Goal -> player placed, seat skipped", () => {
    const goal = goalProgress(4);
    const s0 = makeState({
      phase: "moving",
      pending: [1],
      houses: { "0": 0, "1": 1, "2": 2 },
      tokens: {
        "0": [goal, goal, goal, goal - 1],
        "1": [0, -1, -1, -1],
        "2": [0, -1, -1, -1],
      },
    });
    const { state: s1, events } = applyMove(s0, {
      tokenIds: [3],
      number: 1,
      mode: "single",
    });
    expect(s1.finishOrder).toEqual([0]);
    expect(s1.phase).toBe("rolling"); // game continues with 2 active players
    expect(s1.turnSeat).toBe(1);
    expect(events.some((e) => e.type === "player_finished" && e.seat === 0 && e.rank === 1)).toBe(true);
    expect(events.some((e) => e.type === "bonus_roll")).toBe(false);

    // Seat 1 finishes turn -> seat 2 -> seat 1 (skips seat 0)
    const { state: s2 } = applyRoll(s1, 3); // only token at 0 can move
    const { state: s3 } = applyMove(s2, { tokenIds: [0], number: 3, mode: "single" });
    expect(s3.turnSeat).toBe(2);
    const { state: s4 } = applyRoll(s3, 3);
    const { state: s5 } = applyMove(s4, { tokenIds: [0], number: 3, mode: "single" });
    expect(s5.turnSeat).toBe(1);
  });

  it("R23: One active player left -> game ends", () => {
    const goal = goalProgress(4);
    const s0 = makeState({
      phase: "moving",
      pending: [1],
      tokens: {
        "0": [goal, goal, goal, goal - 1],
        "1": [0, -1, -1, -1],
      },
    });
    const { state: s1, events } = applyMove(s0, {
      tokenIds: [3],
      number: 1,
      mode: "single",
    });
    expect(s1.phase).toBe("finished");
    expect(s1.finishOrder).toEqual([0, 1]);
    expect(events.some((e) => e.type === "win" && e.seat === 0)).toBe(true);
  });

  it("R24: Each house count 4 to 8 -> track length, columns, safe squares correct", () => {
    const expected: Record<number, { track: number; safe: number; colStart: number; goal: number }> = {
      4: { track: 52, safe: 8, colStart: 51, goal: 56 },
      5: { track: 65, safe: 10, colStart: 64, goal: 69 },
      6: { track: 78, safe: 12, colStart: 77, goal: 82 },
      7: { track: 91, safe: 14, colStart: 90, goal: 95 },
      8: { track: 104, safe: 16, colStart: 103, goal: 108 },
    };

    for (const [nStr, exp] of Object.entries(expected)) {
      const n = Number(nStr);
      expect(trackLength(n)).toBe(exp.track);
      expect(safeSquares(n).size).toBe(exp.safe);
      expect(columnStartProgress(n)).toBe(exp.colStart);
      expect(goalProgress(n)).toBe(exp.goal);
    }
  });

  it("R25: Invalid player and house combination -> rejected", () => {
    expect(() => validatePlayerAndHouseCount(1, 4)).toThrow(RuleError);
    expect(() => validatePlayerAndHouseCount(9, 8)).toThrow(RuleError);
    expect(() => validatePlayerAndHouseCount(5, 4)).toThrow(RuleError);
    expect(() => validatePlayerAndHouseCount(2, 3)).toThrow(RuleError);
    expect(() => validatePlayerAndHouseCount(2, 9)).toThrow(RuleError);

    expect(() => createInitialState([0, 1, 2, 3, 4], 4)).toThrow(RuleError);
    expect(() => createInitialState([0, 1], 4)).not.toThrow();
  });

  it("Additional: applyTimeout removes player at 5th miss and ends game if 1 active remains", () => {
    const s0 = createInitialState([0, 1], 4, 0);
    const { state: s1, newMissCount: m1, removed: r1 } = applyTimeout(s0, 3);
    expect(m1).toBe(4);
    expect(r1).toBe(false);
    expect(s1.turnSeat).toBe(1);

    const sAtSeat0 = { ...s1, turnSeat: 0 };
    const { state: s2, newMissCount: m2, removed: r2 } = applyTimeout(sAtSeat0, 4);
    expect(m2).toBe(5);
    expect(r2).toBe(true);
    expect(s2.removedOrder).toEqual([0]);
    expect(s2.finishOrder).toEqual([1]);
    expect(s2.phase).toBe("finished");
  });

  it("Additional: findUnambiguousAutoMove returns move only when exactly one move is legal", () => {
    // 3 in Ghar, 1 on track, rolled 4 -> only 1 legal move
    const singleOption = makeState({
      phase: "moving",
      pending: [4],
      tokens: {
        "0": [5, -1, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    expect(findUnambiguousAutoMove(singleOption)).toEqual({
      tokenIds: [0],
      number: 4,
      mode: "single",
    });

    // Pair stacked on track with even number -> choice of pair vs single -> null
    const pairOrSingle = makeState({
      phase: "moving",
      pending: [4],
      tokens: {
        "0": [5, 5, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    expect(findUnambiguousAutoMove(pairOrSingle)).toBeNull();

    // 1 token on track + 3 in Ghar + rolled 6 -> multiple tokens can move -> null
    const sixWithGhar = makeState({
      phase: "moving",
      pending: [6],
      tokens: {
        "0": [5, -1, -1, -1],
        "1": [-1, -1, -1, -1],
      },
    });
    expect(findUnambiguousAutoMove(sixWithGhar)).toBeNull();
  });
});
