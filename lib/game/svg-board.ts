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
  localPolygon: Point[];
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
  localPolygon: Point[];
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
  goalRadius: number;
  outerRadius: number;
  center: Point;
  boardOutline: Point[];
  trackCells: TrackCellGeom[];
  columnCells: ColumnCellGeom[];
  ghars: GharGeom[];
  goalWedges: GoalWedgeGeom[];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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

interface BoardScaleSpec {
  colWIn: number;
  colWOut: number;
  rOut: number;
  tokenCellSize: number;
}

function getBoardScaleSpec(houseCount: number): BoardScaleSpec {
  switch (houseCount) {
    case 4:
      return { colWIn: 59, colWOut: 59, rOut: 442.5, tokenCellSize: 59 };
    case 5:
      return { colWIn: 36, colWOut: 54, rOut: 458, tokenCellSize: 47 };
    case 6:
      return { colWIn: 32, colWOut: 50, rOut: 458, tokenCellSize: 42 };
    case 7:
      return { colWIn: 28, colWOut: 46, rOut: 458, tokenCellSize: 38 };
    default:
      return { colWIn: 26, colWOut: 44, rOut: 458, tokenCellSize: 35 };
  }
}

/**
 * Generates interlocking radial SVG coordinates for any N-house board (4..8).
 * For N=5..8, arms taper cleanly toward a compact inner Goal polygon so the
 * playable track, safe columns, and Ghars occupy maximum board area with minimal border margin.
 */
export function buildBoardGeometry(houseCount: number): BoardGeometry {
  const viewBoxSize = 1000;
  const center: Point = { x: 500, y: 500 };
  const safe = safeSquares(houseCount);
  const spec = getBoardScaleSpec(houseCount);

  const halfWIn = 1.5 * spec.colWIn;
  const halfWOut = 1.5 * spec.colWOut;
  const rIn = halfWIn / Math.tan(Math.PI / houseCount);
  const rOut = spec.rOut;
  const rowH = (rOut - rIn) / 6;
  const cellSize = spec.tokenCellSize;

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

  // Returns world center + local tapered quad vertices for slot `slotFromInner` (0..5) and `lane` (-1..1)
  const armCellGeom = (
    h: number,
    slotFromInner: number,
    lane: -1 | 0 | 1,
  ): { x: number; y: number; size: number; localPolygon: Point[] } => {
    const v = armVec(h);
    const t0 = slotFromInner / 6;
    const t1 = (slotFromInner + 1) / 6;
    const tMid = (slotFromInner + 0.5) / 6;

    const w0 = lerp(spec.colWIn, spec.colWOut, t0);
    const w1 = lerp(spec.colWIn, spec.colWOut, t1);
    const wMid = lerp(spec.colWIn, spec.colWOut, tMid);

    const r = rIn + (slotFromInner + 0.5) * rowH;
    const lat = lane * wMid;
    const x = center.x + v.ux * r + v.px * lat;
    const y = center.y + v.uy * r + v.py * lat;

    const uL = lane - 0.5;
    const uR = lane + 0.5;
    const localPolygon: Point[] = [
      { x: uL * w0 - lat, y: rowH / 2 },
      { x: uR * w0 - lat, y: rowH / 2 },
      { x: uR * w1 - lat, y: -rowH / 2 },
      { x: uL * w1 - lat, y: -rowH / 2 },
    ];

    return {
      x,
      y,
      size: Math.min(wMid, rowH),
      localPolygon,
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
      const cell = armCellGeom(h, 4 - i, 1);
      trackCells.push({
        square,
        x: cell.x,
        y: cell.y,
        size: cell.size,
        localPolygon: cell.localPolygon,
        angleDeg: vCurr.angleDeg,
        isSafe: safe.has(square),
        startHouse: i === 0 ? h : null,
        arrowHouse: null,
      });
    }

    // 5..10: left lane of arm nextH moving outward (slots 0 up to 5)
    for (let i = 0; i < 6; i += 1) {
      const square = h * SQUARES_PER_HOUSE + 5 + i;
      const cell = armCellGeom(nextH, i, -1);
      trackCells.push({
        square,
        x: cell.x,
        y: cell.y,
        size: cell.size,
        localPolygon: cell.localPolygon,
        angleDeg: vNext.angleDeg,
        isSafe: safe.has(square),
        startHouse: null,
        arrowHouse: null,
      });
    }

    // 11: outer tip center of arm nextH (slot 5, lane 0 — entry arrow into nextH's Goal Column)
    const tipCell = armCellGeom(nextH, 5, 0);
    const sq11 = h * SQUARES_PER_HOUSE + 11;
    trackCells.push({
      square: sq11,
      x: tipCell.x,
      y: tipCell.y,
      size: tipCell.size,
      localPolygon: tipCell.localPolygon,
      angleDeg: vNext.angleDeg,
      isSafe: safe.has(sq11),
      startHouse: null,
      arrowHouse: nextH,
    });

    // 12: outer corner of right lane of arm nextH (slot 5, lane +1)
    const cornerCell = armCellGeom(nextH, 5, 1);
    const sq12 = h * SQUARES_PER_HOUSE + 12;
    trackCells.push({
      square: sq12,
      x: cornerCell.x,
      y: cornerCell.y,
      size: cornerCell.size,
      localPolygon: cornerCell.localPolygon,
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
      const cell = armCellGeom(h, 4 - step, 0);
      columnCells.push({
        houseIndex: h,
        step,
        progress: houseCount * SQUARES_PER_HOUSE - 1 + step,
        x: cell.x,
        y: cell.y,
        size: cell.size,
        localPolygon: cell.localPolygon,
        angleDeg: v.angleDeg,
      });
    }
  }

  // Goal wedges (N triangles meeting cleanly at center)
  const goalWedges: GoalWedgeGeom[] = [];
  for (let h = 0; h < houseCount; h += 1) {
    const v = armVec(h);
    const leftIn: Point = {
      x: center.x + v.ux * rIn - v.px * halfWIn,
      y: center.y + v.uy * rIn - v.py * halfWIn,
    };
    const rightIn: Point = {
      x: center.x + v.ux * rIn + v.px * halfWIn,
      y: center.y + v.uy * rIn + v.py * halfWIn,
    };
    const polygon = [center, leftIn, rightIn];
    const wedgeCenter = lerpPoint(center, lerpPoint(leftIn, rightIn, 0.5), 0.62);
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
      x: center.x + vCurr.ux * rOut - vCurr.px * halfWOut,
      y: center.y + vCurr.uy * rOut - vCurr.py * halfWOut,
    };
    const armRightOut: Point = {
      x: center.x + vCurr.ux * rOut + vCurr.px * halfWOut,
      y: center.y + vCurr.uy * rOut + vCurr.py * halfWOut,
    };
    const nextArmLeftOut: Point = {
      x: center.x + vNext.ux * rOut - vNext.px * halfWOut,
      y: center.y + vNext.uy * rOut - vNext.py * halfWOut,
    };
    const pIn: Point = {
      x: center.x + vCurr.ux * rIn + vCurr.px * halfWIn,
      y: center.y + vCurr.uy * rIn + vCurr.py * halfWIn,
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
          y: isTopHalf ? c.y - 3 * cellSize - 17 : c.y + 3 * cellSize + 17,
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
          x: edgeMid.x + outUx * 18,
          y: edgeMid.y + outUy * 18,
        },
        nameplateAngleDeg: angleDeg,
        nameplateWidth: Math.min(edgeLen * 0.78, 195),
      });
    }
  }

  return {
    houseCount,
    viewBoxSize,
    cellSize,
    goalRadius: rIn,
    outerRadius: rOut,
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
    const spread = geom.houseCount <= 5 ? 8 : 6;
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
