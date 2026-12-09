/**
 * Line and layout features for similar-image search.
 * Colors are ignored. Search compares saved numbers, not the original file.
 */

import { colorDistance, histogramDistance, colorStamp, type ColorFeature, type ColorRank, type ColorWeights } from "./color-match.ts";
import { toneDistance, type ToneField } from "./tone-match.ts";

export const SHAPE_BINS = 8;
export const SHAPE_EDGE = 64;
export const SHAPE_COARSE_EDGE = 32;
export const SHAPE_FINE_EDGE = 128;
/** Bump when saved shape numbers change, so old rows are rebuilt instead of compared. */
export const SHAPE_VERSION = 4;
const ALPHA_MIN = 16;
const MAG_MIN = 18;
const REGION_MIN_PIXELS = 12;
const REGION_EDGE = 0.08;
const CONTINUITY_NOISE = 8;
const GROUP_RADIUS = 0.22;

export type ShapeGrids = {
  grid2: number[];
  grid4: number[];
};

export type ShapeContinuity = {
  count: number;
  largest: number;
  largeShare: number;
  smallShare: number;
  chain: number;
  groups: number;
};

export type ShapeRegion = {
  cx: number;
  cy: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  spanX: number;
  spanY: number;
  area: number;
  ink: number;
};

export type ShapeFeature = {
  /** Line direction over the whole picture. Eight bins, horizontal first. */
  global: number[];
  /** 2×2 regions, eight bins each. */
  grid2: number[];
  /** 4×4 regions, eight bins each. */
  grid4: number[];
  /** Where the lines gather. 4×4, sums to 1 when any line exists. */
  density: number[];
  /** Null when the picture has almost no lines. */
  region: ShapeRegion | null;
  /** Null when too few lines remain after dropping specks. */
  continuity: ShapeContinuity | null;
  /** 32px layout. Null when the 64px buffer is smaller than 32. */
  coarse: ShapeGrids | null;
  /** 128px layout. Null when the thumbnail is smaller than 128. Never an enlarged 64px image. */
  fine: ShapeGrids | null;
};

export type ShapeParts = {
  direction: number;
  spatial: number;
  density: number;
  region: number | null;
  continuity: number | null;
};

/** Shares before the aspect slice. A missing part is left out and the rest is scaled. */
export const VISUAL_COLOR_SHARE = 0.35;
export const VISUAL_SHAPE_SHARE = 0.5;
export const VISUAL_TONE_SHARE = 0.15;
/** Aspect is 5% of the visual score. Tags, when used, stay outside this and keep 10%. */
export const ASPECT_SHARE = 0.05;
/**
 * Score is 100 * exp(-ASPECT_DECAY * |ln(r1/r2)|).
 * Decay 1 means a 2× ratio gap scores 50, a 4× gap scores 25, and an 8× gap scores 12.5.
 */
export const ASPECT_DECAY = 1;

export type SearchMode = "layout" | "color";

export type VisualShares = { color: number; shape: number; tone: number; aspect: number };

const visualRest = 1 - ASPECT_SHARE;
export const LAYOUT_MIX: VisualShares = {
  color: 0.35 * visualRest,
  shape: 0.5 * visualRest,
  tone: 0.15 * visualRest,
  aspect: ASPECT_SHARE,
};
export const COLOR_MIX: VisualShares = {
  color: 0.55 * visualRest,
  shape: 0.3 * visualRest,
  tone: 0.15 * visualRest,
  aspect: ASPECT_SHARE,
};
export const TAG_SHARE = 0.1;

export function searchMix(mode: SearchMode): VisualShares {
  return mode === "color" ? COLOR_MIX : LAYOUT_MIX;
}

/** 1 is the same tags. Null when either image has no tags. */
export function tagJaccard(left: readonly string[] | null | undefined, right: readonly string[] | null | undefined): number | null {
  const a = new Set((left ?? []).filter((id) => id.length > 0));
  const b = new Set((right ?? []).filter((id) => id.length > 0));
  if (a.size === 0 || b.size === 0) return null;
  let shared = 0;
  for (const id of a) if (b.has(id)) shared += 1;
  const union = a.size + b.size - shared;
  return union === 0 ? null : shared / union;
}

/** Tags take 10% only when both sides have tags. Otherwise the visual distance stands. */
export function blendTag(visual: number, tagsOn: boolean, jaccard: number | null): number {
  if (!tagsOn || jaccard == null) return visual;
  return (1 - TAG_SHARE) * visual + TAG_SHARE * (1 - jaccard);
}

/** Width over height. Null when the size cannot make a ratio. */
export function aspectRatio(width: number, height: number): number | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return width / height;
}

/** 100 when the frames match. Null when either ratio is missing. Direction does not matter. */
export function aspectScore(leftWidth: number, leftHeight: number, rightWidth: number, rightHeight: number): number | null {
  const left = aspectRatio(leftWidth, leftHeight);
  const right = aspectRatio(rightWidth, rightHeight);
  if (left == null || right == null) return null;
  const gap = Math.abs(Math.log(left / right));
  if (!Number.isFinite(gap)) return null;
  return 100 * Math.exp(-ASPECT_DECAY * gap);
}

function aspectPart(score: number | null): number | null {
  return score == null ? null : 1 - score / 100;
}

export function shapeStamp(meta: { byteSize: number; width: number; height: number }): string {
  return `${colorStamp(meta)}:s${SHAPE_VERSION}`;
}

export function emptyShapeFeature(): ShapeFeature {
  return {
    global: Array.from({ length: SHAPE_BINS }, () => 0),
    grid2: Array.from({ length: 4 * SHAPE_BINS }, () => 0),
    grid4: Array.from({ length: 16 * SHAPE_BINS }, () => 0),
    density: Array.from({ length: 16 }, () => 0),
    region: null,
    continuity: null,
    coarse: null,
    fine: null,
  };
}

export function scaledBox(width: number, height: number, edge: number): { width: number; height: number } | null {
  const long = Math.max(width, height);
  if (long < edge) return null;
  const scale = edge / long;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Area average. The 32px view is made from the 64px pixels. Nothing is enlarged. */
export function downsampleRgba(data: ArrayLike<number>, width: number, height: number, targetWidth: number, targetHeight: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(targetWidth * targetHeight * 4);
  for (let y = 0; y < targetHeight; y += 1) {
    const y0 = (y * height) / targetHeight;
    const y1 = ((y + 1) * height) / targetHeight;
    const iy0 = Math.floor(y0);
    const iy1 = Math.min(height, Math.ceil(y1));
    for (let x = 0; x < targetWidth; x += 1) {
      const x0 = (x * width) / targetWidth;
      const x1 = ((x + 1) * width) / targetWidth;
      const ix0 = Math.floor(x0);
      const ix1 = Math.min(width, Math.ceil(x1));
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      let weight = 0;
      for (let iy = iy0; iy < iy1; iy += 1) {
        const yWeight = Math.min(iy + 1, y1) - Math.max(iy, y0);
        if (yWeight <= 0) continue;
        for (let ix = ix0; ix < ix1; ix += 1) {
          const xWeight = Math.min(ix + 1, x1) - Math.max(ix, x0);
          const sample = xWeight * yWeight;
          if (sample <= 0) continue;
          const offset = (iy * width + ix) * 4;
          red += (data[offset] ?? 0) * sample;
          green += (data[offset + 1] ?? 0) * sample;
          blue += (data[offset + 2] ?? 0) * sample;
          alpha += (data[offset + 3] ?? 0) * sample;
          weight += sample;
        }
      }
      const offset = (y * targetWidth + x) * 4;
      const safe = weight || 1;
      out[offset] = red / safe;
      out[offset + 1] = green / safe;
      out[offset + 2] = blue / safe;
      out[offset + 3] = alpha / safe;
    }
  }
  return out;
}

export function shapeGrids(feature: ShapeFeature): ShapeGrids {
  return { grid2: feature.grid2, grid4: feature.grid4 };
}

function cellOf(x: number, y: number, width: number, height: number, grid: number): number {
  const cx = Math.min(grid - 1, Math.floor((x * grid) / width));
  const cy = Math.min(grid - 1, Math.floor((y * grid) / height));
  return cy * grid + cx;
}

function normalizeBins(bins: number[], start: number, count: number): void {
  let sum = 0;
  for (let index = 0; index < count; index += 1) sum += bins[start + index] ?? 0;
  if (sum <= 0) return;
  for (let index = 0; index < count; index += 1) bins[start + index] = (bins[start + index] ?? 0) / sum;
}

/** Unsigned line direction. 0 is a horizontal line, 4 is a vertical line. */
export function shapeFeatureFromRgba(data: ArrayLike<number>, width: number, height: number): ShapeFeature {
  const feature = emptyShapeFeature();
  if (width < 3 || height < 3) return feature;
  const count = width * height;
  const gray = new Float64Array(count);
  const live = new Uint8Array(count);
  for (let index = 0; index < count; index += 1) {
    const offset = index * 4;
    if ((data[offset + 3] ?? 0) < ALPHA_MIN) continue;
    live[index] = 1;
    gray[index] = 0.299 * (data[offset] ?? 0) + 0.587 * (data[offset + 1] ?? 0) + 0.114 * (data[offset + 2] ?? 0);
  }
  const grid2 = Array.from({ length: 4 * SHAPE_BINS }, () => 0);
  const grid4 = Array.from({ length: 16 * SHAPE_BINS }, () => 0);
  const density = Array.from({ length: 16 }, () => 0);
  const global = Array.from({ length: SHAPE_BINS }, () => 0);
  const marks: { x: number; y: number; w: number }[] = [];
  const edge = new Uint8Array(count);
  let edgePixels = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = y * width + x;
      if (!live[index]) continue;
      const gx =
        -gray[index - width - 1]! + gray[index - width + 1]! +
        -2 * gray[index - 1]! + 2 * gray[index + 1]! +
        -gray[index + width - 1]! + gray[index + width + 1]!;
      const gy =
        -gray[index - width - 1]! - 2 * gray[index - width]! - gray[index - width + 1]! +
        gray[index + width - 1]! + 2 * gray[index + width]! + gray[index + width + 1]!;
      const magnitude = Math.hypot(gx, gy);
      if (magnitude < MAG_MIN) continue;
      let line = Math.atan2(gy, gx);
      if (line < 0) line += Math.PI;
      line += Math.PI / 2;
      if (line >= Math.PI) line -= Math.PI;
      const bin = Math.min(SHAPE_BINS - 1, Math.floor((line / Math.PI) * SHAPE_BINS));
      global[bin] += magnitude;
      const at2 = cellOf(x, y, width, height, 2) * SHAPE_BINS + bin;
      const at4 = cellOf(x, y, width, height, 4) * SHAPE_BINS + bin;
      const dense = cellOf(x, y, width, height, 4);
      grid2[at2] += magnitude;
      grid4[at4] += magnitude;
      density[dense] += magnitude;
      marks.push({ x: (x + 0.5) / width, y: (y + 0.5) / height, w: magnitude });
      edge[index] = 1;
      edgePixels += 1;
    }
  }
  normalizeBins(global, 0, SHAPE_BINS);
  for (let cell = 0; cell < 4; cell += 1) normalizeBins(grid2, cell * SHAPE_BINS, SHAPE_BINS);
  for (let cell = 0; cell < 16; cell += 1) normalizeBins(grid4, cell * SHAPE_BINS, SHAPE_BINS);
  const denseSum = density.reduce((sum, value) => sum + value, 0);
  feature.global = global;
  feature.grid2 = grid2;
  feature.grid4 = grid4;
  feature.density = denseSum > 0 ? density.map((value) => value / denseSum) : density;
  feature.region = shapeRegion(marks, edgePixels, (width - 2) * (height - 2));
  feature.continuity = shapeContinuity(edge, width, height);
  return feature;
}

function weightedAt(samples: readonly { p: number; w: number }[], fraction: number): number {
  const total = samples.reduce((sum, item) => sum + item.w, 0);
  if (total <= 0 || samples.length === 0) return 0;
  const target = total * fraction;
  let acc = 0;
  for (const item of samples) {
    acc += item.w;
    if (acc >= target) return item.p;
  }
  return samples[samples.length - 1]?.p ?? 0;
}

/** Centroid and spread from the strong middle of the lines, not one stray pixel. */
export function shapeRegion(marks: readonly { x: number; y: number; w: number }[], edgePixels: number, interior: number): ShapeRegion | null {
  if (edgePixels < REGION_MIN_PIXELS || marks.length < REGION_MIN_PIXELS || interior <= 0) return null;
  const byX = [...marks].sort((a, b) => a.x - b.x || a.y - b.y);
  const byY = [...marks].sort((a, b) => a.y - b.y || a.x - b.x);
  const minX = weightedAt(byX.map((item) => ({ p: item.x, w: item.w })), REGION_EDGE);
  const maxX = weightedAt(byX.map((item) => ({ p: item.x, w: item.w })), 1 - REGION_EDGE);
  const minY = weightedAt(byY.map((item) => ({ p: item.y, w: item.w })), REGION_EDGE);
  const maxY = weightedAt(byY.map((item) => ({ p: item.y, w: item.w })), 1 - REGION_EDGE);
  let weight = 0;
  let sumX = 0;
  let sumY = 0;
  for (const mark of marks) {
    if (mark.x < minX || mark.x > maxX || mark.y < minY || mark.y > maxY) continue;
    weight += mark.w;
    sumX += mark.x * mark.w;
    sumY += mark.y * mark.w;
  }
  if (weight <= 0) return null;
  const spanX = Math.max(0, Math.min(1, maxX - minX));
  const spanY = Math.max(0, Math.min(1, maxY - minY));
  return {
    cx: sumX / weight,
    cy: sumY / weight,
    minX,
    maxX,
    minY,
    maxY,
    spanX,
    spanY,
    area: spanX * spanY,
    ink: edgePixels / interior,
  };
}

const NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Four-connected groups of strong lines. Specks under 8 pixels are ignored. */
export function shapeContinuity(edge: Uint8Array, width: number, height: number): ShapeContinuity | null {
  const label = new Int32Array(width * height);
  const pieces: { size: number; x: number; y: number; length: number }[] = [];
  const stack: number[] = [];
  const diagonal = Math.hypot(width, height) || 1;
  for (let start = 0; start < edge.length; start += 1) {
    if (!edge[start] || label[start]) continue;
    stack.push(start);
    label[start] = pieces.length + 1;
    let size = 0;
    let sumX = 0;
    let sumY = 0;
    let minX = start % width;
    let maxX = minX;
    let minY = Math.floor(start / width);
    let maxY = minY;
    while (stack.length > 0) {
      const index = stack.pop() ?? 0;
      const x = index % width;
      const y = Math.floor(index / width);
      size += 1;
      sumX += (x + 0.5) / width;
      sumY += (y + 0.5) / height;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (const [dx, dy] of NEIGHBORS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (!edge[next] || label[next]) continue;
        label[next] = pieces.length + 1;
        stack.push(next);
      }
    }
    if (size < CONTINUITY_NOISE) continue;
    const length = Math.min(1, Math.hypot(maxX - minX, maxY - minY) / diagonal);
    pieces.push({ size, x: sumX / size, y: sumY / size, length });
  }
  const total = pieces.reduce((sum, piece) => sum + piece.size, 0);
  if (pieces.length === 0 || total < REGION_MIN_PIXELS) return null;
  const largest = Math.max(...pieces.map((piece) => piece.size)) / total;
  let largePixels = 0;
  let smallPixels = 0;
  let chain = 0;
  for (const piece of pieces) {
    const share = piece.size / total;
    if (share >= 0.25) largePixels += piece.size;
    if (share < 0.08) smallPixels += piece.size;
    chain += piece.size * piece.length;
  }
  let clusters = 0;
  const used = pieces.map(() => false);
  const order = pieces.map((_piece, index) => index).sort((a, b) => pieces[b]!.size - pieces[a]!.size);
  for (const index of order) {
    if (used[index]) continue;
    clusters += 1;
    used[index] = true;
    const origin = pieces[index]!;
    for (const other of order) {
      if (used[other]) continue;
      const piece = pieces[other]!;
      if (Math.hypot(origin.x - piece.x, origin.y - piece.y) < GROUP_RADIUS) used[other] = true;
    }
  }
  return {
    count: Math.min(1, Math.max(0, pieces.length - 1) / 8),
    largest,
    largeShare: largePixels / total,
    smallShare: smallPixels / total,
    chain: chain / total,
    groups: pieces.length <= 1 ? 0 : Math.min(1, (clusters - 1) / (pieces.length - 1)),
  };
}

function regionDistance(left: readonly number[], right: readonly number[], cells: number): number {
  let total = 0;
  let used = 0;
  for (let cell = 0; cell < cells; cell += 1) {
    const start = cell * SHAPE_BINS;
    const a = left.slice(start, start + SHAPE_BINS);
    const b = right.slice(start, start + SHAPE_BINS);
    const empty = a.every((value) => value === 0) && b.every((value) => value === 0);
    if (empty) continue;
    used += 1;
    total += histogramDistance(a, b);
  }
  return used === 0 ? 0 : total / used;
}

function regionGap(left: ShapeRegion | null | undefined, right: ShapeRegion | null | undefined): number | null {
  if (!left || !right) return null;
  const place = Math.hypot(left.cx - right.cx, left.cy - right.cy) / Math.SQRT2;
  const span = (Math.abs(left.spanX - right.spanX) + Math.abs(left.spanY - right.spanY)) / 2;
  const area = Math.abs(left.area - right.area);
  const ink = Math.abs(left.ink - right.ink);
  return Math.max(0, Math.min(1, place * 0.4 + span * 0.3 + area * 0.15 + ink * 0.15));
}

function continuityGap(left: ShapeContinuity | null | undefined, right: ShapeContinuity | null | undefined): number | null {
  if (!left || !right) return null;
  const gaps = [
    Math.abs(left.count - right.count),
    Math.abs(left.largest - right.largest),
    Math.abs(left.largeShare - right.largeShare),
    Math.abs(left.smallShare - right.smallShare),
    Math.abs(left.chain - right.chain),
    Math.abs(left.groups - right.groups),
  ];
  return gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
}

function gridSpatial(left: ShapeGrids, right: ShapeGrids): number {
  const near = regionDistance(left.grid2, right.grid2, 4);
  const far = regionDistance(left.grid4, right.grid4, 16);
  return near * 0.45 + far * 0.55;
}

/**
 * Layout only. 32px leads, 64px stays, 128px is a small extra.
 * A scale missing on either image is left out. It is not scored as 0 or 1.
 */
export function scaleSpatial(left: ShapeFeature, right: ShapeFeature): number {
  const parts: { share: number; value: number }[] = [{ share: 0.3, value: gridSpatial(left, right) }];
  if (left.coarse && right.coarse) parts.push({ share: 0.55, value: gridSpatial(left.coarse, right.coarse) });
  if (left.fine && right.fine) parts.push({ share: 0.15, value: gridSpatial(left.fine, right.fine) });
  const weight = parts.reduce((sum, part) => sum + part.share, 0);
  return weight <= 0 ? 0 : parts.reduce((sum, part) => sum + part.share * part.value, 0) / weight;
}

/** Each part is 0 for the same lines and 1 for unlike lines. A part is null when either side has too few lines. */
export function shapeDistance(left: ShapeFeature, right: ShapeFeature): ShapeParts {
  return {
    direction: histogramDistance(left.global, right.global),
    spatial: scaleSpatial(left, right),
    density: histogramDistance(left.density, right.density),
    region: regionGap(left.region, right.region),
    continuity: continuityGap(left.continuity, right.continuity),
  };
}

/** A missing part is left out and the rest are scaled. The part shares themselves stay fixed. */
export function shapeScore(parts: ShapeParts): number {
  const pieces: readonly [number, number | null][] = [
    [0.3, parts.direction],
    [0.25, parts.spatial],
    [0.1, parts.density],
    [0.15, parts.region],
    [0.2, parts.continuity],
  ];
  let weight = 0;
  let sum = 0;
  for (const [share, value] of pieces) {
    if (value == null) continue;
    weight += share;
    sum += share * value;
  }
  return weight <= 0 ? 0 : sum / weight;
}

/**
 * 0 is the same, 1 is unlike.
 * Color keeps its own slider mix. Shape and tone use the fixed shares above.
 * A missing shape or tone is left out and the remaining shares are scaled.
 * Eye and face features are not part of this distance or the rank below.
 */
export function visualDistance(
  colorPart: number,
  parts: ShapeParts | null,
  tonePart: number | null = null,
  shares: VisualShares = LAYOUT_MIX,
  aspectPart: number | null = null,
): number {
  const pieces: { share: number; value: number }[] = [{ share: shares.color, value: colorPart }];
  if (parts) pieces.push({ share: shares.shape, value: shapeScore(parts) });
  if (tonePart != null && Number.isFinite(tonePart)) pieces.push({ share: shares.tone, value: tonePart });
  if (aspectPart != null && Number.isFinite(aspectPart)) pieces.push({ share: shares.aspect, value: aspectPart });
  const weight = pieces.reduce((sum, part) => sum + part.share, 0);
  return weight <= 0 ? colorPart : pieces.reduce((sum, part) => sum + part.share * part.value, 0) / weight;
}

export function rankVisualMatches(
  queryId: string,
  queryColor: ColorFeature,
  queryShape: ShapeFeature | null,
  pool: readonly { id: string; color: ColorFeature; shape: ShapeFeature | null; tone?: ToneField | null; tagIds?: readonly string[]; width?: number; height?: number }[],
  weights: ColorWeights,
  limit: number,
  queryTone: ToneField | null = null,
  mode: SearchMode = "layout",
  tagsOn = false,
  queryTags: readonly string[] = [],
  querySize: { width: number; height: number } | null = null,
): ColorRank[] {
  const shares = searchMix(mode);
  const ranked: ColorRank[] = [];
  for (const item of pool) {
    if (item.id === queryId) continue;
    const colorPart = colorDistance(queryColor, item.color, weights);
    const parts = queryShape && item.shape ? shapeDistance(queryShape, item.shape) : null;
    const frame = querySize ? aspectPart(aspectScore(querySize.width, querySize.height, item.width ?? 0, item.height ?? 0)) : null;
    const visual = visualDistance(colorPart, parts, toneDistance(queryTone, item.tone ?? null), shares, frame);
    const distance = blendTag(visual, tagsOn, tagJaccard(queryTags, item.tagIds));
    const score = Math.max(0, Math.min(1, 1 - distance));
    ranked.push({ id: item.id, score });
  }
  ranked.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  if (!Number.isFinite(limit) || limit <= 0) return ranked;
  return ranked.slice(0, Math.floor(limit));
}
