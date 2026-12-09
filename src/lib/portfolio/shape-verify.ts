/**
 * Read-only comparison of saved layout features.
 * Does not write, reanalyze, or change the live search score.
 */

import { scaleSpatial, shapeDistance, shapeStamp, type ShapeFeature } from "./shape-match.ts";

export type FineState = "ready" | "skipped" | "pending" | "failed";

export type ShapeRowLike = {
  stamp: string;
  status: "ready" | "failed";
  feature: ShapeFeature | null;
};

export function fineState(meta: { byteSize: number; width: number; height: number }, row: ShapeRowLike | null | undefined): FineState {
  if (!row || row.stamp !== shapeStamp(meta)) return "pending";
  if (row.status !== "ready" || !row.feature) return "failed";
  return row.feature.fine ? "ready" : "skipped";
}

export function savedShape(meta: { byteSize: number; width: number; height: number }, row: ShapeRowLike | null | undefined): ShapeFeature | null {
  if (!row || row.stamp !== shapeStamp(meta) || row.status !== "ready" || !row.feature) return null;
  if (row.feature.grid2.length === 0 || row.feature.grid4.length === 0) return null;
  return row.feature;
}

function likeness(distance: number): number {
  return Math.max(0, Math.min(1, 1 - distance));
}

function onlyGrids(feature: ShapeFeature, grids: { grid2: number[]; grid4: number[] } | null): ShapeFeature | null {
  if (!grids) return null;
  return { ...feature, grid2: grids.grid2, grid4: grids.grid4, coarse: null, fine: null };
}

/** Higher is more alike. Null means that scale cannot be compared. Mixed matches the live layout score. */
export function layoutScores(query: ShapeFeature, other: ShapeFeature): {
  standard: number;
  coarse: number | null;
  fine: number | null;
  mixed: number;
} {
  const standard = likeness(scaleSpatial({ ...query, coarse: null, fine: null }, { ...other, coarse: null, fine: null }));
  const coarseQuery = onlyGrids(query, query.coarse);
  const coarseOther = onlyGrids(other, other.coarse);
  const fineQuery = onlyGrids(query, query.fine);
  const fineOther = onlyGrids(other, other.fine);
  return {
    standard,
    coarse: coarseQuery && coarseOther ? likeness(scaleSpatial(coarseQuery, coarseOther)) : null,
    fine: fineQuery && fineOther ? likeness(scaleSpatial(fineQuery, fineOther)) : null,
    mixed: likeness(shapeDistance(query, other).spatial),
  };
}

export type VerifyRank = {
  id: string;
  standardRank: number;
  mixedRank: number;
  /** Positive when the mixed rank is better (closer to 1) than the 64px rank. */
  delta: number;
};

/** Unique ranks. Equal scores keep id order, so the same input always ties the same way. */
export function verifyRanks(rows: readonly { id: string; standard: number; mixed: number }[]): VerifyRank[] {
  const byStandard = [...rows].sort((a, b) => b.standard - a.standard || a.id.localeCompare(b.id));
  const byMixed = [...rows].sort((a, b) => b.mixed - a.mixed || a.id.localeCompare(b.id));
  const standardRank = new Map(byStandard.map((row, index) => [row.id, index + 1]));
  const mixedRank = new Map(byMixed.map((row, index) => [row.id, index + 1]));
  return rows.map((row) => {
    const from = standardRank.get(row.id) ?? 0;
    const to = mixedRank.get(row.id) ?? 0;
    return { id: row.id, standardRank: from, mixedRank: to, delta: from - to };
  });
}

/** Indexes of the grid cells that should be drawn. The rest stay out of the DOM. */
export function visibleWindow(count: number, columns: number, scrollTop: number, viewHeight: number, rowHeight: number): { start: number; end: number } {
  const cols = Math.max(1, Math.floor(columns));
  const row = Math.max(1, rowHeight);
  const startRow = Math.max(0, Math.floor(Math.max(0, scrollTop) / row) - 1);
  const rows = Math.max(1, Math.ceil(Math.max(row, viewHeight) / row) + 2);
  return {
    start: Math.min(count, startRow * cols),
    end: Math.min(count, (startRow + rows) * cols),
  };
}
