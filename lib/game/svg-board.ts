import {
  GHAR_PROGRESS,
  SQUARES_PER_HOUSE,
  goalProgress,
  isInGoalColumn,
  safeSquares,
  toTrackSquare,
} from "./board";

export interface Point {
  x: number;
  y: number;
}

export interface TrackCellGeom {
  square: number;
  x: number;
  y: number;
  size: number;
  angleDeg: number;
  isSafe: boolean;
  startHouse: number | null;
  arrowHouse: number | null;
}

export interface ColumnCellGeom {
  houseIndex: number;
  step: number; // 0..4
  progress: number;
  x: number;
  y: number;
  size: number;
  angleDeg: number;
}

export interface GharGeom {
  houseIndex: number;
  center: Point;
  outerPolygon: Point[];
  innerPolygon: Point[];
  slots: Point[];
  nameplatePos: Point;
  nameplateAngleDeg: number;
  nameplateWidth: number;
}

export interface GoalWedgeGeom {
  houseIndex: number;
  polygon: Point[];
  center: Point;
}

export interface BoardGeometry {
  houseCount: number;
  viewBoxSize: number;
  cellSize: number;
  center: Point;
  boardOutline: Point[];
  trackCells: TrackCellGeom[];
  columnCells: ColumnCellGeom[];
  ghars: GharGeom[];
  goalWedges: GoalWedgeGeom[];
}

function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function centroid(pts: Point[]): Point {
  const sum = pts.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), {
    x: 0,
    y: 0,
  });
  return { x: sum.x / pts.length, y: sum.y / pts.length };
}

function shrinkPolygon(pts: Point[], ratio: number): Point[] {
  const c = centroid(pts);
  return pts.map((p) => lerpPoint(c, p, ratio));
}

function getCellSize(houseCount: number): number {
  switch (houseCount) {
    case 4:
      return 56;
    case 5:
      return 50;
    case 6:
      return 46;
    case 7:
      return 42;
    default:
      return 39;
  }
}

/**
 * Generates interlocking radial SVG coordinates for any N-house board (4..8).
 * Each 3x6 arm sits flush around an inner regular N-gon so adjacent arms and
 * corner/wedge Ghars form a gapless polygonal board.
 */
export function buildBoardGeometry(houseCount: number): BoardGeometry {
  const viewBoxSize = 1000;
  const center: Point = { x: 500, y: 500 };
  const safe = safeSquares(houseCount);
  const cellSize = getCellSize(houseCount);
  const halfW = 1.5 * cellSize;
  const rIn = halfW / Math.tan(Math.PI / houseCount);
  const rOut = rIn + 6 * cellSize;

  const armVec = (h: number) => {
    const theta = -Math.PI / 2 + (h * 2 * Math.PI) / houseCount;
    return {
      theta,
      angleDeg: (theta * 180) / Math.PI + 90,
      ux: Math.cos(theta),
      uy: Math.sin(theta),
      px: -Math.sin(theta),
      py: Math.cos(theta),
    };
  };

  // Position on arm h at outward slot (0 = innermost, 5 = outermost) and lane (-1 left, 0 center, +1 right)
  const armPoint = (h: number, slotFromInner: number, lane: -1 | 0 | 1): Point => {
    const v = armVec(h);
    const r = rIn + (slotFromInner + 0.5) * cellSize;
    const lat = lane * cellSize;
    return {
      x: center.x + v.ux * r + v.px * lat,
      y: center.y + v.uy * r + v.py * lat,
    };
  };

  const trackCells: TrackCellGeom[] = [];
  for (let h = 0; h < houseCount; h += 1) {
    const nextH = (h + 1) % houseCount;
    const vCurr = armVec(h);
    const vNext = armVec(nextH);

    // 0..4: right lane of arm h moving inward (slots 4 down to 0)
    for (let i = 0; i < 5; i += 1) {
      const square = h * SQUARES_PER_HOUSE + i;
      const pt = armPoint(h, 4 - i, 1);
      trackCells.push({
        square,
        x: pt.x,
        y: pt.y,
        size: cellSize,
        angleDeg: vCurr.angleDeg,
        isSafe: safe.has(square),
        startHouse: i === 0 ? h : null,
        arrowHouse: null,
      });
    }

    // 5..10: left lane of arm nextH moving outward (slots 0 up to 5)
    for (let i = 0; i < 6; i += 1) {
      const square = h * SQUARES_PER_HOUSE + 5 + i;
      const pt = armPoint(nextH, i, -1);
      trackCells.push({
        square,
        x: pt.x,
        y: pt.y,
        size: cellSize,
        angleDeg: vNext.angleDeg,
        isSafe: safe.has(square),
        startHouse: null,
        arrowHouse: null,
      });
    }

    // 11: outer tip center of arm nextH (slot 5, lane 0 — entry arrow into nextH's Goal Column)
    const tipPt = armPoint(nextH, 5, 0);
    const sq11 = h * SQUARES_PER_HOUSE + 11;
    trackCells.push({
      square: sq11,
      x: tipPt.x,
      y: tipPt.y,
      size: cellSize,
      angleDeg: vNext.angleDeg,
      isSafe: safe.has(sq11),
      startHouse: null,
      arrowHouse: nextH,
    });

    // 12: outer corner of right lane of arm nextH (slot 5, lane +1)
    const cornerPt = armPoint(nextH, 5, 1);
    const sq12 = h * SQUARES_PER_HOUSE + 12;
    trackCells.push({
      square: sq12,
      x: cornerPt.x,
      y: cornerPt.y,
      size: cellSize,
      angleDeg: vNext.angleDeg,
      isSafe: safe.has(sq12),
      startHouse: null,
      arrowHouse: null,
    });
  }

  const columnCells: ColumnCellGeom[] = [];
  for (let h = 0; h < houseCount; h += 1) {
    const v = armVec(h);
    for (let step = 0; step < 5; step += 1) {
      const pt = armPoint(h, 4 - step, 0);
      columnCells.push({
        houseIndex: h,
        step,
        progress: houseCount * SQUARES_PER_HOUSE - 1 + step,
        x: pt.x,
        y: pt.y,
        size: cellSize,
        angleDeg: v.angleDeg,
      });
    }
  }

  // Goal wedges (N triangles meeting cleanly at center)
  const goalWedges: GoalWedgeGeom[] = [];
  for (let h = 0; h < houseCount; h += 1) {
    const v = armVec(h);
    const leftIn: Point = {
      x: center.x + v.ux * rIn - v.px * halfW,
      y: center.y + v.uy * rIn - v.py * halfW,
    };
    const rightIn: Point = {
      x: center.x + v.ux * rIn + v.px * halfW,
      y: center.y + v.uy * rIn + v.py * halfW,
    };
    const polygon = [center, leftIn, rightIn];
    const wedgeCenter = lerpPoint(center, lerpPoint(leftIn, rightIn, 0.5), 0.52);
    goalWedges.push({
      houseIndex: h,
      polygon,
      center: wedgeCenter,
    });
  }

  // Interlocking Ghar polygons (square corners for N=4; flush wedges for N=5..8)
  const ghars: GharGeom[] = [];
  const boardOutline: Point[] = [];

  for (let h = 0; h < houseCount; h += 1) {
    const nextH = (h + 1) % houseCount;
    const vCurr = armVec(h);
    const vNext = armVec(nextH);

    const armLeftOut: Point = {
      x: center.x + vCurr.ux * rOut - vCurr.px * halfW,
      y: center.y + vCurr.uy * rOut - vCurr.py * halfW,
    };
    const armRightOut: Point = {
      x: center.x + vCurr.ux * rOut + vCurr.px * halfW,
      y: center.y + vCurr.uy * rOut + vCurr.py * halfW,
    };
    const nextArmLeftOut: Point = {
      x: center.x + vNext.ux * rOut - vNext.px * halfW,
      y: center.y + vNext.uy * rOut - vNext.py * halfW,
    };
    const pIn: Point = {
      x: center.x + vCurr.ux * rIn + vCurr.px * halfW,
      y: center.y + vCurr.uy * rIn + vCurr.py * halfW,
    };

    if (houseCount === 4) {
      const pCorner: Point = {
        x: armRightOut.x + (nextArmLeftOut.x - pIn.x),
        y: armRightOut.y + (nextArmLeftOut.y - pIn.y),
      };
      const outerPolygon = [pIn, armRightOut, pCorner, nextArmLeftOut];
      const innerPolygon = shrinkPolygon(outerPolygon, 0.66);
      const c = centroid(outerPolygon);
      const slotOffset = cellSize * 1.1;
      const slots: Point[] = [
        { x: c.x - slotOffset, y: c.y - slotOffset },
        { x: c.x + slotOffset, y: c.y - slotOffset },
        { x: c.x - slotOffset, y: c.y + slotOffset },
        { x: c.x + slotOffset, y: c.y + slotOffset },
      ];

      boardOutline.push(pCorner);
      const isTopHalf = c.y < center.y;
      ghars.push({
        houseIndex: h,
        center: c,
        outerPolygon,
        innerPolygon,
        slots,
        nameplatePos: {
          x: c.x,
          y: isTopHalf ? c.y - 3 * cellSize - 18 : c.y + 3 * cellSize + 18,
        },
        nameplateAngleDeg: 0,
        nameplateWidth: 4.4 * cellSize,
      });
    } else {
      const outerPolygon = [pIn, armRightOut, nextArmLeftOut];
      const innerPolygon = shrinkPolygon(outerPolygon, 0.68);
      const c = centroid(outerPolygon);

      // Barycentric 1-1-2 formation inside inner wedge triangle
      const bPt = (wIn: number, wA: number, wB: number): Point => ({
        x: pIn.x * wIn + armRightOut.x * wA + nextArmLeftOut.x * wB,
        y: pIn.y * wIn + armRightOut.y * wA + nextArmLeftOut.y * wB,
      });
      const slots: Point[] = [
        bPt(0.52, 0.24, 0.24),
        bPt(0.32, 0.34, 0.34),
        bPt(0.20, 0.54, 0.26),
        bPt(0.20, 0.26, 0.54),
      ];

      boardOutline.push(armLeftOut, armRightOut);

      const edgeMid = lerpPoint(armRightOut, nextArmLeftOut, 0.5);
      const outDirLen = Math.hypot(edgeMid.x - center.x, edgeMid.y - center.y) || 1;
      const outUx = (edgeMid.x - center.x) / outDirLen;
      const outUy = (edgeMid.y - center.y) / outDirLen;
      const edgeLen = Math.hypot(
        nextArmLeftOut.x - armRightOut.x,
        nextArmLeftOut.y - armRightOut.y,
      );
      let angleDeg =
        (Math.atan2(
          nextArmLeftOut.y - armRightOut.y,
          nextArmLeftOut.x - armRightOut.x,
        ) *
          180) /
        Math.PI;
      // Keep nameplate text upright
      if (angleDeg > 90 || angleDeg < -90) {
        angleDeg += 180;
      }

      ghars.push({
        houseIndex: h,
        center: c,
        outerPolygon,
        innerPolygon,
        slots,
        nameplatePos: {
          x: edgeMid.x + outUx * 20,
          y: edgeMid.y + outUy * 20,
        },
        nameplateAngleDeg: angleDeg,
        nameplateWidth: Math.min(edgeLen * 0.78, 175),
      });
    }
  }

  return {
    houseCount,
    viewBoxSize,
    cellSize,
    center,
    boardOutline,
    trackCells,
    columnCells,
    ghars,
    goalWedges,
  };
}

export function getTokenCoordinates(
  geom: BoardGeometry,
  houseIndex: number,
  tokenId: number,
  progress: number,
): Point {
  if (progress === GHAR_PROGRESS) {
    const ghar = geom.ghars[houseIndex];
    return ghar?.slots[tokenId] ?? geom.center;
  }

  const goal = goalProgress(geom.houseCount);
  if (progress === goal) {
    const wedge = geom.goalWedges[houseIndex];
    const base = wedge?.center ?? geom.center;
    const spread = geom.houseCount <= 5 ? 9 : 7;
    return {
      x: base.x + ((tokenId % 2) - 0.5) * spread,
      y: base.y + (Math.floor(tokenId / 2) - 0.5) * spread,
    };
  }

  if (isInGoalColumn(progress, geom.houseCount)) {
    const step = progress - (geom.houseCount * SQUARES_PER_HOUSE - 1);
    const cell = geom.columnCells.find(
      (c) => c.houseIndex === houseIndex && c.step === step,
    );
    return cell ? { x: cell.x, y: cell.y } : geom.center;
  }

  const trackSq = toTrackSquare(houseIndex, progress, geom.houseCount);
  if (trackSq !== null) {
    const cell = geom.trackCells.find((c) => c.square === trackSq);
    if (cell) {
      return { x: cell.x, y: cell.y };
    }
  }

  return geom.center;
}

/**
 * Returns square-by-square SVG points from `fromProgress` to `toProgress` (inclusive).
 */
export function getTokenPath(
  geom: BoardGeometry,
  houseIndex: number,
  tokenId: number,
  fromProgress: number,
  toProgress: number,
): Point[] {
  if (fromProgress === GHAR_PROGRESS && toProgress >= 0) {
    const startPt = getTokenCoordinates(geom, houseIndex, tokenId, 0);
    const gharPt = getTokenCoordinates(geom, houseIndex, tokenId, GHAR_PROGRESS);
    const pts: Point[] = [gharPt, startPt];
    for (let p = 1; p <= toProgress; p += 1) {
      pts.push(getTokenCoordinates(geom, houseIndex, tokenId, p));
    }
    return pts;
  }

  if (toProgress < fromProgress) {
    return [getTokenCoordinates(geom, houseIndex, tokenId, toProgress)];
  }

  const pts: Point[] = [];
  for (let p = fromProgress; p <= toProgress; p += 1) {
    pts.push(getTokenCoordinates(geom, houseIndex, tokenId, p));
  }
  return pts;
}

/**
 * Returns reverse-track SVG points from a captured token's progress back to Start Square and Ghar.
 */
export function getCaptureBacktrackPath(
  geom: BoardGeometry,
  houseIndex: number,
  tokenId: number,
  fromProgress: number,
): Point[] {
  const gharPt = getTokenCoordinates(geom, houseIndex, tokenId, GHAR_PROGRESS);
  if (fromProgress < 0) {
    return [gharPt];
  }

  const pts: Point[] = [];
  for (let p = fromProgress; p >= 0; p -= 1) {
    pts.push(getTokenCoordinates(geom, houseIndex, tokenId, p));
  }
  pts.push(gharPt);
  return pts;
}
