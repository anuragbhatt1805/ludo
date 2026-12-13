import { describe, expect, it } from "vitest";
import {
  buildBoardGeometry,
  getCaptureBacktrackPath,
  getTokenCoordinates,
  getTokenPath,
} from "@/lib/game/svg-board";

describe("SVG Board Geometry (4 to 8 houses)", () => {
  it("generates exact track, column, and ghar counts for 4..8 houses", () => {
    for (const n of [4, 5, 6, 7, 8]) {
      const geom = buildBoardGeometry(n);
      expect(geom.trackCells).toHaveLength(13 * n);
      expect(geom.columnCells).toHaveLength(5 * n);
      expect(geom.ghars).toHaveLength(n);
      expect(geom.goalWedges).toHaveLength(n);
      expect(geom.goalRadius / geom.outerRadius).toBeLessThanOrEqual(0.24);
      for (const pt of geom.boardOutline) {
        expect(pt.x).toBeGreaterThan(0);
        expect(pt.x).toBeLessThan(geom.viewBoxSize);
        expect(pt.y).toBeGreaterThan(0);
        expect(pt.y).toBeLessThan(geom.viewBoxSize);
      }
      const safeCount = geom.trackCells.filter((c) => c.isSafe).length;
      expect(safeCount).toBe(2 * n);

      const gharPt = getTokenCoordinates(geom, 0, 0, -1);
      const startPt = getTokenCoordinates(geom, 0, 0, 0);
      const goalPt = getTokenCoordinates(geom, 0, 0, 13 * n + 4);
      expect(gharPt).not.toEqual(startPt);
      expect(startPt).not.toEqual(goalPt);
    }
  });

  it("builds step-by-step forward paths from Ghar and along the track", () => {
    const geom = buildBoardGeometry(4);

    const leavePath = getTokenPath(geom, 0, 1, -1, 0);
    expect(leavePath).toHaveLength(2);
    expect(leavePath[0]).toEqual(getTokenCoordinates(geom, 0, 1, -1));
    expect(leavePath[1]).toEqual(getTokenCoordinates(geom, 0, 1, 0));

    const movePath = getTokenPath(geom, 0, 0, 4, 9);
    expect(movePath).toHaveLength(6); // 4, 5, 6, 7, 8, 9
    expect(movePath[0]).toEqual(getTokenCoordinates(geom, 0, 0, 4));
    expect(movePath[5]).toEqual(getTokenCoordinates(geom, 0, 0, 9));
  });

  it("builds reverse capture backtrack paths back to Start Square and Ghar", () => {
    const geom = buildBoardGeometry(4);
    const backtrack = getCaptureBacktrackPath(geom, 2, 3, 5);
    // 5, 4, 3, 2, 1, 0, Ghar (-1) => 7 points
    expect(backtrack).toHaveLength(7);
    expect(backtrack[0]).toEqual(getTokenCoordinates(geom, 2, 3, 5));
    expect(backtrack[5]).toEqual(getTokenCoordinates(geom, 2, 3, 0));
    expect(backtrack[6]).toEqual(getTokenCoordinates(geom, 2, 3, -1));
  });
});
