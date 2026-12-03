/**
 * Dot-pick markers. A marker owns its own selected logical dots and moves only those.
 * The travel comes from `vectorMotion`. The spread across the selection does not use
 * the circular falloff: the trailing dot gets DOT_PICK_TRAIL of that travel, the
 * leading dot gets all of it, and the dots between follow a smoothstep.
 */

import { clampRadius, clampUnit, clampView, markerView } from "./purupuru.ts";
import type { DotShiftOverride } from "./dot-deform.ts";
import {
  VECTOR_KINDS,
  VECTOR_PACES,
  vectorMotion,
  wrapAngle,
  type VectorKind,
  type VectorPace,
} from "./vector-marker.ts";

/** Share of the full travel given to the trailing selected dot. The lead dot gets 1. */
export const DOT_PICK_TRAIL = 0.45;

/** Dot-pick strength is separate from the circular marker's 0.2–2.5 span. */
export const PICK_SPAN_MIN = 0.1;
export const PICK_SPAN_MAX = 0.5;
export const PICK_SPAN_STEP = 0.05;
export const PICK_SPAN_DEFAULT = 0.1;

/**
 * Lead travel at span 1, in logical cells, at the push peak.
 * Span 0.1 is therefore one cell. A smaller pixel shift rounds back to zero.
 */
export const PICK_FULL_CELLS = 10;

/** Logical-dot brush shared by the pen and the eraser. Size 1 is one cell. */
export const PICK_BRUSH_MIN = 1;
export const PICK_BRUSH_MAX = 8;

export const PICK_DIRECTIONS = [
  { label: "右", angle: 0 },
  { label: "下", angle: Math.PI / 2 },
  { label: "左", angle: Math.PI },
  { label: "上", angle: Math.PI * 1.5 },
] as const;

export type PickDirectionLabel = (typeof PICK_DIRECTIONS)[number]["label"];

const PICK_DIRECTION_MARK: Record<PickDirectionLabel, string> = {
  右: "→",
  下: "↓",
  左: "←",
  上: "↑",
};

export type DotPickCell = { x: number; y: number };

/** How a dot-pick marker moves its own cells. Missing means the original push. */
export type PickMotion = "push" | "slide";

export const PICK_MOTIONS: { id: PickMotion; label: string; hint: string; color: string }[] = [
  { id: "push", label: "プッシュ", hint: "押し出し", color: "#C8F54A" },
  { id: "slide", label: "スライド", hint: "まとめて移動", color: "#FF7AD9" },
];

export function pickMotion(marker: { motion?: unknown } | null | undefined): PickMotion {
  return marker?.motion === "slide" ? "slide" : "push";
}

export type DotPickMarker = {
  id: number;
  kind: VectorKind;
  pace: VectorPace;
  u: number;
  v: number;
  radius: number;
  view?: number;
  angle: number;
  span?: number;
  off?: boolean;
  backbeat?: boolean;
  /** Logical cells this marker moves. Other markers keep their own lists. */
  cells: DotPickCell[];
  /**
   * Push squeezes the selection. Slide moves every selected cell by the same
   * amount. Missing means push, so older markers stay on the original path.
   */
  motion?: PickMotion;
  /**
   * Extra motions for these cells only. Empty means the marker's own angle and
   * span are the motion. Several arrows average, they do not stack.
   */
  arrows?: DotPickArrow[];
};

export type DotPickArrow = {
  id: number;
  u: number;
  v: number;
  angle: number;
  span?: number;
};

const KIND_IDS = new Set<string>(VECTOR_KINDS.map((kind) => kind.id));
const PACE_IDS = new Set<string>(VECTOR_PACES.map((pace) => pace.id));

export function pickCellKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** 0 at the trailing edge, 1 at the leading edge. A flat selection is the full travel. */
export function selectionTravel(t: number): number {
  if (!(t > 0)) return DOT_PICK_TRAIL;
  if (t >= 1) return 1;
  const smooth = t * t * (3 - 2 * t);
  return DOT_PICK_TRAIL + (1 - DOT_PICK_TRAIL) * smooth;
}

/** Keeps a saved strength inside the dot-pick range. A missing or invalid value uses the new default. */
export function clampPickSpan(value: number): number {
  if (!Number.isFinite(value)) return PICK_SPAN_DEFAULT;
  const clamped = Math.min(PICK_SPAN_MAX, Math.max(PICK_SPAN_MIN, value));
  return Math.round(clamped * 100) / 100;
}

/** One step of the strength buttons. The result never leaves 0.1–0.5. */
export function stepPickSpan(value: number, direction: -1 | 1): number {
  const current = clampPickSpan(value);
  return clampPickSpan(Math.round((current + direction * PICK_SPAN_STEP) * 100) / 100);
}

/** Nearest cardinal of a stored angle, so the lit direction matches the marker. */
export function pickDirectionLabel(angle: number): PickDirectionLabel {
  const turns = wrapAngle(angle);
  let best: PickDirectionLabel = "右";
  let bestDelta = Infinity;
  for (const direction of PICK_DIRECTIONS) {
    const delta = Math.abs(Math.atan2(Math.sin(turns - direction.angle), Math.cos(turns - direction.angle)));
    if (delta < bestDelta) {
      best = direction.label;
      bestDelta = delta;
    }
  }
  return best;
}

/** Arrow shown beside a marker in the edit list. */
export function pickDirectionMark(angle: number): string {
  return PICK_DIRECTION_MARK[pickDirectionLabel(angle)];
}

/** Square stamp in logical cells. The center is the pointer, clipped to the grid. */
export function brushCells(x: number, y: number, size: number, width: number, height: number): DotPickCell[] {
  const span = clampPickBrush(size);
  const originX = x - Math.floor((span - 1) / 2);
  const originY = y - Math.floor((span - 1) / 2);
  const cells: DotPickCell[] = [];
  for (let dy = 0; dy < span; dy += 1) {
    for (let dx = 0; dx < span; dx += 1) {
      const cx = originX + dx;
      const cy = originY + dy;
      if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
      cells.push({ x: cx, y: cy });
    }
  }
  return cells;
}

export function clampPickBrush(value: number): number {
  if (!Number.isFinite(value)) return PICK_BRUSH_MIN;
  return Math.min(PICK_BRUSH_MAX, Math.max(PICK_BRUSH_MIN, Math.round(value)));
}

/** Inclusive grid line. Fast pen strokes use this so the preview matches the commit. */
export function cellsAlong(x0: number, y0: number, x1: number, y1: number): DotPickCell[] {
  const cells: DotPickCell[] = [];
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (true) {
    cells.push({ x, y });
    if (x === x1 && y === y1) break;
    const doubled = err * 2;
    if (doubled > -dy) {
      err -= dy;
      x += sx;
    }
    if (doubled < dx) {
      err += dx;
      y += sy;
    }
  }
  return cells;
}

export function nextPickId(markers: readonly { id: number }[]): number {
  let max = 0;
  for (const marker of markers) if (marker.id > max) max = marker.id;
  return max + 1;
}

export function createPickMarker(id: number): DotPickMarker {
  return {
    id,
    kind: "push",
    pace: "normal",
    u: 0.5,
    v: 0.5,
    radius: 0.22,
    angle: 0,
    span: PICK_SPAN_DEFAULT,
    cells: [],
  };
}

export function nextPickArrowId(arrows: readonly { id: number }[] | undefined): number {
  let max = 0;
  for (const arrow of arrows ?? []) if (arrow.id > max) max = arrow.id;
  return max + 1;
}

/** A new arrow starts with this marker's direction and strength, and moves only its cells. */
export function createPickArrow(marker: Pick<DotPickMarker, "angle" | "span" | "arrows">, u: number, v: number): DotPickArrow {
  return {
    id: nextPickArrowId(marker.arrows),
    u: clampUnit(u),
    v: clampUnit(v),
    angle: wrapAngle(marker.angle),
    span: clampPickSpan(marker.span ?? PICK_SPAN_DEFAULT),
  };
}

/** Deep copy. Later edits to either marker do not touch the other. */
export function duplicatePickMarker(markers: readonly DotPickMarker[], id: number): DotPickMarker | null {
  const source = markers.find((marker) => marker.id === id);
  if (!source) return null;
  return {
    ...source,
    id: nextPickId(markers),
    cells: source.cells.map((cell) => ({ x: cell.x, y: cell.y })),
    arrows: source.arrows?.map((arrow, index) => ({ ...arrow, id: index + 1 })),
  };
}

function cellList(cells: readonly DotPickCell[]): DotPickCell[] {
  const seen = new Set<string>();
  const out: DotPickCell[] = [];
  for (const cell of cells) {
    if (!cell || !Number.isInteger(cell.x) || !Number.isInteger(cell.y)) continue;
    const key = pickCellKey(cell.x, cell.y);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ x: cell.x, y: cell.y });
  }
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return out;
}

export function withPickCells(marker: DotPickMarker, cells: readonly DotPickCell[], mode: "add" | "erase"): DotPickMarker {
  const map = new Map(marker.cells.map((cell) => [pickCellKey(cell.x, cell.y), cell]));
  for (const cell of cells) {
    if (!Number.isInteger(cell.x) || !Number.isInteger(cell.y)) continue;
    const key = pickCellKey(cell.x, cell.y);
    if (mode === "erase") map.delete(key);
    else map.set(key, { x: cell.x, y: cell.y });
  }
  return { ...marker, cells: cellList([...map.values()]) };
}

/** Opaque logical dots inside the rectangle, inclusive. */
export function cellsInRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  height: number,
  opaque: (x: number, y: number) => boolean,
): DotPickCell[] {
  const left = Math.max(0, Math.min(x0, x1));
  const right = Math.min(width - 1, Math.max(x0, x1));
  const top = Math.max(0, Math.min(y0, y1));
  const bottom = Math.min(height - 1, Math.max(y0, y1));
  if (right < left || bottom < top) return [];
  const out: DotPickCell[] = [];
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) if (opaque(x, y)) out.push({ x, y });
  }
  return out;
}

/** 4-connected opaque cells. A diagonal touch does not count. Clear cells are not entered. */
export function floodPickCells(
  x: number,
  y: number,
  width: number,
  height: number,
  opaque: (x: number, y: number) => boolean,
): DotPickCell[] {
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(width) || !Number.isInteger(height)) return [];
  if (width < 1 || height < 1 || x < 0 || y < 0 || x >= width || y >= height) return [];
  if (!opaque(x, y)) return [];
  const seen = new Uint8Array(width * height);
  const stack = [x, y];
  const out: DotPickCell[] = [];
  while (stack.length > 0) {
    const cy = stack.pop();
    const cx = stack.pop();
    if (cx == null || cy == null || cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
    const index = cy * width + cx;
    if (seen[index]) continue;
    seen[index] = 1;
    if (!opaque(cx, cy)) continue;
    out.push({ x: cx, y: cy });
    stack.push(cx - 1, cy, cx + 1, cy, cx, cy - 1, cx, cy + 1);
  }
  return cellList(out);
}

/** Every opaque cell on the grid. Clear cells stay out. */
export function opaquePickCells(width: number, height: number, opaque: (x: number, y: number) => boolean): DotPickCell[] {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return [];
  const out: DotPickCell[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) if (opaque(x, y)) out.push({ x, y });
  }
  return out;
}

/**
 * Pixel shift for every selected cell of one marker.
 * Push keeps the old spread: the lead gets the full travel and the tail gets DOT_PICK_TRAIL.
 * Slide gives every selected cell that same full travel, so the selection stays rigid.
 * The axis is the marker angle. Holes are not samples.
 */
export function markerCellShifts(
  marker: Pick<DotPickMarker, "kind" | "pace" | "angle" | "span" | "backbeat" | "radius" | "view" | "cells" | "motion">,
  elapsedMs: number,
  imageWidth: number,
  imageHeight: number,
  logicalWidth = 0,
  logicalHeight = 0,
): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  if (!(imageWidth > 0) || !(imageHeight > 0) || marker.cells.length === 0) return out;
  const drawn = marker.radius * markerView({ view: marker.view }) * Math.min(imageWidth, imageHeight);
  const pose = vectorMotion({ ...marker, span: 1 }, elapsedMs, drawn);
  const amplitude = typeof marker.span === "number" && Number.isFinite(marker.span) ? marker.span : 1;
  const gain = pickCellGain(drawn, imageWidth, imageHeight, logicalWidth, logicalHeight);
  const slide = pickMotion(marker) === "slide";
  const angle = wrapAngle(marker.angle);
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  let min = Infinity;
  let max = -Infinity;
  const projections: { key: string; p: number }[] = [];
  for (const cell of marker.cells) {
    const p = cell.x * dirX + cell.y * dirY;
    if (p < min) min = p;
    if (p > max) max = p;
    projections.push({ key: pickCellKey(cell.x, cell.y), p });
  }
  const span = max - min;
  for (const row of projections) {
    const t = span < 1e-6 ? 1 : (row.p - min) / span;
    const scale = slide ? 1 : selectionTravel(t);
    out.set(row.key, { x: pose.x * amplitude * scale * gain.x, y: pose.y * amplitude * scale * gain.y });
  }
  return out;
}

/**
 * One shift per cell. A cell claimed by several markers uses the same rule as
 * `vectorMeshShift`: add the shifts, and divide once the weight passes 1.
 * Each claiming marker weighs 1, so two markers average and do not stack.
 */
export function combinePickShifts(parts: readonly ReadonlyMap<string, { x: number; y: number }>[]): Map<string, { x: number; y: number }> {
  const sums = new Map<string, { x: number; y: number; w: number }>();
  for (const part of parts) {
    for (const [key, shift] of part) {
      const have = sums.get(key);
      if (have) {
        have.x += shift.x;
        have.y += shift.y;
        have.w += 1;
      } else sums.set(key, { x: shift.x, y: shift.y, w: 1 });
    }
  }
  const out = new Map<string, { x: number; y: number }>();
  for (const [key, row] of sums) {
    out.set(key, row.w > 1 ? { x: row.x / row.w, y: row.y / row.w } : { x: row.x, y: row.y });
  }
  return out;
}

export function pickMarkersMove(markers: readonly Pick<DotPickMarker, "off" | "cells">[]): boolean {
  return markers.some((marker) => marker.off !== true && marker.cells.length > 0);
}

function pickCellGain(drawn: number, imageWidth: number, imageHeight: number, logicalWidth: number, logicalHeight: number): { x: number; y: number } {
  if (!(logicalWidth > 0) || !(logicalHeight > 0) || !(drawn > 0)) return { x: 1, y: 1 };
  const basis = drawn * 0.5;
  if (!(basis > 0)) return { x: 1, y: 1 };
  return {
    x: (PICK_FULL_CELLS * (imageWidth / logicalWidth)) / basis,
    y: (PICK_FULL_CELLS * (imageHeight / logicalHeight)) / basis,
  };
}

/** Per-cell pixel shifts for the logical grid. Null when no marker has a selection. */
export function pickShiftOverride(
  markers: readonly DotPickMarker[],
  elapsedMs: number,
  logicalWidth: number,
  logicalHeight: number,
  imageWidth: number,
  imageHeight: number,
): DotShiftOverride | null {
  const active = markers.filter((marker) => marker.off !== true && marker.cells.length > 0);
  if (active.length === 0 || !(logicalWidth > 0) || !(logicalHeight > 0)) return null;
  const parts: Map<string, { x: number; y: number }>[] = [];
  for (const marker of active) {
    const arrows = marker.arrows ?? [];
    if (arrows.length === 0) {
      parts.push(markerCellShifts(marker, elapsedMs, imageWidth, imageHeight, logicalWidth, logicalHeight));
      continue;
    }
    for (const arrow of arrows) {
      parts.push(markerCellShifts({ ...marker, angle: arrow.angle, span: arrow.span }, elapsedMs, imageWidth, imageHeight, logicalWidth, logicalHeight));
    }
  }
  const mixed = combinePickShifts(parts);
  const shifts = new Float32Array(logicalWidth * logicalHeight * 2);
  const selected = new Set<string>();
  for (const marker of active) {
    for (const cell of marker.cells) {
      if (cell.x < 0 || cell.y < 0 || cell.x >= logicalWidth || cell.y >= logicalHeight) continue;
      selected.add(pickCellKey(cell.x, cell.y));
    }
  }
  for (const [key, shift] of mixed) {
    const comma = key.indexOf(",");
    const x = Number(key.slice(0, comma));
    const y = Number(key.slice(comma + 1));
    if (x < 0 || y < 0 || x >= logicalWidth || y >= logicalHeight) continue;
    const index = (y * logicalWidth + x) * 2;
    shifts[index] = shift.x;
    shifts[index + 1] = shift.y;
  }
  return { shifts, selected };
}

function normalizePickArrows(raw: unknown): DotPickArrow[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: DotPickArrow[] = [];
  const seen = new Set<number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as { id?: unknown; u?: unknown; v?: unknown; angle?: unknown; span?: unknown };
    if (typeof row.id !== "number" || !Number.isFinite(row.id) || seen.has(row.id)) continue;
    if (typeof row.u !== "number" || typeof row.v !== "number" || !Number.isFinite(row.u) || !Number.isFinite(row.v)) continue;
    seen.add(row.id);
    out.push({
      id: row.id,
      u: clampUnit(row.u),
      v: clampUnit(row.v),
      angle: wrapAngle(typeof row.angle === "number" ? row.angle : 0),
      span: clampPickSpan(typeof row.span === "number" ? row.span : PICK_SPAN_DEFAULT),
    });
  }
  return out.length > 0 ? out : undefined;
}

export function normalizeDotPicks(raw: unknown): DotPickMarker[] | null {
  if (!raw || typeof raw !== "object") return null;
  const markers = (raw as { markers?: unknown }).markers;
  if (!Array.isArray(markers)) return null;
  const out: DotPickMarker[] = [];
  const seen = new Set<number>();
  for (const entry of markers) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as {
      id?: unknown;
      kind?: unknown;
      pace?: unknown;
      u?: unknown;
      v?: unknown;
      radius?: unknown;
      view?: unknown;
      angle?: unknown;
      span?: unknown;
      off?: unknown;
      backbeat?: unknown;
      cells?: unknown;
      arrows?: unknown;
      motion?: unknown;
    };
    if (typeof row.id !== "number" || !Number.isFinite(row.id) || seen.has(row.id)) continue;
    if (typeof row.kind !== "string" || !KIND_IDS.has(row.kind)) continue;
    if (typeof row.u !== "number" || typeof row.v !== "number" || typeof row.radius !== "number") continue;
    if (!Number.isFinite(row.u) || !Number.isFinite(row.v) || !Number.isFinite(row.radius)) continue;
    seen.add(row.id);
    const cells = Array.isArray(row.cells)
      ? cellList(
          row.cells
            .map((cell) => {
              if (!cell || typeof cell !== "object") return null;
              const point = cell as { x?: unknown; y?: unknown };
              if (typeof point.x !== "number" || typeof point.y !== "number") return null;
              if (!Number.isInteger(point.x) || !Number.isInteger(point.y)) return null;
              return { x: point.x, y: point.y };
            })
            .filter((cell): cell is DotPickCell => cell !== null),
        )
      : [];
    const arrows = normalizePickArrows(row.arrows);
    const marker: DotPickMarker = {
      id: row.id,
      kind: row.kind as VectorKind,
      pace: typeof row.pace === "string" && PACE_IDS.has(row.pace) ? (row.pace as VectorPace) : "normal",
      u: clampUnit(row.u),
      v: clampUnit(row.v),
      radius: clampRadius(row.radius),
      angle: wrapAngle(typeof row.angle === "number" ? row.angle : 0),
      span: clampPickSpan(typeof row.span === "number" ? row.span : 1),
      cells,
    };
    if (typeof row.view === "number" && Number.isFinite(row.view)) marker.view = clampView(row.view);
    if (row.off === true) marker.off = true;
    if (row.backbeat === true) marker.backbeat = true;
    if (row.motion === "push" || row.motion === "slide") marker.motion = row.motion;
    if (arrows) marker.arrows = arrows;
    out.push(marker);
  }
  return out;
}
