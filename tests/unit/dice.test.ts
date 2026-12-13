import { describe, expect, it } from "vitest";
import { rollDie } from "@/lib/server/dice";

describe("Server rollDie helper", () => {
  it("always returns integers in 1..6 with balanced uniform distribution", () => {
    const counts = new Map<number, number>([
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [5, 0],
      [6, 0],
    ]);

    const trials = 6000;
    for (let i = 0; i < trials; i += 1) {
      const value = rollDie();
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }

    // Expected ~1000 per face; ensure no face is starved or heavily skewed
    for (let face = 1; face <= 6; face += 1) {
      const c = counts.get(face)!;
      expect(c).toBeGreaterThan(800);
      expect(c).toBeLessThan(1200);
    }
  });
});
