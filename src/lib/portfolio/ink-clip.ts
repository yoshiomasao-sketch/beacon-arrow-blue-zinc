import { lassoSelection, rectSelection, type InkPoint, type InkSelection } from "./ink-select.ts";

export type SheetPoint = { x: number; y: number };

/** Inclusive. A point on the bitmap edge still belongs to the sheet. */
export function pointOnSheet(point: SheetPoint, sheetW: number, sheetH: number): boolean {
  return point.x >= 0 && point.y >= 0 && point.x <= sheetW && point.y <= sheetH;
}

/**
 * Visible part of a segment. Coordinates outside the sheet stay outside;
 * this only reports the overlap and never moves an endpoint onto the edge
 * unless the segment actually crosses that edge.
 */
export function clipSegment(
  from: SheetPoint,
  to: SheetPoint,
  sheetW: number,
  sheetH: number,
): { from: SheetPoint; to: SheetPoint } | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [from.x, sheetW - from.x, from.y, sheetH - from.y];
  for (let i = 0; i < 4; i += 1) {
    const pi = p[i] ?? 0;
    const qi = q[i] ?? 0;
    if (pi === 0) {
      if (qi < 0) return null;
      continue;
    }
    const t = qi / pi;
    if (pi < 0) {
      if (t > t1) return null;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return null;
      if (t < t1) t1 = t;
    }
  }
  return {
    from: { x: from.x + t0 * dx, y: from.y + t0 * dy },
    to: { x: from.x + t1 * dx, y: from.y + t1 * dy },
  };
}

/** Rectangle overlap with the sheet, from the real corners rather than the entry point. */
export function sheetRectSelection(x0: number, y0: number, x1: number, y1: number, sheetW: number, sheetH: number): InkSelection | null {
  const full = rectSelection(x0, y0, x1, y1);
  if (!full || full.kind !== "rect" || sheetW < 1 || sheetH < 1) return null;
  const x = Math.max(0, full.x);
  const y = Math.max(0, full.y);
  const right = Math.min(sheetW, full.x + full.w);
  const bottom = Math.min(sheetH, full.y + full.h);
  if (right - x < 1 || bottom - y < 1) return null;
  return { kind: "rect", x, y, w: right - x, h: bottom - y };
}

function cutEdge(points: readonly SheetPoint[], inside: (point: SheetPoint) => boolean, cross: (from: SheetPoint, to: SheetPoint) => SheetPoint): SheetPoint[] {
  if (points.length === 0) return [];
  const out: SheetPoint[] = [];
  let prev = points[points.length - 1] ?? points[0];
  if (!prev) return [];
  let prevIn = inside(prev);
  for (const curr of points) {
    const currIn = inside(curr);
    if (currIn) {
      if (!prevIn) out.push(cross(prev, curr));
      out.push(curr);
    } else if (prevIn) out.push(cross(prev, curr));
    prev = curr;
    prevIn = currIn;
  }
  return out;
}

function crossX(from: SheetPoint, to: SheetPoint, x: number): SheetPoint {
  const dx = to.x - from.x;
  const t = dx === 0 ? 0 : (x - from.x) / dx;
  return { x, y: from.y + t * (to.y - from.y) };
}

function crossY(from: SheetPoint, to: SheetPoint, y: number): SheetPoint {
  const dy = to.y - from.y;
  const t = dy === 0 ? 0 : (y - from.y) / dy;
  return { x: from.x + t * (to.x - from.x), y };
}

/** Lasso clipped to the sheet. Outside vertices stay in the math so the overlap keeps its real shape. */
export function clipLassoToSheet(points: readonly InkPoint[], sheetW: number, sheetH: number): InkPoint[] {
  if (sheetW < 1 || sheetH < 1) return [];
  let poly = points.map((point) => ({ x: point.x, y: point.y }));
  poly = cutEdge(poly, (point) => point.x >= 0, (from, to) => crossX(from, to, 0));
  poly = cutEdge(poly, (point) => point.x <= sheetW, (from, to) => crossX(from, to, sheetW));
  poly = cutEdge(poly, (point) => point.y >= 0, (from, to) => crossY(from, to, 0));
  poly = cutEdge(poly, (point) => point.y <= sheetH, (from, to) => crossY(from, to, sheetH));
  return poly;
}

export function sheetLassoSelection(points: readonly InkPoint[], sheetW: number, sheetH: number): InkSelection | null {
  return lassoSelection(clipLassoToSheet(points, sheetW, sheetH));
}

/** Stroke bounds of a straight figure. Used to skip a shape that never touches the sheet. */
export function shapeMeetsSheet(x0: number, y0: number, x1: number, y1: number, pad: number, sheetW: number, sheetH: number): boolean {
  const minX = Math.min(x0, x1) - pad;
  const minY = Math.min(y0, y1) - pad;
  const maxX = Math.max(x0, x1) + pad;
  const maxY = Math.max(y0, y1) + pad;
  return maxX >= 0 && maxY >= 0 && minX <= sheetW && minY <= sheetH;
}
