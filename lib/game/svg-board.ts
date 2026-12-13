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
  slots: Point[];
}

export interface BoardGeometry {
  houseCount: number;
  viewBoxSize: number;
  center: Point;
  trackCells: TrackCellGeom[];
  columnCells: ColumnCellGeom[];
  ghars: GharGeom[];
}

/**
 * Generates radial SVG coordinates for any N-house board (4..8).
 * Each arm h points outward at -90deg + h * (360 / N).
 */
export function buildBoardGeometry(houseCount: number): BoardGeometry {
  const viewBoxSize = 1000;
  const center: Point = { x: 500, y: 500 };
  const safe = safeSquares(houseCount);

  // Scale cell size cleanly so 4..8 arms never overlap near the inner ring
  const cellSize = houseCount <= 4 ? 46 : houseCount <= 6 ? 34 : 26;
  const laneSpacing = cellSize;
  const innerRadius =
    houseCount <= 4
      ? 110
      : Math.max(125, (laneSpacing * 1.9) / Math.tan(Math.PI / houseCount));
  const stepDist = cellSize;

  const armVec = (h: number) => {
    const theta = -Math.PI / 2 + (h * 2 * Math.PI) / houseCount;
    return {
      angleDeg: (theta * 180) / Math.PI + 90,
      ux: Math.cos(theta),
      uy: Math.sin(theta),
      // Clockwise perpendicular in screen coordinates
      px: -Math.sin(theta),
      py: Math.cos(theta),
    };
  };

  // Helper: position on arm h at outward slot (0 = innermost, 5 = outermost) and lane (-1 left, 0 center, +1 right)
  const armPoint = (h: number, slotFromInner: number, lane: -1 | 0 | 1): Point => {
    const v = armVec(h);
    const r = innerRadius + slotFromInner * stepDist;
    const lat = lane * laneSpacing;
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
      });
    }

    // 11: outer tip center of arm nextH (slot 5, lane 0)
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
    });
  }

  const columnCells: ColumnCellGeom[] = [];
  for (let h = 0; h < houseCount; h += 1) {
    const v = armVec(h);
    for (let step = 0; step < 5; step += 1) {
      // step 0 (progress 13N-1) is slot 4 (just inside outer tip 5); step 4 is slot 0 (nearest Goal)
      const pt = armPoint(h, 4 - step, 0);
      columnCells.push({
        houseIndex: h,
        step,
        progress: h === 0 ? houseCount * SQUARES_PER_HOUSE - 1 + step : houseCount * SQUARES_PER_HOUSE - 1 + step,
        x: pt.x,
        y: pt.y,
        size: cellSize,
        angleDeg: v.angleDeg,
      });
    }
  }

  // Ghar boxes sit neatly in the outer wedge clockwise from each house's start arm
  const ghars: GharGeom[] = [];
  const gharRadius = innerRadius + 4.3 * stepDist;
  const slotOffset = houseCount <= 4 ? 32 : houseCount <= 6 ? 22 : 16;
  for (let h = 0; h < houseCount; h += 1) {
    const midTheta =
      -Math.PI / 2 + ((h + 0.5) * 2 * Math.PI) / houseCount;
    const gx = center.x + Math.cos(midTheta) * gharRadius;
    const gy = center.y + Math.sin(midTheta) * gharRadius;
    ghars.push({
      houseIndex: h,
      center: { x: gx, y: gy },
      slots: [
        { x: gx - slotOffset, y: gy - slotOffset },
        { x: gx + slotOffset, y: gy - slotOffset },
        { x: gx - slotOffset, y: gy + slotOffset },
        { x: gx + slotOffset, y: gy + slotOffset },
      ],
    });
  }

  return {
    houseCount,
    viewBoxSize,
    center,
    trackCells,
    columnCells,
    ghars,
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
    const theta = -Math.PI / 2 + (houseIndex * 2 * Math.PI) / geom.houseCount;
    const offset = 28;
    return {
      x: geom.center.x + Math.cos(theta) * offset + ((tokenId % 2) - 0.5) * 14,
      y:
        geom.center.y +
        Math.sin(theta) * offset +
        (Math.floor(tokenId / 2) - 0.5) * 14,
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
