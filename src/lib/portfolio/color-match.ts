/**
 * Color likeness for the gallery.
 * Features come from a small RGBA sample. Search compares those numbers only.
 */

export const COLOR_HUE_BINS = 12;
export const COLOR_SAT_BINS = 4;
export const COLOR_VAL_BINS = 4;
export const COLOR_GRID = 3;
const ALPHA_MIN = 16;
const CHROMA_MIN = 0.08;

export type ColorFeature = {
  hue: number[];
  sat: number[];
  val: number[];
  /** Nine cells, five numbers each: hue x, hue y, saturation, value, occupied (0 or 1). */
  grid: number[];
};

export type ColorWeights = {
  hue: number;
  sat: number;
  val: number;
  layout: number;
};

/** Trial mix. Sliders may change it. */
export const COLOR_WEIGHT_DEFAULT: ColorWeights = { hue: 35, sat: 25, val: 25, layout: 15 };

export const COLOR_RESULT_COUNTS = [10, 20, 50, 100, 0] as const;

/** Thumbnails shown while the search dialog is still open. The list count applies only after confirm. */
export const COLOR_PREVIEW_COUNT = 12;

export function colorStamp(meta: { byteSize: number; width: number; height: number }): string {
  return `${meta.byteSize}:${meta.width}:${meta.height}`;
}

export function emptyColorFeature(): ColorFeature {
  return {
    hue: Array.from({ length: COLOR_HUE_BINS }, () => 0),
    sat: Array.from({ length: COLOR_SAT_BINS }, () => 0),
    val: Array.from({ length: COLOR_VAL_BINS }, () => 0),
    grid: Array.from({ length: COLOR_GRID * COLOR_GRID * 5 }, () => 0),
  };
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let hue = 0;
  if (delta > 0) {
    if (max === rn) hue = ((gn - bn) / delta) % 6;
    else if (max === gn) hue = (bn - rn) / delta + 2;
    else hue = (rn - gn) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return { h: hue, s: max === 0 ? 0 : delta / max, v: max };
}

function binIndex(value: number, bins: number): number {
  return Math.max(0, Math.min(bins - 1, Math.floor(value * bins)));
}

/** Build a feature from pixels. Clear pixels are left out of every count. */
export function colorFeatureFromRgba(data: ArrayLike<number>, width: number, height: number): ColorFeature {
  const feature = emptyColorFeature();
  if (width < 1 || height < 1) return feature;
  const hueCount = Array.from({ length: COLOR_HUE_BINS }, () => 0);
  const satCount = Array.from({ length: COLOR_SAT_BINS }, () => 0);
  const valCount = Array.from({ length: COLOR_VAL_BINS }, () => 0);
  const cells = Array.from({ length: COLOR_GRID * COLOR_GRID }, () => ({ hx: 0, hy: 0, sat: 0, val: 0, n: 0, chroma: 0 }));
  let opaque = 0;
  let chromatic = 0;
  const pixels = width * height;
  for (let index = 0; index < pixels; index += 1) {
    const offset = index * 4;
    if ((data[offset + 3] ?? 0) < ALPHA_MIN) continue;
    opaque += 1;
    const { h, s, v } = rgbToHsv(data[offset] ?? 0, data[offset + 1] ?? 0, data[offset + 2] ?? 0);
    satCount[binIndex(s, COLOR_SAT_BINS)] += 1;
    valCount[binIndex(v, COLOR_VAL_BINS)] += 1;
    const x = index % width;
    const y = Math.floor(index / width);
    const cell = cells[Math.min(COLOR_GRID - 1, Math.floor(y * COLOR_GRID / height)) * COLOR_GRID + Math.min(COLOR_GRID - 1, Math.floor(x * COLOR_GRID / width))]!;
    cell.n += 1;
    cell.sat += s;
    cell.val += v;
    if (s >= CHROMA_MIN) {
      chromatic += 1;
      hueCount[Math.min(COLOR_HUE_BINS - 1, Math.floor(h / (360 / COLOR_HUE_BINS)))] += 1;
      const rad = (h * Math.PI) / 180;
      cell.hx += Math.cos(rad);
      cell.hy += Math.sin(rad);
      cell.chroma += 1;
    }
  }
  if (opaque < 1) return feature;
  if (chromatic > 0) {
    for (let index = 0; index < COLOR_HUE_BINS; index += 1) feature.hue[index] = hueCount[index]! / chromatic;
  }
  for (let index = 0; index < COLOR_SAT_BINS; index += 1) feature.sat[index] = satCount[index]! / opaque;
  for (let index = 0; index < COLOR_VAL_BINS; index += 1) feature.val[index] = valCount[index]! / opaque;
  cells.forEach((cell, index) => {
    const at = index * 5;
    if (cell.n < 1) return;
    const length = Math.hypot(cell.hx, cell.hy);
    feature.grid[at] = length > 0 ? cell.hx / length : 0;
    feature.grid[at + 1] = length > 0 ? cell.hy / length : 0;
    feature.grid[at + 2] = cell.sat / cell.n;
    feature.grid[at + 3] = cell.val / cell.n;
    feature.grid[at + 4] = 1;
  });
  return feature;
}

export function normalizeColorWeights(weights: ColorWeights): ColorWeights {
  const hue = Math.max(0, weights.hue);
  const sat = Math.max(0, weights.sat);
  const val = Math.max(0, weights.val);
  const layout = Math.max(0, weights.layout);
  const sum = hue + sat + val + layout;
  if (sum <= 0) return { hue: 0.25, sat: 0.25, val: 0.25, layout: 0.25 };
  return { hue: hue / sum, sat: sat / sum, val: val / sum, layout: layout / sum };
}

/** L1 distance of two distributions, scaled to 0–1. A missing histogram is unlike a present one. */
export function histogramDistance(left: readonly number[], right: readonly number[]): number {
  const leftSum = left.reduce((sum, value) => sum + value, 0);
  const rightSum = right.reduce((sum, value) => sum + value, 0);
  if (leftSum <= 0 && rightSum <= 0) return 0;
  if (leftSum <= 0 || rightSum <= 0) return 1;
  let delta = 0;
  const count = Math.max(left.length, right.length);
  for (let index = 0; index < count; index += 1) delta += Math.abs((left[index] ?? 0) - (right[index] ?? 0));
  return Math.min(1, delta / 2);
}

/** Mean of the nine cells. An empty cell against a painted cell counts as a full difference. */
export function layoutDistance(left: ColorFeature, right: ColorFeature): number {
  let total = 0;
  let used = 0;
  for (let cell = 0; cell < COLOR_GRID * COLOR_GRID; cell += 1) {
    const at = cell * 5;
    const leftOn = (left.grid[at + 4] ?? 0) > 0;
    const rightOn = (right.grid[at + 4] ?? 0) > 0;
    if (!leftOn && !rightOn) continue;
    used += 1;
    if (!leftOn || !rightOn) {
      total += 1;
      continue;
    }
    const hue = Math.min(1, 0.5 * (1 - ((left.grid[at] ?? 0) * (right.grid[at] ?? 0) + (left.grid[at + 1] ?? 0) * (right.grid[at + 1] ?? 0))));
    const sat = Math.abs((left.grid[at + 2] ?? 0) - (right.grid[at + 2] ?? 0));
    const val = Math.abs((left.grid[at + 3] ?? 0) - (right.grid[at + 3] ?? 0));
    total += (hue + sat + val) / 3;
  }
  return used === 0 ? 0 : total / used;
}

/** 0 is the same colors, 1 is as far as this mix allows. Each part is already 0–1. */
export function colorDistance(left: ColorFeature, right: ColorFeature, weights: ColorWeights): number {
  const mix = normalizeColorWeights(weights);
  return (
    mix.hue * histogramDistance(left.hue, right.hue) +
    mix.sat * histogramDistance(left.sat, right.sat) +
    mix.val * histogramDistance(left.val, right.val) +
    mix.layout * layoutDistance(left, right)
  );
}

/** 1 is the closest. */
export function colorSimilarity(left: ColorFeature, right: ColorFeature, weights: ColorWeights): number {
  return Math.max(0, Math.min(1, 1 - colorDistance(left, right, weights)));
}

export type ColorRank = { id: string; score: number };

/** Highest score first. The query id is left out. `limit` of 0 keeps every match. */
export function rankColorMatches(
  queryId: string,
  query: ColorFeature,
  pool: readonly { id: string; feature: ColorFeature }[],
  weights: ColorWeights,
  limit: number,
): ColorRank[] {
  const ranked = pool
    .filter((item) => item.id !== queryId)
    .map((item) => ({ id: item.id, score: colorSimilarity(query, item.feature, weights) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  if (!Number.isFinite(limit) || limit <= 0) return ranked;
  return ranked.slice(0, Math.floor(limit));
}

/** The dialog shows only the first matches. A later request must not replace a newer one. */
export function colorPreviewSlice(ranks: readonly ColorRank[], count = COLOR_PREVIEW_COUNT): ColorRank[] {
  if (!Number.isFinite(count) || count <= 0) return [];
  return ranks.slice(0, Math.floor(count));
}

export function acceptColorPreview(request: number, latest: number): boolean {
  return request === latest;
}

/** Gallery cards in rank order. A query id, when given, is pinned first and is not repeated. */
export function galleryFromColorRanks<T extends { id: string }>(
  items: readonly T[],
  ranks: readonly ColorRank[],
  queryId?: string,
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const shown: T[] = [];
  const query = queryId ? byId.get(queryId) : undefined;
  if (query) shown.push(query);
  for (const rank of ranks) {
    if (queryId && rank.id === queryId) continue;
    const item = byId.get(rank.id);
    if (item) shown.push(item);
  }
  return shown;
}

export type ColorViewSnap = {
  folderId: string;
  direction: "asc" | "desc";
  favoritesOnly: boolean;
  activeTagIds: readonly string[];
  hiddenTagIds: readonly string[];
  tagMatch: "all" | "any";
  hiddenFolderIds: readonly string[];
};

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

/** Which saved list settings differ from the snapshot taken when search started. */
export function colorSnapDrift(current: ColorViewSnap, snap: ColorViewSnap): string[] {
  const drift: string[] = [];
  if (current.folderId !== snap.folderId) drift.push("folder");
  if (current.direction !== snap.direction) drift.push("direction");
  if (current.favoritesOnly !== snap.favoritesOnly) drift.push("favorites");
  if (current.tagMatch !== snap.tagMatch) drift.push("tagMatch");
  if (!sameIds(current.activeTagIds, snap.activeTagIds)) drift.push("activeTags");
  if (!sameIds(current.hiddenTagIds, snap.hiddenTagIds)) drift.push("hiddenTags");
  if (!sameIds(current.hiddenFolderIds, snap.hiddenFolderIds)) drift.push("hiddenFolders");
  return drift;
}

export type ColorRowStatus = "ready" | "failed";

export type ColorMatchRow = {
  id: string;
  stamp: string;
  status: ColorRowStatus;
  feature: ColorFeature | null;
};

/** Ids that need a new sample, and rows whose image is gone. */
export function colorIndexPlan(
  items: readonly { id: string; stamp: string }[],
  rows: readonly { id: string; stamp: string; status: ColorRowStatus }[],
): { analyze: string[]; drop: string[] } {
  const live = new Map(items.map((item) => [item.id, item.stamp]));
  const known = new Map(rows.map((row) => [row.id, row]));
  const analyze: string[] = [];
  for (const item of items) {
    const row = known.get(item.id);
    if (!row || row.stamp !== item.stamp || (row.status !== "ready" && row.status !== "failed")) analyze.push(item.id);
  }
  const drop = rows.filter((row) => !live.has(row.id)).map((row) => row.id);
  return { analyze, drop };
}
