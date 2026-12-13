import { describe, expect, it } from "vitest";
import { summarizePlayerTokens } from "@/components/Board";
import { GHAR_PROGRESS, goalProgress } from "@/lib/game";

describe("summarizePlayerTokens", () => {
  it("classifies home, active, safe-column, and goal tokens on a 4-house board", () => {
    const goal = goalProgress(4); // 56
    const summary = summarizePlayerTokens([GHAR_PROGRESS, 12, goal - 2, goal], 4);

    expect(summary.home).toBe(1);
    expect(summary.active).toBe(1);
    expect(summary.safeCol).toBe(1);
    expect(summary.goal).toBe(1);
    expect(summary.stages).toEqual(["home", "active", "safe_col", "goal"]);
  });

  it("defaults missing token tuples to all home and adapts goal thresholds to houseCount", () => {
    const fallback = summarizePlayerTokens(undefined, 6);
    expect(fallback.home).toBe(4);
    expect(fallback.goal).toBe(0);

    const sixGoal = goalProgress(6); // 82
    const sixSummary = summarizePlayerTokens([sixGoal, sixGoal, 77, 0], 6);
    expect(sixSummary.goal).toBe(2);
    expect(sixSummary.safeCol).toBe(1);
    expect(sixSummary.active).toBe(1);
  });
});
