import { describe, expect, it } from "vitest";
import { buildBoardGeometry, getTokenCoordinates } from "@/lib/game/svg-board";

describe("SVG Board Geometry (4 to 8 houses)", () => {
  it("generates exact track, column, and ghar counts for 4..8 houses", () => {
    for (const n of [4, 5, 6, 7, 8]) {
      const geom = buildBoardGeometry(n);
      expect(geom.trackCells).toHaveLength(13 * n);
      expect(geom.columnCells).toHaveLength(5 * n);
      expect(geom.ghars).toHaveLength(n);
      const safeCount = geom.trackCells.filter((c) => c.isSafe).length;
      expect(safeCount).toBe(2 * n);

      const gharPt = getTokenCoordinates(geom, 0, 0, -1);
      const startPt = getTokenCoordinates(geom, 0, 0, 0);
      const goalPt = getTokenCoordinates(geom, 0, 0, 13 * n + 4);
      expect(gharPt).not.toEqual(startPt);
      expect(startPt).not.toEqual(goalPt);
    }
  });
});
