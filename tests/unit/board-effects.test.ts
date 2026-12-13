import { describe, expect, it } from "vitest";
import { buildBoardEffectsForEvents } from "@/components/animations/BoardEffects";
import { createInitialState } from "@/lib/game";
import { buildBoardGeometry } from "@/lib/game/svg-board";

describe("BoardEffects generator", () => {
  it("picks hammer, cry, or laugh variants on capture between attacker and victim Ghars", () => {
    const geom = buildBoardGeometry(4);
    const state = createInitialState([0, 1], 4, 0);

    const captureEvent = [
      {
        type: "capture" as const,
        seat: 0,
        victims: [{ seat: 1, tokenIds: [0], square: 14 }],
      },
    ];

    const hammer = buildBoardEffectsForEvents(geom, state, captureEvent, () => 0.1)[0]!;
    expect(hammer.kind).toBe("capture_hammer");
    expect(hammer.emoji).toBe("🔨");
    expect(hammer.from).toEqual(geom.ghars[0]!.center);
    expect(hammer.to).toEqual(geom.ghars[2]!.center);

    const cry = buildBoardEffectsForEvents(geom, state, captureEvent, () => 0.5)[0]!;
    expect(cry.kind).toBe("capture_cry");
    expect(cry.emoji).toBe("😭");
    expect(cry.to).toEqual(geom.ghars[2]!.center);

    const laugh = buildBoardEffectsForEvents(geom, state, captureEvent, () => 0.9)[0]!;
    expect(laugh.kind).toBe("capture_laugh");
    expect(laugh.emoji).toBe("😂");
    expect(laugh.secondaryEmoji).toBe("😵‍💫");
    expect(laugh.to).toEqual(geom.ghars[0]!.center);
    expect(laugh.secondaryPoint).toEqual(geom.ghars[2]!.center);
  });

  it("generates board-positioned effects for leave_ghar, enter_column, goal, and win", () => {
    const geom = buildBoardGeometry(5);
    const state = createInitialState([0, 1, 2], 5, 0);

    const events = [
      { type: "leave_ghar" as const, seat: 0, tokenIds: [0], square: 0 },
      { type: "enter_column" as const, seat: 0, tokenIds: [0], progress: 64 },
      { type: "goal" as const, seat: 0, tokenIds: [0] },
      { type: "win" as const, seat: 0, finishOrder: [0, 1, 2], removedOrder: [] },
    ];

    const effects = buildBoardEffectsForEvents(geom, state, events, () => 0.0);
    expect(effects).toHaveLength(4);
    expect(effects.map((e) => e.kind)).toEqual([
      "leave_ghar",
      "enter_column",
      "goal",
      "win",
    ]);
  });
});
