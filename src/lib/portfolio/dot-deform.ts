/**
 * Dot-art warp probe.
 * Reads a puru mesh displacement grid and moves each logical dot onto one cell.
 * Colors are not filtered. Fill candidates are recorded separately and are not drawn
 * until `paintShapeGaps`, which never moves or recolors the original dots.
 * The photo mesh painter is not used and is not changed.
 */
import { PURU_GRID } from "./purupuru.ts";
import { dotGrid } from "./dot-filter.ts";

export const DOT_LOGIC = 32;

export type DotRgb = { r: number; g: number; b: number; a: number };

/** Same buffer `fillDisplacement` writes: cols×cols vertices, dx then dy, in image pixels. */
export type MeshDisp = {
  cols: number;
  width: number;
  height: number;
  data: Float32Array;
};

export type DotMove = {
  sx: number;
  sy: number;
  /** Continuous logical position before rounding. */
  lx: number;
  ly: number;
  dx: number;
  dy: number;
  inside: boolean;
  color: DotRgb;
  shiftX: number;
  shiftY: number;
};

export type DotCollision = {
  x: number;
  y: number;
  dots: DotMove[];
  winner: number;
};

export type DotGapNeighbor = {
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  color: DotRgb;
};

export type DotGap = {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  source: { x: number; y: number; color: DotRgb };
  before: DotRgb | null;
  beforeAt: { x: number; y: number } | null;
  after: DotRgb | null;
  afterAt: { x: number; y: number } | null;
  touchesOriginalClear: boolean;
  neighbors: DotGapNeighbor[];
};

export type DotDeformReport = {
  width: number;
  height: number;
  image: Uint8ClampedArray;
  moves: DotMove[];
  collisions: DotCollision[];
  gaps: DotGap[];
  originalClear: Uint8Array;
  newGap: Uint8Array;
  collision: Uint8Array;
  counts: {
    logical: number;
    sourceOpaque: number;
    sourceClear: number;
    placed: number;
    outside: number;
    occupied: number;
    collisions: number;
    collisionDots: number;
    newGaps: number;
    originalClear: number;
  };
};

export function meshDisp(width: number, height: number, data: Float32Array, cols = PURU_GRID): MeshDisp {
  return { cols, width, height, data };
}

/**
 * The 28×28 grid is stored in one picture's pixels.
 * Another picture size needs the same UV shift, scaled per axis.
 * The values are still image pixels, not logical-cell steps.
 */
export function scaleMeshDisp(data: Float32Array, fromW: number, fromH: number, toW: number, toH: number): Float32Array {
  if (!(fromW > 0) || !(fromH > 0) || !(toW > 0) || !(toH > 0)) return new Float32Array(data);
  if (fromW === toW && fromH === toH) return data;
  const sx = toW / fromW;
  const sy = toH / fromH;
  const out = new Float32Array(data.length);
  for (let index = 0; index < data.length; index += 2) {
    out[index] = (data[index] ?? 0) * sx;
    out[index + 1] = (data[index + 1] ?? 0) * sy;
  }
  return out;
}

const LOGICAL_BLOCK_MAX = 16;

function blocksAreSolid(pixels: Uint8ClampedArray, width: number, height: number, scale: number): boolean {
  const logicalW = width / scale;
  const logicalH = height / scale;
  let varied = false;
  let first: number | null = null;
  for (let ly = 0; ly < logicalH; ly += 1) {
    for (let lx = 0; lx < logicalW; lx += 1) {
      const origin = ((ly * scale) * width + lx * scale) * 4;
      const r = pixels[origin] ?? 0;
      const g = pixels[origin + 1] ?? 0;
      const b = pixels[origin + 2] ?? 0;
      const a = pixels[origin + 3] ?? 0;
      const packed = ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;
      if (first === null) first = packed;
      else if (packed !== first) varied = true;
      for (let py = 0; py < scale; py += 1) {
        for (let px = 0; px < scale; px += 1) {
          if (px === 0 && py === 0) continue;
          const index = ((ly * scale + py) * width + (lx * scale + px)) * 4;
          if ((pixels[index] ?? 0) !== r || (pixels[index + 1] ?? 0) !== g || (pixels[index + 2] ?? 0) !== b || (pixels[index + 3] ?? 0) !== a) return false;
        }
      }
    }
  }
  return varied;
}

export type LogicalDots = {
  ok: true;
  width: number;
  height: number;
  /** Image pixels per logical cell. Not a display zoom. */
  scaleX: number;
  scaleY: number;
  source: "manual" | "mosaic" | "block" | "pixel";
};

export type LogicalDotMiss = { ok: false; reason: "needs-logical-size" };

/**
 * Integer width, at least 1 and no wider than the bitmap.
 * Height follows the picture. A height of 0, or taller than the bitmap, is refused.
 */
export function logicalGridFromCols(
  imageWidth: number,
  imageHeight: number,
  cols: number,
): { width: number; height: number; scaleX: number; scaleY: number } | null {
  const width = Math.max(1, Math.round(imageWidth));
  const height = Math.max(1, Math.round(imageHeight));
  if (!Number.isFinite(cols) || !Number.isInteger(cols)) return null;
  if (cols < 1 || cols > width) return null;
  const rows = Math.round((height * cols) / width);
  if (rows < 1 || rows > height) return null;
  return { width: cols, height: rows, scaleX: width / cols, scaleY: height / rows };
}

/**
 * Manual width wins. Then a saved mosaic, then a solid nearest-neighbor scale,
 * then one pixel per dot when the long side is at most 256.
 * Anything else stays unresolved. A fixed 32 is never assumed.
 */
export function resolveLogicalDots(
  imageWidth: number,
  imageHeight: number,
  pixels: Uint8ClampedArray,
  mosaicCols: number | null,
  manualCols: number | null = null,
): LogicalDots | LogicalDotMiss {
  const width = Math.max(1, Math.round(imageWidth));
  const height = Math.max(1, Math.round(imageHeight));
  if (manualCols != null) {
    const manual = logicalGridFromCols(width, height, manualCols);
    if (manual) return { ok: true, ...manual, source: "manual" };
  }
  if (mosaicCols != null) {
    const grid = dotGrid(width, height, mosaicCols);
    return { ok: true, width: grid.cols, height: grid.rows, scaleX: width / grid.cols, scaleY: height / grid.rows, source: "mosaic" };
  }
  const limit = Math.min(LOGICAL_BLOCK_MAX, Math.floor(width / 2), Math.floor(height / 2));
  for (let scale = limit; scale >= 2; scale -= 1) {
    if (width % scale !== 0 || height % scale !== 0) continue;
    if (!blocksAreSolid(pixels, width, height, scale)) continue;
    return { ok: true, width: width / scale, height: height / scale, scaleX: scale, scaleY: scale, source: "block" };
  }
  if (Math.max(width, height) <= 256) {
    return { ok: true, width, height, scaleX: 1, scaleY: 1, source: "pixel" };
  }
  return { ok: false, reason: "needs-logical-size" };
}

/** Dot mode never falls back to the photo mesh. An unknown logical size stays a still picture. */
export function dotWarpPaint(dotWarp: boolean, logicalOk: boolean): "mesh" | "dots" | "still" {
  if (!dotWarp) return "mesh";
  return logicalOk ? "dots" : "still";
}

/**
 * Optional per-cell motion for dot-pick markers.
 * `shifts` is in source pixels, one x/y pair per logical cell, row-major.
 * Cells in `selected` are drawn over an unselected dot that already occupies the cell.
 */
export type DotShiftOverride = {
  shifts: Float32Array;
  selected: ReadonlySet<string>;
};

/**
 * Move the source dots with the existing rules and paint only the reviewed local bridges.
 * `disp` is a 28×28 grid in `dispWidth` × `dispHeight` pixels. It is scaled onto the
 * source bitmap before a logical cell is sampled. No mosaic average is applied.
 * A shift override replaces that grid for every cell, including zeros.
 */
export function paintDotDeform(
  pixels: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  logicalWidth: number,
  logicalHeight: number,
  disp: Float32Array,
  dispWidth = imageWidth,
  dispHeight = imageHeight,
  override?: DotShiftOverride | null,
): { width: number; height: number; rgba: Uint8ClampedArray; report: DotDeformReport; fills: DotFillReport; paint: DotPaintReport } {
  const data = scaleMeshDisp(disp, dispWidth, dispHeight, imageWidth, imageHeight);
  const report = deformLogicalDots(pixels, imageWidth, imageHeight, logicalWidth, logicalHeight, meshDisp(imageWidth, imageHeight, data), override);
  const fills = detectShapeGaps(report);
  const paint = paintLocalSplits(report, fills);
  return { width: logicalWidth, height: logicalHeight, rgba: paint.composite, report, fills, paint };
}

/** Vertex image position. Matches the grid `fillDisplacement` samples. */
export function meshVertex(mesh: MeshDisp, col: number, row: number): { x: number; y: number } {
  const span = Math.max(1, mesh.cols - 1);
  return { x: (col / span) * mesh.width, y: (row / span) * mesh.height };
}

function vertexShift(mesh: MeshDisp, col: number, row: number): { x: number; y: number } {
  const index = (row * mesh.cols + col) * 2;
  return { x: mesh.data[index] ?? 0, y: mesh.data[index + 1] ?? 0 };
}

/**
 * Displacement at an image-pixel point.
 * Quads use the same diagonal as the photo mesh: (col,row+1) — (col+1,row).
 * The split is linear inside each triangle, which is what the existing draw does.
 */
export function sampleMeshDisp(mesh: MeshDisp, x: number, y: number): { x: number; y: number } {
  const cols = mesh.cols;
  if (cols < 2 || !(mesh.width > 0) || !(mesh.height > 0)) return { x: 0, y: 0 };
  const span = cols - 1;
  const snap = (value: number) => {
    const nearest = Math.round(value);
    return nearest >= 0 && nearest <= span && Math.abs(value - nearest) < 1e-4 ? nearest : Math.min(span, Math.max(0, value));
  };
  const fx = snap((x / mesh.width) * span);
  const fy = snap((y / mesh.height) * span);
  let c0 = Math.floor(fx);
  let r0 = Math.floor(fy);
  let tx = fx - c0;
  let ty = fy - r0;
  if (c0 >= span) {
    c0 = span - 1;
    tx = 1;
  }
  if (r0 >= span) {
    r0 = span - 1;
    ty = 1;
  }
  const a = vertexShift(mesh, c0, r0);
  const b = vertexShift(mesh, c0, r0 + 1);
  const c = vertexShift(mesh, c0 + 1, r0);
  const d = vertexShift(mesh, c0 + 1, r0 + 1);
  if (tx + ty <= 1) {
    const u = 1 - tx - ty;
    return { x: u * a.x + ty * b.x + tx * c.x, y: u * a.y + ty * b.y + tx * c.y };
  }
  const u = tx + ty - 1;
  return { x: (1 - ty) * c.x + (1 - tx) * b.x + u * d.x, y: (1 - ty) * c.y + (1 - tx) * b.y + u * d.y };
}

/**
 * Which colliding dot is drawn.
 * Closest to the cell center wins. Alpha, then source order, only breaks a tie.
 */
export function pickCollisionWinner(dots: readonly DotMove[]): number {
  let best = 0;
  for (let index = 1; index < dots.length; index += 1) {
    const next = dots[index];
    const have = dots[best];
    if (!next || !have) continue;
    const nextDist = Math.hypot(next.lx - next.dx, next.ly - next.dy);
    const haveDist = Math.hypot(have.lx - have.dx, have.ly - have.dy);
    if (nextDist < haveDist - 1e-6) {
      best = index;
      continue;
    }
    if (Math.abs(nextDist - haveDist) > 1e-6) continue;
    if (next.color.a > have.color.a || (next.color.a === have.color.a && (next.sy < have.sy || (next.sy === have.sy && next.sx < have.sx)))) best = index;
  }
  return best;
}

function roundHalfAwayFromZero(value: number): number {
  return value < 0 ? -Math.round(-value) : Math.round(value);
}

function readAt(rgba: Uint8ClampedArray, width: number, x: number, y: number): DotRgb {
  const index = (y * width + x) * 4;
  return { r: rgba[index] ?? 0, g: rgba[index + 1] ?? 0, b: rgba[index + 2] ?? 0, a: rgba[index + 3] ?? 0 };
}

function writeAt(rgba: Uint8ClampedArray, width: number, x: number, y: number, color: DotRgb): void {
  const index = (y * width + x) * 4;
  rgba[index] = color.r;
  rgba[index + 1] = color.g;
  rgba[index + 2] = color.b;
  rgba[index + 3] = color.a;
}

function logicalColor(rgba: Uint8ClampedArray, imageW: number, imageH: number, logicalW: number, logicalH: number, x: number, y: number): DotRgb {
  const px = Math.min(imageW - 1, Math.max(0, Math.floor((x + 0.5) * (imageW / logicalW))));
  const py = Math.min(imageH - 1, Math.max(0, Math.floor((y + 0.5) * (imageH / logicalH))));
  return readAt(rgba, imageW, px, py);
}

function nearestLanded(image: Uint8ClampedArray, width: number, height: number, x: number, y: number, stepX: number, stepY: number): { color: DotRgb; at: { x: number; y: number } } | null {
  if (stepX === 0 && stepY === 0) return null;
  let cx = x + stepX;
  let cy = y + stepY;
  while (cx >= 0 && cy >= 0 && cx < width && cy < height) {
    const color = readAt(image, width, cx, cy);
    if (color.a > 0) return { color, at: { x: cx, y: cy } };
    cx += stepX;
    cy += stepY;
  }
  return null;
}

/**
 * Move every opaque logical dot by the mesh displacement at its center.
 * One source dot lands on one rounded cell. Nothing is scaled or recolored.
 */
export function deformLogicalDots(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  logicalWidth: number,
  logicalHeight: number,
  mesh: MeshDisp,
  override?: DotShiftOverride | null,
): DotDeformReport {
  const width = logicalWidth;
  const height = logicalHeight;
  const count = width * height;
  const image = new Uint8ClampedArray(count * 4);
  const originalClear = new Uint8Array(count);
  const moves: DotMove[] = [];
  const sourceByCell: (DotMove | null)[] = new Array(count).fill(null);
  const cellScaleX = imageWidth / width;
  const cellScaleY = imageHeight / height;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const color = logicalColor(rgba, imageWidth, imageHeight, width, height, x, y);
      if (color.a <= 0) {
        originalClear[y * width + x] = 1;
        continue;
      }
      const cx = (x + 0.5) * cellScaleX;
      const cy = (y + 0.5) * cellScaleY;
      const custom = override?.shifts;
      const shift =
        custom && custom.length >= count * 2
          ? { x: custom[(y * width + x) * 2] ?? 0, y: custom[(y * width + x) * 2 + 1] ?? 0 }
          : sampleMeshDisp(mesh, cx, cy);
      const lx = (cx + shift.x) / cellScaleX - 0.5;
      const ly = (cy + shift.y) / cellScaleY - 0.5;
      const dx = x + roundHalfAwayFromZero(lx - x);
      const dy = y + roundHalfAwayFromZero(ly - y);
      const move: DotMove = {
        sx: x,
        sy: y,
        lx,
        ly,
        dx,
        dy,
        inside: dx >= 0 && dy >= 0 && dx < width && dy < height,
        color: { r: color.r, g: color.g, b: color.b, a: color.a },
        shiftX: shift.x,
        shiftY: shift.y,
      };
      moves.push(move);
      sourceByCell[y * width + x] = move;
    }
  }
  const buckets = new Map<number, DotMove[]>();
  let outside = 0;
  for (const move of moves) {
    if (!move.inside) {
      outside += 1;
      continue;
    }
    const key = move.dy * width + move.dx;
    const list = buckets.get(key);
    if (list) list.push(move);
    else buckets.set(key, [move]);
  }
  const collisions: DotCollision[] = [];
  const collision = new Uint8Array(count);
  const landedFrom = new Map<number, DotMove>();
  for (const [key, dots] of buckets) {
    let winner = dots.length > 1 ? pickCollisionWinner(dots) : 0;
    const chosenSet = override?.selected;
    if (chosenSet && chosenSet.size > 0) {
      const preferred: number[] = [];
      for (let index = 0; index < dots.length; index += 1) {
        const dot = dots[index];
        if (dot && chosenSet.has(`${dot.sx},${dot.sy}`)) preferred.push(index);
      }
      if (preferred.length === 1) winner = preferred[0] ?? winner;
      else if (preferred.length > 1) {
        const pool = preferred.map((index) => dots[index]!);
        winner = preferred[pickCollisionWinner(pool)] ?? winner;
      }
    }
    const chosen = dots[winner] ?? dots[0];
    if (!chosen) continue;
    writeAt(image, width, chosen.dx, chosen.dy, chosen.color);
    landedFrom.set(key, chosen);
    if (dots.length > 1) {
      collision[key] = 1;
      collisions.push({ x: chosen.dx, y: chosen.dy, dots, winner });
    }
  }
  const newGap = new Uint8Array(count);
  const gaps: DotGap[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (originalClear[index]) continue;
      if ((image[index * 4 + 3] ?? 0) > 0) continue;
      const source = sourceByCell[index];
      if (!source) continue;
      newGap[index] = 1;
      const dirX = source.dx - source.sx;
      const dirY = source.dy - source.sy;
      const stepX = Math.sign(dirX);
      const stepY = Math.sign(dirY);
      const after = nearestLanded(image, width, height, x, y, stepX, stepY);
      const before = nearestLanded(image, width, height, x, y, -stepX, -stepY);
      const neighbors: DotGapNeighbor[] = [];
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const landed = landedFrom.get(ny * width + nx);
        if (!landed) continue;
        neighbors.push({ x: nx, y: ny, fromX: landed.sx, fromY: landed.sy, color: landed.color });
      }
      let touchesOriginalClear = false;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || originalClear[ny * width + nx]) {
          touchesOriginalClear = true;
          break;
        }
      }
      gaps.push({
        x,
        y,
        dirX,
        dirY,
        source: { x: source.sx, y: source.sy, color: source.color },
        before: before?.color ?? null,
        beforeAt: before?.at ?? null,
        after: after?.color ?? null,
        afterAt: after?.at ?? null,
        touchesOriginalClear,
        neighbors,
      });
    }
  }
  let collisionDots = 0;
  for (const hit of collisions) collisionDots += hit.dots.length;
  return {
    width,
    height,
    image,
    moves,
    collisions,
    gaps,
    originalClear,
    newGap,
    collision,
    counts: {
      logical: count,
      sourceOpaque: moves.length,
      sourceClear: count - moves.length,
      placed: moves.length - outside,
      outside,
      occupied: buckets.size,
      collisions: collisions.length,
      collisionDots,
      newGaps: gaps.length,
      originalClear: count - moves.length,
    },
  };
}

export type DotFillKind = "A" | "B" | "C";
export type DotLink = "ortho" | "diag";

export type DotFillAnchor = {
  sx: number;
  sy: number;
  dx: number;
  dy: number;
  moveX: number;
  moveY: number;
  shiftX: number;
  shiftY: number;
  color: DotRgb;
  placed: boolean;
};

export type DotFillNeighbor = {
  x: number;
  y: number;
  ox: number;
  oy: number;
  sx: number;
  sy: number;
  moveX: number;
  moveY: number;
  color: DotRgb;
};

export type DotFillCandidate = {
  x: number;
  y: number;
  kind: DotFillKind;
  dirX: number;
  dirY: number;
  originallyOpaque: boolean;
  anchors: DotFillAnchor[];
  neighbors4: DotFillNeighbor[];
  neighbors8: DotFillNeighbor[];
  colors: DotRgb[];
  before: DotRgb | null;
  beforeAt: { x: number; y: number } | null;
  after: DotRgb | null;
  afterAt: { x: number; y: number } | null;
};

export type DotFillReport = {
  width: number;
  height: number;
  candidates: DotFillCandidate[];
  kindA: Uint8Array;
  kindB: Uint8Array;
  kindC: Uint8Array;
  counts: {
    originalDots: number;
    A: number;
    B: number;
    C: number;
    total: number;
    originallyClear: number;
  };
};

const ORTHO_STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const MOORE_STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const;

/**
 * Whether two source dots should stay one shape.
 * Edge neighbors always do. A diagonal pair does only when it is a one-dot joint:
 * both elbow cells are empty, and neither dot already has two edge neighbors.
 * Corners of a solid, and shapes that only kiss at a corner, stay unlinked.
 */
export function dotsShouldStayContinuous(
  a: { sx: number; sy: number },
  b: { sx: number; sy: number },
  opaque: (x: number, y: number) => boolean,
): boolean {
  const dx = Math.abs(a.sx - b.sx);
  const dy = Math.abs(a.sy - b.sy);
  if (dx + dy === 1) return true;
  if (dx !== 1 || dy !== 1) return false;
  if (opaque(a.sx, b.sy) || opaque(b.sx, a.sy)) return false;
  const degree = (x: number, y: number) => {
    let count = 0;
    for (const [ox, oy] of ORTHO_STEPS) if (opaque(x + ox, y + oy)) count += 1;
    return count;
  };
  return degree(a.sx, a.sy) <= 1 && degree(b.sx, b.sy) <= 1;
}

function bresenhamExclusive(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (x !== x1 || y !== y1) {
    const doubled = 2 * err;
    if (doubled > -dy) {
      err -= dy;
      x += sx;
    }
    if (doubled < dx) {
      err += dx;
      y += sy;
    }
    if (x === x1 && y === y1) break;
    cells.push({ x, y });
  }
  return cells;
}

/**
 * Empty cells needed to keep `from` and `to` continuous.
 * Already edge-connected destinations produce nothing.
 * A former edge pair that now only touches on a corner contributes one elbow, not both.
 * If either elbow is already `linked` (a drawn dot, or a gap already recorded), no second elbow is added.
 * Longer gaps contribute the straight cells between the destinations that `open` still accepts.
 */
export function continuityBridgeCells(
  from: { x: number; y: number },
  to: { x: number; y: number },
  link: DotLink,
  open: (x: number, y: number) => boolean,
  linked: (x: number, y: number) => boolean = () => false,
): { x: number; y: number }[] {
  const adx = Math.abs(to.x - from.x);
  const ady = Math.abs(to.y - from.y);
  if (adx + ady <= 1) return [];
  if (link === "diag" && adx === 1 && ady === 1) return [];
  if (adx === 1 && ady === 1) {
    const elbows = [
      { x: from.x, y: to.y },
      { x: to.x, y: from.y },
    ].sort((left, right) => left.y - right.y || left.x - right.x);
    if (elbows.some((cell) => linked(cell.x, cell.y))) return [];
    const pick = elbows.find((cell) => open(cell.x, cell.y));
    return pick ? [pick] : [];
  }
  return bresenhamExclusive(from.x, from.y, to.x, to.y).filter((cell) => open(cell.x, cell.y));
}

/** Cells a bridge would cross, before openness is applied. Longer than `DOT_LINK_REACH` is not a local link. */
export function destinationGapLength(
  from: { x: number; y: number },
  to: { x: number; y: number },
  link: DotLink,
): number {
  const adx = Math.abs(to.x - from.x);
  const ady = Math.abs(to.y - from.y);
  if (adx + ady <= 1) return 0;
  if (link === "diag" && adx === 1 && ady === 1) return 0;
  if (adx === 1 && ady === 1) return 1;
  return bresenhamExclusive(from.x, from.y, to.x, to.y).length;
}

function sameColor(left: DotRgb, right: DotRgb): boolean {
  return left.r === right.r && left.g === right.g && left.b === right.b && left.a === right.a;
}

function copyColor(color: DotRgb): DotRgb {
  return { r: color.r, g: color.g, b: color.b, a: color.a };
}

function pushColor(colors: DotRgb[], color: DotRgb | null): void {
  if (!color || colors.some((have) => sameColor(have, color))) return;
  colors.push(copyColor(color));
}

function anchorFromMove(move: DotMove, placed: boolean): DotFillAnchor {
  return {
    sx: move.sx,
    sy: move.sy,
    dx: move.dx,
    dy: move.dy,
    moveX: move.dx - move.sx,
    moveY: move.dy - move.sy,
    shiftX: move.shiftX,
    shiftY: move.shiftY,
    color: copyColor(move.color),
    placed,
  };
}

function pushAnchor(anchors: DotFillAnchor[], anchor: DotFillAnchor | null): void {
  if (!anchor || anchors.some((have) => have.sx === anchor.sx && have.sy === anchor.sy)) return;
  anchors.push(anchor);
}

/**
 * Finds fill candidates without moving or recoloring the original dots.
 * A: a source dot was drawn somewhere else and left this cell empty.
 * B: source neighbors that should stay continuous now have empty cells between their destinations.
 *    Originally clear cells qualify only when they sit on that bridge.
 * C: this empty cell's dot was not drawn because it lost a collision.
 */
export function detectShapeGaps(report: DotDeformReport): DotFillReport {
  const width = report.width;
  const height = report.height;
  const count = width * height;
  const kindA = new Uint8Array(count);
  const kindB = new Uint8Array(count);
  const kindC = new Uint8Array(count);
  const bySource = new Map<string, DotMove>();
  for (const move of report.moves) bySource.set(`${move.sx},${move.sy}`, move);
  const losers = new Set<string>();
  const placedAt = new Map<string, DotMove>();
  for (const hit of report.collisions) {
    const winner = hit.dots[hit.winner];
    hit.dots.forEach((dot, index) => {
      if (index !== hit.winner) losers.add(`${dot.sx},${dot.sy}`);
    });
    if (winner) placedAt.set(`${winner.dx},${winner.dy}`, winner);
  }
  for (const move of report.moves) {
    if (!move.inside || losers.has(`${move.sx},${move.sy}`)) continue;
    placedAt.set(`${move.dx},${move.dy}`, move);
  }
  const sourceOpaque = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return report.originalClear[y * width + x] === 0;
  };
  const occupied = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return (report.image[(y * width + x) * 4 + 3] ?? 0) > 0;
  };
  const drafts = new Map<number, DotFillCandidate>();
  const neighborOf = (x: number, y: number, ox: number, oy: number): DotFillNeighbor | null => {
    const move = placedAt.get(`${x},${y}`);
    if (!move) return null;
    return {
      x,
      y,
      ox,
      oy,
      sx: move.sx,
      sy: move.sy,
      moveX: move.dx - move.sx,
      moveY: move.dy - move.sy,
      color: copyColor(move.color),
    };
  };
  const finish = (draft: Omit<DotFillCandidate, "neighbors4" | "neighbors8">): DotFillCandidate => {
    const neighbors8: DotFillNeighbor[] = [];
    for (const [ox, oy] of MOORE_STEPS) {
      const hit = neighborOf(draft.x + ox, draft.y + oy, ox, oy);
      if (hit) neighbors8.push(hit);
    }
    const neighbors4 = neighbors8.filter((hit) => hit.ox === 0 || hit.oy === 0);
    return { ...draft, neighbors4, neighbors8 };
  };
  const anchorAt = (at: { x: number; y: number } | null): DotFillAnchor | null => {
    if (!at) return null;
    const move = placedAt.get(`${at.x},${at.y}`);
    return move ? anchorFromMove(move, true) : null;
  };
  for (const gap of report.gaps) {
    const move = bySource.get(`${gap.source.x},${gap.source.y}`) ?? null;
    const key = `${gap.source.x},${gap.source.y}`;
    const kind: DotFillKind = move && losers.has(key) ? "C" : "A";
    const index = gap.y * width + gap.x;
    const anchors: DotFillAnchor[] = [];
    if (move) pushAnchor(anchors, anchorFromMove(move, move.inside && !losers.has(key)));
    pushAnchor(anchors, anchorAt(gap.beforeAt));
    pushAnchor(anchors, anchorAt(gap.afterAt));
    if (kind === "C" && move) {
      const hit = report.collisions.find((collision) => collision.x === move.dx && collision.y === move.dy && collision.dots.some((dot) => dot.sx === move.sx && dot.sy === move.sy));
      pushAnchor(anchors, hit ? anchorFromMove(hit.dots[hit.winner] ?? move, true) : null);
    }
    const colors: DotRgb[] = [];
    for (const anchor of anchors) pushColor(colors, anchor.color);
    pushColor(colors, gap.before);
    pushColor(colors, gap.after);
    const target = kind === "C" ? kindC : kindA;
    target[index] = 1;
    drafts.set(index, finish({
      x: gap.x,
      y: gap.y,
      kind,
      dirX: gap.dirX,
      dirY: gap.dirY,
      originallyOpaque: true,
      anchors,
      colors,
      before: gap.before ? copyColor(gap.before) : null,
      beforeAt: gap.beforeAt ? { x: gap.beforeAt.x, y: gap.beforeAt.y } : null,
      after: gap.after ? copyColor(gap.after) : null,
      afterAt: gap.afterAt ? { x: gap.afterAt.x, y: gap.afterAt.y } : null,
    }));
  }
  for (const a of report.moves) {
    for (const [ox, oy] of MOORE_STEPS) {
      const b = bySource.get(`${a.sx + ox},${a.sy + oy}`);
      if (!b || b.sy < a.sy || (b.sy === a.sy && b.sx <= a.sx)) continue;
      if (!dotsShouldStayContinuous(a, b, sourceOpaque)) continue;
      if (!a.inside || !b.inside) continue;
      const link: DotLink = Math.abs(a.sx - b.sx) + Math.abs(a.sy - b.sy) === 1 ? "ortho" : "diag";
      if (destinationGapLength({ x: a.dx, y: a.dy }, { x: b.dx, y: b.dy }, link) > DOT_LINK_REACH) continue;
      const cells = continuityBridgeCells({ x: a.dx, y: a.dy }, { x: b.dx, y: b.dy }, link, (x, y) => {
        if (x < 0 || y < 0 || x >= width || y >= height || occupied(x, y)) return false;
        const index = y * width + x;
        return kindA[index] === 0 && kindC[index] === 0;
      }, (x, y) => {
        if (x < 0 || y < 0 || x >= width || y >= height) return false;
        const index = y * width + x;
        return occupied(x, y) || kindA[index] === 1 || kindC[index] === 1;
      });
      for (const cell of cells) {
        const index = cell.y * width + cell.x;
        const existing = drafts.get(index);
        const left = anchorFromMove(a, true);
        const right = anchorFromMove(b, true);
        if (existing) {
          pushAnchor(existing.anchors, left);
          pushAnchor(existing.anchors, right);
          pushColor(existing.colors, left.color);
          pushColor(existing.colors, right.color);
          continue;
        }
        kindB[index] = 1;
        drafts.set(index, finish({
          x: cell.x,
          y: cell.y,
          kind: "B",
          dirX: b.dx - a.dx,
          dirY: b.dy - a.dy,
          originallyOpaque: sourceOpaque(cell.x, cell.y),
          anchors: [left, right],
          colors: [],
          before: copyColor(a.color),
          beforeAt: { x: a.dx, y: a.dy },
          after: copyColor(b.color),
          afterAt: { x: b.dx, y: b.dy },
        }));
        const created = drafts.get(index);
        if (created) {
          pushColor(created.colors, a.color);
          pushColor(created.colors, b.color);
        }
      }
    }
  }
  const candidates = [...drafts.values()].sort((left, right) => left.y - right.y || left.x - right.x || left.kind.charCodeAt(0) - right.kind.charCodeAt(0));
  let originallyClear = 0;
  let aCount = 0;
  let bCount = 0;
  let cCount = 0;
  for (const candidate of candidates) {
    if (!candidate.originallyOpaque) originallyClear += 1;
    if (candidate.kind === "A") aCount += 1;
    else if (candidate.kind === "B") bCount += 1;
    else cCount += 1;
  }
  return {
    width,
    height,
    candidates,
    kindA,
    kindB,
    kindC,
    counts: {
      originalDots: report.counts.sourceOpaque,
      A: aCount,
      B: bCount,
      C: cCount,
      total: candidates.length,
      originallyClear,
    },
  };
}

export type DotFillMethod = "both" | "copy" | "extrapolate";
export type DotFillReason = "both" | "single" | "flat" | "sudden" | "extrapolate" | "flow" | "unclear";
export type DotColorDelta = { r: number; g: number; b: number; a: number };

export type DotFillSource = {
  /** Where that dot landed. */
  x: number;
  y: number;
  /** Where that dot started. */
  sx: number;
  sy: number;
  color: DotRgb;
};

export type DotPaint = {
  x: number;
  y: number;
  color: DotRgb;
  gapKind: "A" | "B";
  method: DotFillMethod;
  sources: DotFillSource[];
  /** 0 is the before dot, 1 is the after dot. Extrapolation stores the applied step. */
  ratio: number;
  delta: DotColorDelta;
  /** Cells from the gap to the nearest reference, or the mix ratio for a two-sided gap. */
  distance: number;
  reason: DotFillReason;
  /** Present when the color came from the surrounding-flow estimate. */
  flow?: { used: DotFlowDot[]; rejected: DotFlowDot[] };
};

export type DotPaintReport = {
  width: number;
  height: number;
  dots: DotPaint[];
  original: Uint8ClampedArray;
  fills: Uint8ClampedArray;
  composite: Uint8ClampedArray;
  counts: {
    both: number;
    copy: number;
    extrapolate: number;
    painted: number;
    skippedCollision: number;
    skippedNone: number;
    skippedOccupied: number;
    skippedDuplicate: number;
    skippedTrail: number;
    /** Kind B whose destinations are more than `DOT_LINK_REACH` apart. */
    skippedReach: number;
    unpainted: number;
  };
};

export type DotPaintOptions = {
  /** Stage 3 behavior: copy a one-sided color onto movement trails as well. */
  trailCopy?: boolean;
  /** "line" is the stage-4 inward ray. "around" estimates a curve from nearby original dots. */
  flow?: "line" | "around";
};

/** How far, in cells, a one-sided gap may look for original dots. */
export const DOT_FLOW_REACH = 4;
/** Largest angle from the inward axis that can still belong to the same run. */
export const DOT_FLOW_ANGLE = Math.PI / 3;
/** Channel jump that still counts as one run without a supporting gradient. */
export const DOT_FLOW_JUMP = 96;

export type DotNearby = { x: number; y: number; sx: number; sy: number; color: DotRgb };
export type DotFlowReject = "opposite" | "wide" | "foreign" | "disconnected";
export type DotFlowDot = DotNearby & {
  distance: number;
  angle: number;
  flow: number;
  accepted: boolean;
  reason: "used" | DotFlowReject;
};

export type DotFlowEstimate = {
  color: DotRgb;
  method: "copy" | "extrapolate";
  delta: DotColorDelta;
  distance: number;
  reason: DotFillReason;
  used: DotFlowDot[];
  rejected: DotFlowDot[];
};

/** How many cells inward a one-sided gap may consult. Only original dots count. */
export const DOT_EXTRAPOLATE_REACH = 4;

const ZERO_DELTA: DotColorDelta = { r: 0, g: 0, b: 0, a: 0 };

/** Linear RGBA mix. `t` 0 returns `from`, `t` 1 returns `to`. Values outside 0..1 are clamped. */
export function mixDotColor(from: DotRgb, to: DotRgb, t: number): DotRgb {
  const mix = Math.min(1, Math.max(0, t));
  const channel = (start: number, end: number) => Math.min(255, Math.max(0, Math.round(start + (end - start) * mix)));
  return { r: channel(from.r, to.r), g: channel(from.g, to.g), b: channel(from.b, to.b), a: channel(from.a, to.a) };
}

/** Position of a gap along the segment from `before` to `after`, clamped to 0..1. */
export function fillRatio(gap: { x: number; y: number }, before: { x: number; y: number }, after: { x: number; y: number }): number {
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const length = dx * dx + dy * dy;
  if (length === 0) return 0.5;
  return Math.min(1, Math.max(0, ((gap.x - before.x) * dx + (gap.y - before.y) * dy) / length));
}

function colorDelta(near: DotRgb, far: DotRgb): DotColorDelta {
  return { r: near.r - far.r, g: near.g - far.g, b: near.b - far.b, a: near.a - far.a };
}

function applyDelta(base: DotRgb, delta: DotColorDelta, scale: number): DotRgb {
  const channel = (value: number, change: number) => Math.min(255, Math.max(0, Math.round(value + change * scale)));
  return { r: channel(base.r, delta.r), g: channel(base.g, delta.g), b: channel(base.b, delta.b), a: channel(base.a, delta.a) };
}

function oppositeChange(left: number, right: number): boolean {
  return left * right < 0 && Math.abs(left) > 24 && Math.abs(right) > 24;
}

/**
 * Extend a one-sided run. `samples` are original dots from nearest to farther.
 * A flat run, or a single dot, copies the nearest color. A steady change extends one step.
 * If an older step reverses that change, it is ignored and the nearer pair is used.
 */
export function extrapolateDotColor(samples: readonly { color: DotRgb; steps: number }[]): {
  color: DotRgb;
  method: "copy" | "extrapolate";
  delta: DotColorDelta;
  distance: number;
  reason: DotFillReason;
} {
  const nearest = samples[0];
  if (!nearest) return { color: { r: 0, g: 0, b: 0, a: 0 }, method: "copy", delta: ZERO_DELTA, distance: 0, reason: "single" };
  const next = samples[1];
  if (!next || sameColor(nearest.color, next.color)) {
    return { color: copyColor(nearest.color), method: "copy", delta: ZERO_DELTA, distance: nearest.steps, reason: next ? "flat" : "single" };
  }
  const delta = colorDelta(nearest.color, next.color);
  const span = next.steps - nearest.steps;
  const scale = Math.min(1, span > 0 ? nearest.steps / span : 1);
  const older = samples[2];
  let narrowed = false;
  if (older && !sameColor(next.color, older.color)) {
    const earlier = colorDelta(next.color, older.color);
    narrowed = (["r", "g", "b", "a"] as const).some((channel) => oppositeChange(delta[channel], earlier[channel]));
  }
  const color = applyDelta(nearest.color, delta, scale);
  if (sameColor(color, nearest.color)) {
    return { color, method: "copy", delta, distance: nearest.steps, reason: "flat" };
  }
  return { color, method: "extrapolate", delta, distance: nearest.steps, reason: narrowed ? "sudden" : "extrapolate" };
}

function fillSource(candidate: DotFillCandidate, at: { x: number; y: number } | null, color: DotRgb): DotFillSource {
  const anchor = (at ? candidate.anchors.find((item) => item.dx === at.x && item.dy === at.y) : undefined)
    ?? candidate.anchors.find((item) => sameColor(item.color, color));
  return {
    x: at?.x ?? anchor?.dx ?? candidate.x,
    y: at?.y ?? anchor?.dy ?? candidate.y,
    sx: anchor?.sx ?? at?.x ?? candidate.x,
    sy: anchor?.sy ?? at?.y ?? candidate.y,
    color: copyColor(color),
  };
}

function landedSource(report: DotDeformReport, x: number, y: number): DotFillSource | null {
  if (x < 0 || y < 0 || x >= report.width || y >= report.height) return null;
  const color = readAt(report.image, report.width, x, y);
  if (color.a <= 0) return null;
  const move = report.moves.find((item) => item.inside && item.dx === x && item.dy === y && sameColor(item.color, color));
  return { x, y, sx: move?.sx ?? x, sy: move?.sy ?? y, color: copyColor(color) };
}

function inwardSamples(report: DotDeformReport, gap: { x: number; y: number }, toward: { x: number; y: number } | null): Array<DotFillSource & { steps: number }> {
  if (!toward) return [];
  const stepX = Math.sign(toward.x - gap.x);
  const stepY = Math.sign(toward.y - gap.y);
  if (stepX === 0 && stepY === 0) return [];
  const found: Array<DotFillSource & { steps: number }> = [];
  for (let step = 1; step <= DOT_EXTRAPOLATE_REACH; step += 1) {
    const dot = landedSource(report, gap.x + stepX * step, gap.y + stepY * step);
    if (dot) found.push({ ...dot, steps: step });
  }
  return found;
}

function nearbyOriginalDots(report: DotDeformReport, gap: { x: number; y: number }): DotNearby[] {
  const found: DotNearby[] = [];
  for (let dy = -DOT_FLOW_REACH; dy <= DOT_FLOW_REACH; dy += 1) {
    for (let dx = -DOT_FLOW_REACH; dx <= DOT_FLOW_REACH; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const dot = landedSource(report, gap.x + dx, gap.y + dy);
      if (dot) found.push(dot);
    }
  }
  return found;
}

function flowAngle(ax: number, ay: number, bx: number, by: number): number {
  const al = Math.hypot(ax, ay);
  const bl = Math.hypot(bx, by);
  if (al === 0 || bl === 0) return Math.PI;
  const cos = Math.min(1, Math.max(-1, (ax * bx + ay * by) / (al * bl)));
  return Math.acos(cos);
}

function channelJump(left: DotRgb, right: DotRgb): number {
  return Math.max(Math.abs(left.r - right.r), Math.abs(left.g - right.g), Math.abs(left.b - right.b), Math.abs(left.a - right.a));
}

function sameStep(left: DotColorDelta, right: DotColorDelta): boolean {
  const dominant = (["r", "g", "b", "a"] as const).reduce((best, channel) => Math.abs(left[channel]) > Math.abs(left[best]) ? channel : best, "r" as const);
  if (left[dominant] === 0 || right[dominant] === 0) return false;
  if (left[dominant] * right[dominant] < 0) return false;
  const ratio = Math.abs(right[dominant]) / Math.abs(left[dominant]);
  return ratio <= 2.5 && ratio >= 0.4;
}

/**
 * Keep original dots that can belong to the same color run as the gap.
 * The inward side, a tight angle, and an 8-connected chain are required.
 * A large hue jump is kept only when it continues a step already in that chain.
 */
export function selectFlowDots(gap: { x: number; y: number }, toward: { x: number; y: number } | null, dots: readonly DotNearby[]): DotFlowDot[] {
  const pool = dots.filter((dot) => Math.max(Math.abs(dot.x - gap.x), Math.abs(dot.y - gap.y)) <= DOT_FLOW_REACH && !(dot.x === gap.x && dot.y === gap.y));
  let axisX = toward ? toward.x - gap.x : 0;
  let axisY = toward ? toward.y - gap.y : 0;
  if (axisX === 0 && axisY === 0 && pool.length > 0) {
    const nearest = [...pool].sort((left, right) => Math.hypot(left.x - gap.x, left.y - gap.y) - Math.hypot(right.x - gap.x, right.y - gap.y))[0];
    if (nearest) {
      axisX = nearest.x - gap.x;
      axisY = nearest.y - gap.y;
    }
  }
  const ranked: DotFlowDot[] = pool.map((dot) => {
    const vx = dot.x - gap.x;
    const vy = dot.y - gap.y;
    const distance = Math.hypot(vx, vy);
    const angle = flowAngle(axisX, axisY, vx, vy);
    const inward = axisX * vx + axisY * vy;
    const flow = Math.max(0, Math.cos(angle)) * (1 - distance / (DOT_FLOW_REACH + 1));
    let reason: DotFlowDot["reason"] = "used";
    if (inward <= 0) reason = "opposite";
    else if (angle > DOT_FLOW_ANGLE) reason = "wide";
    return { ...dot, color: copyColor(dot.color), distance, angle, flow, accepted: reason === "used", reason };
  });
  const eligible = ranked.filter((dot) => dot.accepted).sort((left, right) => left.distance - right.distance || left.angle - right.angle);
  const accepted: DotFlowDot[] = [];
  const seeds = eligible.filter((dot) => Math.max(Math.abs(dot.x - gap.x), Math.abs(dot.y - gap.y)) === 1);
  const first = seeds[0] ?? eligible[0];
  if (first) accepted.push(first);
  for (const seed of seeds.slice(1)) {
    if (!first || channelJump(seed.color, first.color) <= DOT_FLOW_JUMP) accepted.push(seed);
    else {
      seed.accepted = false;
      seed.reason = "foreign";
    }
  }
  for (const dot of eligible) {
    if (accepted.includes(dot) || dot.reason !== "used") continue;
    const neighbor = accepted.filter((item) => Math.max(Math.abs(item.x - dot.x), Math.abs(item.y - dot.y)) === 1)
      .sort((left, right) => left.distance - right.distance)[0];
    if (!neighbor) {
      dot.accepted = false;
      dot.reason = "disconnected";
      continue;
    }
    const jump = channelJump(dot.color, neighbor.color);
    const earlier = accepted.filter((item) => item !== neighbor && item.distance < neighbor.distance && Math.max(Math.abs(item.x - neighbor.x), Math.abs(item.y - neighbor.y)) === 1)
      .sort((left, right) => right.distance - left.distance)[0];
    const continues = earlier ? sameStep(colorDelta(neighbor.color, earlier.color), colorDelta(dot.color, neighbor.color)) : dot.angle <= Math.PI / 6;
    if (jump <= DOT_FLOW_JUMP || continues) accepted.push(dot);
    else {
      dot.accepted = false;
      dot.reason = "foreign";
    }
  }
  return ranked.sort((left, right) => Number(right.accepted) - Number(left.accepted) || left.distance - right.distance);
}

/**
 * Estimate a one-sided color from nearby original dots.
 * A steady nearby step is extended once. A flat, single, or contradictory run copies the nearest dot.
 */
export function estimateFlowColor(gap: { x: number; y: number }, toward: { x: number; y: number } | null, dots: readonly DotNearby[], known?: DotRgb | null): DotFlowEstimate {
  const ranked = selectFlowDots(gap, toward, dots);
  const used = ranked.filter((dot) => dot.accepted);
  const rejected = ranked.filter((dot) => !dot.accepted);
  const nearest = used[0];
  if (!nearest) {
    const color = known ? copyColor(known) : { r: 0, g: 0, b: 0, a: 0 };
    return { color, method: "copy", delta: ZERO_DELTA, distance: 0, reason: "single", used, rejected };
  }
  const next = used[1];
  const third = used[2];
  if (!next || sameColor(nearest.color, next.color)) {
    return { color: copyColor(nearest.color), method: "copy", delta: ZERO_DELTA, distance: nearest.distance, reason: next ? "flat" : "single", used, rejected };
  }
  if (third && (["r", "g", "b", "a"] as const).some((channel) => oppositeChange(colorDelta(nearest.color, next.color)[channel], colorDelta(next.color, third.color)[channel]))) {
    return { color: copyColor(nearest.color), method: "copy", delta: ZERO_DELTA, distance: nearest.distance, reason: "unclear", used, rejected };
  }
  const extended = extrapolateDotColor([
    { color: nearest.color, steps: Math.max(nearest.distance, 0.001) },
    { color: next.color, steps: Math.max(next.distance, nearest.distance + Math.hypot(next.x - nearest.x, next.y - nearest.y)) },
  ]);
  return {
    color: extended.color,
    method: extended.method,
    delta: extended.delta,
    distance: nearest.distance,
    reason: extended.method === "extrapolate" ? "flow" : extended.reason,
    used,
    rejected,
  };
}

/**
 * Paints detected gaps only. Two-sided gaps keep the stage-3 mix.
 * A one-sided movement trail stays empty unless `trailCopy` is set.
 * A one-sided bridge extends the inward run of original dots, or copies when that run is flat.
 */
export function paintShapeGaps(report: DotDeformReport, fills: DotFillReport, options?: DotPaintOptions): DotPaintReport {
  const width = report.width;
  const height = report.height;
  const original = new Uint8ClampedArray(report.image);
  const fillImage = new Uint8ClampedArray(original.length);
  const composite = new Uint8ClampedArray(original);
  const dots: DotPaint[] = [];
  const used = new Set<number>();
  let skippedCollision = 0;
  let skippedNone = 0;
  let skippedOccupied = 0;
  let skippedDuplicate = 0;
  let skippedTrail = 0;
  let skippedReach = 0;
  const trailCopy = options?.trailCopy === true;
  for (const candidate of fills.candidates) {
    const index = candidate.y * width + candidate.x;
    if (candidate.kind === "C") {
      skippedCollision += 1;
      continue;
    }
    if (
      candidate.kind === "B" &&
      candidate.beforeAt &&
      candidate.afterAt &&
      destinationGapLength(candidate.beforeAt, candidate.afterAt, "ortho") > DOT_LINK_REACH
    ) {
      skippedReach += 1;
      continue;
    }
    if (used.has(index)) {
      skippedDuplicate += 1;
      continue;
    }
    if ((original[index * 4 + 3] ?? 0) > 0) {
      skippedOccupied += 1;
      continue;
    }
    const before = candidate.before;
    const after = candidate.after;
    if (!before && !after) {
      skippedNone += 1;
      continue;
    }
    let method: DotFillMethod;
    let color: DotRgb;
    let ratio: number;
    let delta = ZERO_DELTA;
    let distance = 0;
    let reason: DotFillReason;
    const sources: DotFillSource[] = [];
    let flow: DotPaint["flow"] | undefined;
    if (before && after) {
      method = "both";
      ratio = candidate.beforeAt && candidate.afterAt ? fillRatio(candidate, candidate.beforeAt, candidate.afterAt) : 0.5;
      color = mixDotColor(before, after, ratio);
      delta = colorDelta(after, before);
      distance = ratio;
      reason = "both";
      sources.push(fillSource(candidate, candidate.beforeAt, before), fillSource(candidate, candidate.afterAt, after));
    } else if (trailCopy || candidate.kind === "A") {
      if (!trailCopy) {
        skippedTrail += 1;
        continue;
      }
      method = "copy";
      const known = (before ?? after)!;
      color = copyColor(known);
      ratio = before ? 0 : 1;
      distance = 1;
      reason = "single";
      sources.push(fillSource(candidate, before ? candidate.beforeAt : candidate.afterAt, known));
    } else if (options?.flow === "around") {
      const toward = before ? candidate.beforeAt : candidate.afterAt;
      const known = (before ?? after)!;
      const estimated = estimateFlowColor(candidate, toward, nearbyOriginalDots(report, candidate), known);
      method = estimated.method;
      color = estimated.color;
      ratio = estimated.method === "extrapolate" ? 1 : 0;
      delta = estimated.delta;
      distance = estimated.distance;
      reason = estimated.reason;
      flow = { used: estimated.used, rejected: estimated.rejected };
      const adopted = estimated.method === "extrapolate" ? estimated.used.slice(0, 2) : estimated.used.slice(0, 1);
      for (const sample of adopted) sources.push({ x: sample.x, y: sample.y, sx: sample.sx, sy: sample.sy, color: copyColor(sample.color) });
      if (sources.length === 0) sources.push(fillSource(candidate, toward, known));
    } else {
      const toward = before ? candidate.beforeAt : candidate.afterAt;
      const known = (before ?? after)!;
      const samples = inwardSamples(report, candidate, toward);
      if (samples.length === 0) samples.push({ ...fillSource(candidate, toward, known), steps: 1 });
      const extended = extrapolateDotColor(samples);
      method = extended.method;
      color = extended.color;
      ratio = extended.method === "extrapolate" ? 1 : 0;
      delta = extended.delta;
      distance = extended.distance;
      reason = extended.reason;
      for (const sample of samples.slice(0, 2)) sources.push(sample);
    }
    if (color.a <= 0) {
      skippedNone += 1;
      continue;
    }
    used.add(index);
    dots.push({ x: candidate.x, y: candidate.y, color, gapKind: candidate.kind, method, sources, ratio, delta, distance, reason, flow });
    writeAt(fillImage, width, candidate.x, candidate.y, color);
    writeAt(composite, width, candidate.x, candidate.y, color);
  }
  dots.sort((left, right) => left.y - right.y || left.x - right.x);
  let both = 0;
  let copy = 0;
  let extrapolate = 0;
  for (const dot of dots) {
    if (dot.method === "both") both += 1;
    else if (dot.method === "extrapolate") extrapolate += 1;
    else copy += 1;
  }
  const unpainted = skippedCollision + skippedNone + skippedOccupied + skippedDuplicate + skippedTrail + skippedReach;
  return {
    width,
    height,
    dots,
    original,
    fills: fillImage,
    composite,
    counts: { both, copy, extrapolate, painted: dots.length, skippedCollision, skippedNone, skippedOccupied, skippedDuplicate, skippedTrail, skippedReach, unpainted },
  };
}

/** Empty cells allowed in a bridge between two pieces. Longer openings stay open. */
export const DOT_LINK_REACH = 3;

export type ShapeLinkReason = "bridge" | "outer" | "spare" | "enclosed" | "distant";

export type ShapeLinkCell = {
  x: number;
  y: number;
  needed: boolean;
  reason: ShapeLinkReason;
  /** The two 4-connected pieces this bridge joins, when it is needed. */
  joins: [number, number] | null;
};

export type ShapeLinkReport = {
  components: number;
  /** Source-connected pieces that no longer share a 4-connected region. */
  splits: number;
  /** Splits whose shortest bridge is longer than `DOT_LINK_REACH`. */
  distant: number;
  cells: ShapeLinkCell[];
  counts: { needed: number; outer: number; spare: number; enclosed: number; distant: number };
};

function placedMoves(report: DotDeformReport): DotMove[] {
  const placed: DotMove[] = [];
  const seen = new Set<string>();
  for (const move of report.moves) {
    if (!move.inside) continue;
    const key = `${move.dx},${move.dy}`;
    if (seen.has(key)) continue;
    const color = readAt(report.image, report.width, move.dx, move.dy);
    if (color.a <= 0 || !sameColor(color, move.color)) continue;
    seen.add(key);
    placed.push(move);
  }
  return placed;
}

function componentMap(report: DotDeformReport): Int16Array {
  const width = report.width;
  const height = report.height;
  const ids = new Int16Array(width * height).fill(-1);
  let next = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const start = y * width + x;
      if (ids[start] !== -1 || (report.image[start * 4 + 3] ?? 0) === 0) continue;
      const stack = [start];
      ids[start] = next;
      while (stack.length > 0) {
        const current = stack.pop() ?? start;
        const cx = current % width;
        const cy = Math.floor(current / width);
        for (const [ox, oy] of ORTHO_STEPS) {
          const nx = cx + ox;
          const ny = cy + oy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const index = ny * width + nx;
          if (ids[index] !== -1 || (report.image[index * 4 + 3] ?? 0) === 0) continue;
          ids[index] = next;
          stack.push(index);
        }
      }
      next += 1;
    }
  }
  return ids;
}

/**
 * Chooses which movement trails are worth filling.
 * Pieces are 4-connected. A diagonal touch does not join them.
 * Only a short bridge of existing A or B cells is kept, and only one bridge per split.
 * An enclosed hole that does not separate two pieces is left empty, and so is an outer trail.
 */
export function reviewShapeLinks(report: DotDeformReport, fills: DotFillReport): ShapeLinkReport {
  const width = report.width;
  const height = report.height;
  const ids = componentMap(report);
  let components = 0;
  for (let i = 0; i < ids.length; i += 1) if (ids[i] >= components) components = ids[i] + 1;
  const sourceOpaque = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return report.originalClear[y * width + x] === 0;
  };
  const walkable = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const index = y * width + x;
    if ((report.image[index * 4 + 3] ?? 0) > 0) return false;
    return fills.kindA[index] === 1 || fills.kindB[index] === 1;
  };
  const pairs = new Map<string, [number, number]>();
  const bySource = new Map<string, DotMove>();
  for (const move of report.moves) bySource.set(`${move.sx},${move.sy}`, move);
  for (const move of placedMoves(report)) {
    for (const [ox, oy] of MOORE_STEPS) {
      const other = bySource.get(`${move.sx + ox},${move.sy + oy}`);
      if (!other || !other.inside || !dotsShouldStayContinuous(move, other, sourceOpaque)) continue;
      const color = readAt(report.image, width, other.dx, other.dy);
      if (color.a <= 0 || !sameColor(color, other.color)) continue;
      const left = ids[move.dy * width + move.dx] ?? -1;
      const right = ids[other.dy * width + other.dx] ?? -1;
      if (left < 0 || right < 0 || left === right) continue;
      const key = left < right ? `${left},${right}` : `${right},${left}`;
      pairs.set(key, left < right ? [left, right] : [right, left]);
    }
  }
  const shortest = (from: number, to: number): { x: number; y: number }[] | null => {
    const seen = new Int32Array(width * height).fill(-2);
    const queue: number[] = [];
    for (let index = 0; index < ids.length; index += 1) {
      if (ids[index] !== from) continue;
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [ox, oy] of ORTHO_STEPS) {
        const nx = x + ox;
        const ny = y + oy;
        if (!walkable(nx, ny)) continue;
        const next = ny * width + nx;
        if (seen[next] !== -2) continue;
        seen[next] = -1;
        queue.push(next);
      }
    }
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head] ?? 0;
      const x = current % width;
      const y = Math.floor(current / width);
      let depth = 0;
      for (let cursor = current; cursor >= 0; cursor = seen[cursor] ?? -1) depth += 1;
      for (const [ox, oy] of ORTHO_STEPS) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        if (ids[ny * width + nx] === to) {
          const path: { x: number; y: number }[] = [];
          for (let cursor = current; cursor >= 0; cursor = seen[cursor] ?? -1) path.push({ x: cursor % width, y: Math.floor(cursor / width) });
          return path.reverse();
        }
      }
      if (depth >= DOT_LINK_REACH) continue;
      for (const [ox, oy] of ORTHO_STEPS) {
        const nx = x + ox;
        const ny = y + oy;
        if (!walkable(nx, ny)) continue;
        const next = ny * width + nx;
        if (seen[next] !== -2) continue;
        seen[next] = current;
        queue.push(next);
      }
    }
    return null;
  };
  const edges: { from: number; to: number; path: { x: number; y: number }[] }[] = [];
  let distant = 0;
  for (const [from, to] of pairs.values()) {
    const path = shortest(from, to);
    if (!path) {
      distant += 1;
      continue;
    }
    edges.push({ from, to, path });
  }
  edges.sort((left, right) => left.path.length - right.path.length);
  const parent = new Int16Array(components).map((_, index) => index);
  const find = (id: number): number => {
    let cursor = id;
    while (parent[cursor] !== cursor) cursor = parent[cursor] ?? cursor;
    return cursor;
  };
  const chosen: typeof edges = [];
  const spare = new Set<number>();
  for (const edge of edges) {
    const left = find(edge.from);
    const right = find(edge.to);
    if (left === right) {
      for (const cell of edge.path) if (fills.kindA[cell.y * width + cell.x]) spare.add(cell.y * width + cell.x);
      continue;
    }
    parent[left] = right;
    chosen.push(edge);
  }
  const needed = new Map<number, [number, number]>();
  for (const edge of chosen) {
    for (const cell of edge.path) {
      const index = cell.y * width + cell.x;
      if (fills.kindA[index] === 1) needed.set(index, [edge.from, edge.to]);
    }
  }
  const cells: ShapeLinkCell[] = [];
  const counts = { needed: 0, outer: 0, spare: 0, enclosed: 0, distant };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (fills.kindA[index] !== 1) continue;
      const join = needed.get(index);
      if (join) {
        cells.push({ x, y, needed: true, reason: "bridge", joins: join });
        counts.needed += 1;
        continue;
      }
      let reason: ShapeLinkReason = "outer";
      if (spare.has(index)) reason = "spare";
      else {
        let enclosed = true;
        for (const [ox, oy] of ORTHO_STEPS) {
          const nx = x + ox;
          const ny = y + oy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
            enclosed = false;
            break;
          }
          const neighbor = ny * width + nx;
          if ((report.image[neighbor * 4 + 3] ?? 0) === 0 && fills.kindA[neighbor] !== 1) {
            enclosed = false;
            break;
          }
        }
        if (enclosed) reason = "enclosed";
      }
      cells.push({ x, y, needed: false, reason, joins: null });
      if (reason === "spare") counts.spare += 1;
      else if (reason === "enclosed") counts.enclosed += 1;
      else counts.outer += 1;
    }
  }
  return { components, splits: pairs.size, distant, cells, counts };
}

/**
 * Paints the stage-4 gaps, then the movement trails `reviewShapeLinks` kept.
 * Collision gaps stay empty. Colors still come from the existing mix and flow estimate.
 */
export function paintReviewedGaps(report: DotDeformReport, fills: DotFillReport, review = reviewShapeLinks(report, fills)): DotPaintReport {
  const base = paintShapeGaps(report, fills);
  const width = report.width;
  const dots = [...base.dots];
  const fillImage = new Uint8ClampedArray(base.fills);
  const composite = new Uint8ClampedArray(base.composite);
  const used = new Set(dots.map((dot) => dot.y * width + dot.x));
  let skippedTrail = base.counts.skippedTrail;
  for (const cell of review.cells) {
    if (!cell.needed) continue;
    const index = cell.y * width + cell.x;
    if (used.has(index) || fills.kindC[index] === 1) continue;
    if ((base.original[index * 4 + 3] ?? 0) > 0) continue;
    const candidate = fills.candidates.find((item) => item.x === cell.x && item.y === cell.y && item.kind === "A");
    if (!candidate || candidate.kind === "C") continue;
    const before = candidate.before;
    const after = candidate.after;
    if (!before && !after) continue;
    let method: DotFillMethod;
    let color: DotRgb;
    let ratio: number;
    let delta = ZERO_DELTA;
    let distance = 0;
    let reason: DotFillReason;
    const sources: DotFillSource[] = [];
    let flow: DotPaint["flow"];
    if (before && after) {
      method = "both";
      ratio = candidate.beforeAt && candidate.afterAt ? fillRatio(candidate, candidate.beforeAt, candidate.afterAt) : 0.5;
      color = mixDotColor(before, after, ratio);
      delta = colorDelta(after, before);
      distance = ratio;
      reason = "both";
      sources.push(fillSource(candidate, candidate.beforeAt, before), fillSource(candidate, candidate.afterAt, after));
    } else {
      const toward = before ? candidate.beforeAt : candidate.afterAt;
      const known = (before ?? after)!;
      const estimated = estimateFlowColor(candidate, toward, nearbyOriginalDots(report, candidate), known);
      method = estimated.method;
      color = estimated.color;
      ratio = estimated.method === "extrapolate" ? 1 : 0;
      delta = estimated.delta;
      distance = estimated.distance;
      reason = estimated.reason;
      flow = { used: estimated.used, rejected: estimated.rejected };
      const adopted = estimated.method === "extrapolate" ? estimated.used.slice(0, 2) : estimated.used.slice(0, 1);
      for (const sample of adopted) sources.push({ x: sample.x, y: sample.y, sx: sample.sx, sy: sample.sy, color: copyColor(sample.color) });
    }
    if (color.a <= 0) continue;
    used.add(index);
    dots.push({ x: cell.x, y: cell.y, color, gapKind: "A", method, sources, ratio, delta, distance, reason, flow });
    writeAt(fillImage, width, cell.x, cell.y, color);
    writeAt(composite, width, cell.x, cell.y, color);
    skippedTrail -= 1;
  }
  dots.sort((left, right) => left.y - right.y || left.x - right.x);
  let both = 0;
  let copy = 0;
  let extrapolate = 0;
  for (const dot of dots) {
    if (dot.method === "both") both += 1;
    else if (dot.method === "extrapolate") extrapolate += 1;
    else copy += 1;
  }
  const unpainted = base.counts.skippedCollision + base.counts.skippedNone + base.counts.skippedOccupied + base.counts.skippedDuplicate + Math.max(0, skippedTrail) + base.counts.skippedReach;
  return {
    width,
    height: report.height,
    dots,
    original: base.original,
    fills: fillImage,
    composite,
    counts: {
      both,
      copy,
      extrapolate,
      painted: dots.length,
      skippedCollision: base.counts.skippedCollision,
      skippedNone: base.counts.skippedNone,
      skippedOccupied: base.counts.skippedOccupied,
      skippedDuplicate: base.counts.skippedDuplicate,
      skippedTrail: Math.max(0, skippedTrail),
      skippedReach: base.counts.skippedReach,
      unpainted,
    },
  };
}

/** Longest bridge this stage will consider. Anything longer stays open. */
export const DOT_SPAN_LIMIT = 5;

export type HoleKind = "clear" | "pocket" | "between";

export type HoleCell = {
  x: number;
  y: number;
  hole: number;
  kind: HoleKind;
  originallyOpaque: boolean;
  /** Landed pieces touching this hole. */
  regions: number;
  bridged: boolean;
};

export type HoleReport = {
  cells: HoleCell[];
  counts: { holes: number; clear: number; pocket: number; between: number };
};

export type SpanReason = "thin" | "wide" | "thick" | "hole";

export type SpanCell = {
  x: number;
  y: number;
  needed: boolean;
  reason: SpanReason;
  length: number;
  thick: number;
  joins: [number, number] | null;
};

export type SpanReport = {
  reach: number;
  holes: HoleReport;
  cells: SpanCell[];
  counts: { thin: number; wide: number; thick: number; hole: number; needed: number };
};

type BridgeStep = { x: number; y: number };

function cellCornerCost(x: number, y: number, occupied: (x: number, y: number) => boolean): number {
  const right = occupied(x + 1, y);
  const left = occupied(x - 1, y);
  const down = occupied(x, y + 1);
  const up = occupied(x, y - 1);
  const horizontal = right || left;
  const vertical = down || up;
  if (horizontal && vertical) return 6;
  if ((right && left) || (down && up)) return 0;
  if (horizontal || vertical) return 2;
  return 0;
}

function ribbonCost(from: BridgeStep, to: BridgeStep, occupied: (x: number, y: number) => boolean): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return 0;
  const px = -dy;
  const py = dx;
  let cost = 0;
  if (occupied(from.x + px, from.y + py) && occupied(to.x + px, to.y + py)) cost += 8;
  if (occupied(from.x - px, from.y - py) && occupied(to.x - px, to.y - py)) cost += 8;
  return cost;
}

/**
 * One bridge, not both elbows.
 * A cell beside an existing stroke costs more than a cell between two dots.
 */
export function chooseThinBridge(
  width: number,
  height: number,
  starts: readonly BridgeStep[],
  goal: (x: number, y: number) => boolean,
  walkable: (x: number, y: number) => boolean,
  occupied: (x: number, y: number) => boolean,
  reach: number,
): { path: BridgeStep[]; thick: number; cost: number } | null {
  const limit = Math.max(0, Math.min(DOT_SPAN_LIMIT, reach));
  type Node = { x: number; y: number; steps: number; cost: number; thick: number; parent: number };
  const nodes: Node[] = [];
  const queue: number[] = [];
  const best = new Int32Array(width * height).fill(1_000_000_000);
  const push = (node: Omit<Node, "parent">, parent: number) => {
    if (node.x < 0 || node.y < 0 || node.x >= width || node.y >= height) return;
    const index = node.y * width + node.x;
    if (node.cost >= (best[index] ?? 1_000_000_000)) return;
    best[index] = node.cost;
    nodes.push({ ...node, parent });
    queue.push(nodes.length - 1);
  };
  for (const start of starts) {
    if (!walkable(start.x, start.y)) continue;
    const corner = cellCornerCost(start.x, start.y, occupied);
    push({ x: start.x, y: start.y, steps: 1, cost: 10 + corner, thick: corner >= 6 ? 1 : 0 }, -1);
  }
  let winner = -1;
  while (queue.length > 0) {
    let pick = 0;
    for (let index = 1; index < queue.length; index += 1) {
      const left = nodes[queue[pick] ?? 0];
      const right = nodes[queue[index] ?? 0];
      if (left && right && right.cost < left.cost) pick = index;
    }
    const at = queue.splice(pick, 1)[0] ?? -1;
    const current = nodes[at];
    if (!current || current.cost !== best[current.y * width + current.x]) continue;
    let reached = false;
    for (const [ox, oy] of ORTHO_STEPS) if (goal(current.x + ox, current.y + oy)) reached = true;
    if (reached && (winner < 0 || current.cost < (nodes[winner]?.cost ?? 1_000_000_000))) winner = at;
    if (current.steps >= limit) continue;
    for (const [ox, oy] of ORTHO_STEPS) {
      const nx = current.x + ox;
      const ny = current.y + oy;
      if (!walkable(nx, ny)) continue;
      const corner = cellCornerCost(nx, ny, occupied);
      const ribbon = ribbonCost(current, { x: nx, y: ny }, occupied);
      push({
        x: nx,
        y: ny,
        steps: current.steps + 1,
        cost: current.cost + 10 + corner + ribbon,
        thick: current.thick + (corner >= 6 || ribbon > 0 ? 1 : 0),
      }, at);
    }
  }
  const chosen = nodes[winner];
  if (!chosen) return null;
  const path: BridgeStep[] = [];
  const seen = new Set<number>();
  for (let cursor: Node | undefined = chosen; cursor; ) {
    const index = cursor.y * width + cursor.x;
    if (seen.has(index)) break;
    seen.add(index);
    path.push({ x: cursor.x, y: cursor.y });
    cursor = cursor.parent >= 0 ? nodes[cursor.parent] : undefined;
  }
  path.reverse();
  return { path, thick: chosen.thick, cost: chosen.cost };
}

/**
 * Interior empty cells, compared with the source.
 * A cell that was already transparent stays a clear hole.
 * An opaque cell inside one piece stays a pocket.
 * An opaque cell between two landed pieces is a gap opened by the warp.
 */
export function reviewDeformHoles(report: DotDeformReport, fills: DotFillReport): HoleReport {
  const width = report.width;
  const height = report.height;
  const ids = componentMap(report);
  const occupiedAt = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && (report.image[(y * width + x) * 4 + 3] ?? 0) > 0;
  const exterior = new Uint8Array(width * height);
  const stack: number[] = [];
  for (let x = 0; x < width; x += 1) stack.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y += 1) stack.push(y * width, y * width + width - 1);
  while (stack.length > 0) {
    const index = stack.pop() ?? 0;
    if (exterior[index] || occupiedAt(index % width, Math.floor(index / width))) continue;
    exterior[index] = 1;
    const x = index % width;
    const y = Math.floor(index / width);
    for (const [ox, oy] of ORTHO_STEPS) {
      const nx = x + ox;
      const ny = y + oy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || exterior[ny * width + nx]) continue;
      stack.push(ny * width + nx);
    }
  }
  const holeOf = new Int16Array(width * height).fill(-1);
  let holes = 0;
  for (let index = 0; index < holeOf.length; index += 1) {
    if (exterior[index] || occupiedAt(index % width, Math.floor(index / width)) || holeOf[index] !== -1) continue;
    const group = holes;
    holes += 1;
    const pending = [index];
    holeOf[index] = group;
    while (pending.length > 0) {
      const current = pending.pop() ?? index;
      const x = current % width;
      const y = Math.floor(current / width);
      for (const [ox, oy] of ORTHO_STEPS) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (exterior[next] || occupiedAt(nx, ny) || holeOf[next] !== -1) continue;
        holeOf[next] = group;
        pending.push(next);
      }
    }
  }
  const regions = new Map<number, Set<number>>();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const hole = holeOf[y * width + x] ?? -1;
      if (hole < 0) continue;
      const set = regions.get(hole) ?? new Set<number>();
      for (const [ox, oy] of ORTHO_STEPS) {
        const nx = x + ox;
        const ny = y + oy;
        if (!occupiedAt(nx, ny)) continue;
        const id = ids[ny * width + nx] ?? -1;
        if (id >= 0) set.add(id);
      }
      regions.set(hole, set);
    }
  }
  const cells: HoleCell[] = [];
  const counts = { holes, clear: 0, pocket: 0, between: 0 };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const hole = holeOf[index] ?? -1;
      if (hole < 0 || fills.kindC[index] === 1) continue;
      const originallyOpaque = report.originalClear[index] === 0;
      const touching = regions.get(hole)?.size ?? 0;
      const kind: HoleKind = originallyOpaque && touching >= 2 ? "between" : originallyOpaque ? "pocket" : "clear";
      cells.push({ x, y, hole, kind, originallyOpaque, regions: touching, bridged: false });
      if (kind === "clear") counts.clear += 1;
      else if (kind === "between") counts.between += 1;
      else counts.pocket += 1;
    }
  }
  return { cells, counts };
}

function componentTouches(ids: Int16Array, width: number, height: number, from: number, to: number): boolean {
  for (let index = 0; index < ids.length; index += 1) {
    if (ids[index] !== from) continue;
    const x = index % width;
    const y = Math.floor(index / width);
    for (const [ox, oy] of MOORE_STEPS) {
      if (ox === 0 || oy === 0) continue;
      const nx = x + ox;
      const ny = y + oy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (ids[ny * width + nx] === to) return true;
    }
  }
  return false;
}

/**
 * Bridges of up to 3 cells, or up to 5 when asked.
 * A diagonal step never fills both elbows. A 1-dot diagonal touch fills neither.
 * Clear holes are not walked, and nothing longer than 5 cells is built.
 */
export function reviewSpanLinks(report: DotDeformReport, fills: DotFillReport, reach = DOT_LINK_REACH): SpanReport {
  const width = report.width;
  const height = report.height;
  const limit = Math.min(DOT_SPAN_LIMIT, Math.max(1, reach));
  const holes = reviewDeformHoles(report, fills);
  const ids = componentMap(report);
  let components = 0;
  for (let i = 0; i < ids.length; i += 1) if (ids[i] >= components) components = ids[i] + 1;
  const occupiedAt = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && (report.image[(y * width + x) * 4 + 3] ?? 0) > 0;
  const walkable = (x: number, y: number) => {
    if (!occupiedAt(x, y) && x >= 0 && y >= 0 && x < width && y < height) {
      const index = y * width + x;
      if (fills.kindC[index] === 1) return false;
      if (report.originalClear[index] === 1 && fills.kindB[index] !== 1) return false;
      return fills.kindA[index] === 1 || fills.kindB[index] === 1;
    }
    return false;
  };
  const sourceOpaque = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && report.originalClear[y * width + x] === 0;
  const pairs = new Map<string, [number, number]>();
  const apart = new Set<string>();
  const bySource = new Map<string, DotMove>();
  for (const move of report.moves) bySource.set(`${move.sx},${move.sy}`, move);
  for (const move of placedMoves(report)) {
    for (const [ox, oy] of MOORE_STEPS) {
      const other = bySource.get(`${move.sx + ox},${move.sy + oy}`);
      if (!other || !other.inside || !dotsShouldStayContinuous(move, other, sourceOpaque)) continue;
      const color = readAt(report.image, width, other.dx, other.dy);
      if (color.a <= 0 || !sameColor(color, other.color)) continue;
      const leftId = ids[move.dy * width + move.dx] ?? -1;
      const rightId = ids[other.dy * width + other.dx] ?? -1;
      if (leftId < 0 || rightId < 0 || leftId === rightId) continue;
      const key = leftId < rightId ? `${leftId},${rightId}` : `${rightId},${leftId}`;
      pairs.set(key, leftId < rightId ? [leftId, rightId] : [rightId, leftId]);
      const sourceSpan = Math.max(Math.abs(move.sx - other.sx), Math.abs(move.sy - other.sy));
      const landedSpan = Math.max(Math.abs(move.dx - other.dx), Math.abs(move.dy - other.dy));
      if (landedSpan > sourceSpan) apart.add(key);
    }
  }
  const route = (from: number, to: number, allow: (x: number, y: number) => boolean) => {
    const starts: BridgeStep[] = [];
    for (let index = 0; index < ids.length; index += 1) {
      if (ids[index] !== from) continue;
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [ox, oy] of ORTHO_STEPS) if (allow(x + ox, y + oy)) starts.push({ x: x + ox, y: y + oy });
    }
    return chooseThinBridge(
      width,
      height,
      starts,
      (x, y) => x >= 0 && y >= 0 && x < width && y < height && ids[y * width + x] === to,
      allow,
      occupiedAt,
      limit,
    );
  };
  const elbowOnly = (path: readonly BridgeStep[], from: number, to: number) => {
    const cell = path[0];
    if (path.length !== 1 || !cell || !componentTouches(ids, width, height, from, to)) return false;
    let seenFrom = false;
    let seenTo = false;
    for (const [ox, oy] of ORTHO_STEPS) {
      const nx = cell.x + ox;
      const ny = cell.y + oy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const id = ids[ny * width + nx] ?? -1;
      if (id === from) seenFrom = true;
      if (id === to) seenTo = true;
    }
    return seenFrom && seenTo;
  };
  const edges: { from: number; to: number; path: BridgeStep[]; thick: number; hole: boolean }[] = [];
  for (const [from, to] of pairs.values()) {
    const found = route(from, to, walkable);
    if (!found) continue;
    const key = from < to ? `${from},${to}` : `${to},${from}`;
    if (found.path.length > DOT_LINK_REACH && !apart.has(key)) continue;
    if (elbowOnly(found.path, from, to)) continue;
    edges.push({ from, to, path: found.path, thick: found.thick, hole: false });
  }
  edges.sort((left, right) => left.path.length - right.path.length || left.thick - right.thick);
  const parentIds = new Int16Array(components).map((_, index) => index);
  const find = (id: number): number => {
    let cursor = id;
    while (parentIds[cursor] !== cursor) cursor = parentIds[cursor] ?? cursor;
    return cursor;
  };
  const chosen = [];
  for (const edge of edges) {
    const left = find(edge.from);
    const right = find(edge.to);
    if (left === right) continue;
    parentIds[left] = right;
    chosen.push(edge);
  }
  const crossed = new Set<number>();
  for (const edge of chosen) for (const cell of edge.path) crossed.add(cell.y * width + cell.x);
  const groups = new Map<number, HoleCell[]>();
  for (const cell of holes.cells) {
    if (cell.kind !== "between") continue;
    const list = groups.get(cell.hole) ?? [];
    list.push(cell);
    groups.set(cell.hole, list);
  }
  for (const group of groups.values()) {
    if (group.some((cell) => crossed.has(cell.y * width + cell.x))) {
      for (const cell of group) if (crossed.has(cell.y * width + cell.x)) cell.bridged = true;
      continue;
    }
    const member = new Set(group.map((cell) => cell.y * width + cell.x));
    const rims = new Set<number>();
    for (const cell of group) {
      for (const [ox, oy] of ORTHO_STEPS) {
        if (!occupiedAt(cell.x + ox, cell.y + oy)) continue;
        const id = ids[(cell.y + oy) * width + cell.x + ox] ?? -1;
        if (id >= 0) rims.add(id);
      }
    }
    const rimList = [...rims];
    const from = rimList[0];
    const to = rimList[1];
    if (from === undefined || to === undefined) continue;
    const found = route(from, to, (x, y) => x >= 0 && y >= 0 && x < width && y < height && member.has(y * width + x));
    if (!found || elbowOnly(found.path, from, to)) continue;
    chosen.push({ from, to, path: found.path, thick: found.thick, hole: true });
    for (const cell of found.path) {
      crossed.add(cell.y * width + cell.x);
      const hole = holes.cells.find((item) => item.x === cell.x && item.y === cell.y);
      if (hole) hole.bridged = true;
    }
  }
  const cells: SpanCell[] = [];
  const counts = { thin: 0, wide: 0, thick: 0, hole: 0, needed: 0 };
  const seenCells = new Set<number>();
  for (const edge of chosen) {
    for (const cell of edge.path) {
      const index = cell.y * width + cell.x;
      if (fills.kindA[index] !== 1 || seenCells.has(index)) continue;
      seenCells.add(index);
      const reason: SpanReason = edge.hole ? "hole" : edge.path.length > DOT_LINK_REACH ? "wide" : edge.thick > 0 ? "thick" : "thin";
      cells.push({ x: cell.x, y: cell.y, needed: true, reason, length: edge.path.length, thick: edge.thick, joins: [edge.from, edge.to] });
      counts[reason] += 1;
      counts.needed += 1;
    }
  }
  return { reach: limit, holes, cells, counts };
}

/** Stage-4 paint, plus the spans selected for this reach. Collision cells and clear holes stay empty. */
export function paintSpanGaps(report: DotDeformReport, fills: DotFillReport, reach = DOT_LINK_REACH): DotPaintReport {
  const span = reviewSpanLinks(report, fills, reach);
  const base = paintShapeGaps(report, fills);
  const width = report.width;
  const dots = [...base.dots];
  const fillImage = new Uint8ClampedArray(base.fills);
  const composite = new Uint8ClampedArray(base.composite);
  const used = new Set(dots.map((dot) => dot.y * width + dot.x));
  let skippedTrail = base.counts.skippedTrail;
  for (const cell of span.cells) {
    const index = cell.y * width + cell.x;
    if (used.has(index) || fills.kindC[index] === 1 || report.originalClear[index] === 1) continue;
    if ((base.original[index * 4 + 3] ?? 0) > 0) continue;
    const candidate = fills.candidates.find((item) => item.x === cell.x && item.y === cell.y && item.kind === "A");
    if (!candidate) continue;
    const before = candidate.before;
    const after = candidate.after;
    if (!before && !after) continue;
    let method: DotFillMethod;
    let color: DotRgb;
    let ratio: number;
    let delta = ZERO_DELTA;
    let distance = 0;
    let reason: DotFillReason;
    const sources: DotFillSource[] = [];
    let flow: DotPaint["flow"];
    if (before && after) {
      method = "both";
      ratio = candidate.beforeAt && candidate.afterAt ? fillRatio(candidate, candidate.beforeAt, candidate.afterAt) : 0.5;
      color = mixDotColor(before, after, ratio);
      delta = colorDelta(after, before);
      distance = ratio;
      reason = "both";
      sources.push(fillSource(candidate, candidate.beforeAt, before), fillSource(candidate, candidate.afterAt, after));
    } else {
      const toward = before ? candidate.beforeAt : candidate.afterAt;
      const known = (before ?? after)!;
      const estimated = estimateFlowColor(candidate, toward, nearbyOriginalDots(report, candidate), known);
      method = estimated.method;
      color = estimated.color;
      ratio = estimated.method === "extrapolate" ? 1 : 0;
      delta = estimated.delta;
      distance = estimated.distance;
      reason = estimated.reason;
      flow = { used: estimated.used, rejected: estimated.rejected };
      const adopted = estimated.method === "extrapolate" ? estimated.used.slice(0, 2) : estimated.used.slice(0, 1);
      for (const sample of adopted) sources.push({ x: sample.x, y: sample.y, sx: sample.sx, sy: sample.sy, color: copyColor(sample.color) });
    }
    if (color.a <= 0) continue;
    used.add(index);
    dots.push({ x: cell.x, y: cell.y, color, gapKind: "A", method, sources, ratio, delta, distance, reason, flow });
    writeAt(fillImage, width, cell.x, cell.y, color);
    writeAt(composite, width, cell.x, cell.y, color);
    skippedTrail -= 1;
  }
  dots.sort((left, right) => left.y - right.y || left.x - right.x);
  let both = 0;
  let copy = 0;
  let extrapolate = 0;
  for (const dot of dots) {
    if (dot.method === "both") both += 1;
    else if (dot.method === "extrapolate") extrapolate += 1;
    else copy += 1;
  }
  return {
    width,
    height: report.height,
    dots,
    original: base.original,
    fills: fillImage,
    composite,
    counts: {
      both,
      copy,
      extrapolate,
      painted: dots.length,
      skippedCollision: base.counts.skippedCollision,
      skippedNone: base.counts.skippedNone,
      skippedOccupied: base.counts.skippedOccupied,
      skippedDuplicate: base.counts.skippedDuplicate,
      skippedTrail: Math.max(0, skippedTrail),
      skippedReach: base.counts.skippedReach,
      unpainted: base.counts.skippedCollision + base.counts.skippedNone + base.counts.skippedOccupied + base.counts.skippedDuplicate + Math.max(0, skippedTrail) + base.counts.skippedReach,
    },
  };
}

export type LocalSplitCell = {
  x: number;
  y: number;
  length: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
};

export type LocalSplitReport = {
  /** Source neighbors that landed in different 4-connected pieces. */
  pairs: number;
  /** Those pairs whose vacated gap is longer than 3 cells. */
  skippedFar: number;
  /** One-cell elbows on a 1-dot stroke. Filling them would thicken the stroke. */
  skippedThin: number;
  cells: LocalSplitCell[];
};

function orthoDegree(report: DotDeformReport, x: number, y: number): number {
  let count = 0;
  for (const [ox, oy] of ORTHO_STEPS) {
    const nx = x + ox;
    const ny = y + oy;
    if (nx < 0 || ny < 0 || nx >= report.width || ny >= report.height) continue;
    if ((report.image[(ny * report.width + nx) * 4 + 3] ?? 0) > 0) count += 1;
  }
  return count;
}

/**
 * Bridges each originally continuous pair that the piece-level bridge skipped.
 * The wide puru crack is many 1- or 2-cell gaps, not one gap longer than 3.
 * A pair farther than 3 stays open. A single elbow on a 1-dot stroke stays open.
 */
export function reviewLocalSplits(report: DotDeformReport, fills: DotFillReport): LocalSplitReport {
  const width = report.width;
  const height = report.height;
  const ids = componentMap(report);
  const occupiedAt = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && (report.image[(y * width + x) * 4 + 3] ?? 0) > 0;
  const walkable = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height || occupiedAt(x, y)) return false;
    const index = y * width + x;
    if (fills.kindC[index] === 1) return false;
    if (report.originalClear[index] === 1 && fills.kindB[index] !== 1) return false;
    return fills.kindA[index] === 1 || fills.kindB[index] === 1;
  };
  const sourceOpaque = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && report.originalClear[y * width + x] === 0;
  const bySource = new Map<string, DotMove>();
  for (const move of report.moves) bySource.set(`${move.sx},${move.sy}`, move);
  const cells = new Map<number, LocalSplitCell>();
  let pairs = 0;
  let skippedFar = 0;
  let skippedThin = 0;
  for (const move of placedMoves(report)) {
    for (const [ox, oy] of MOORE_STEPS) {
      const other = bySource.get(`${move.sx + ox},${move.sy + oy}`);
      if (!other || other.sy < move.sy || (other.sy === move.sy && other.sx <= move.sx)) continue;
      if (!other.inside || !dotsShouldStayContinuous(move, other, sourceOpaque)) continue;
      const color = readAt(report.image, width, other.dx, other.dy);
      if (color.a <= 0 || !sameColor(color, other.color)) continue;
      const left = ids[move.dy * width + move.dx] ?? -1;
      const right = ids[other.dy * width + other.dx] ?? -1;
      if (left < 0 || right < 0 || left === right) continue;
      pairs += 1;
      const starts: { x: number; y: number }[] = [];
      for (const [sx, sy] of ORTHO_STEPS) if (walkable(move.dx + sx, move.dy + sy)) starts.push({ x: move.dx + sx, y: move.dy + sy });
      const found = chooseThinBridge(width, height, starts, (x, y) => x === other.dx && y === other.dy, walkable, occupiedAt, DOT_LINK_REACH);
      if (!found || found.path.length === 0 || found.path.length > DOT_LINK_REACH) {
        skippedFar += 1;
        continue;
      }
      const apart = Math.max(Math.abs(move.dx - other.dx), Math.abs(move.dy - other.dy));
      if (found.path.length === 1 && apart === 1 && orthoDegree(report, move.dx, move.dy) <= 1 && orthoDegree(report, other.dx, other.dy) <= 1) {
        skippedThin += 1;
        continue;
      }
      for (const cell of found.path) {
        const index = cell.y * width + cell.x;
        if (fills.kindA[index] !== 1) continue;
        const previous = cells.get(index);
        if (previous && previous.length <= found.path.length) continue;
        cells.set(index, { x: cell.x, y: cell.y, length: found.path.length, fromX: move.dx, fromY: move.dy, toX: other.dx, toY: other.dy });
      }
    }
  }
  return { pairs, skippedFar, skippedThin, cells: [...cells.values()].sort((left, right) => left.y - right.y || left.x - right.x) };
}

/** Stage-4 paint, plus one short bridge for every local split. Nothing longer than 3 cells is added. */
export function paintLocalSplits(report: DotDeformReport, fills: DotFillReport, review = reviewLocalSplits(report, fills)): DotPaintReport {
  const base = paintShapeGaps(report, fills);
  const width = report.width;
  const dots = [...base.dots];
  const fillImage = new Uint8ClampedArray(base.fills);
  const composite = new Uint8ClampedArray(base.composite);
  const used = new Set(dots.map((dot) => dot.y * width + dot.x));
  let skippedTrail = base.counts.skippedTrail;
  for (const cell of review.cells) {
    const index = cell.y * width + cell.x;
    if (cell.length > DOT_LINK_REACH || used.has(index) || fills.kindC[index] === 1 || report.originalClear[index] === 1) continue;
    if ((base.original[index * 4 + 3] ?? 0) > 0) continue;
    const candidate = fills.candidates.find((item) => item.x === cell.x && item.y === cell.y && item.kind === "A");
    if (!candidate) continue;
    const before = candidate.before;
    const after = candidate.after;
    if (!before && !after) continue;
    let method: DotFillMethod;
    let color: DotRgb;
    let ratio: number;
    let delta = ZERO_DELTA;
    let distance = 0;
    let reason: DotFillReason;
    const sources: DotFillSource[] = [];
    let flow: DotPaint["flow"];
    if (before && after) {
      method = "both";
      ratio = candidate.beforeAt && candidate.afterAt ? fillRatio(candidate, candidate.beforeAt, candidate.afterAt) : 0.5;
      color = mixDotColor(before, after, ratio);
      delta = colorDelta(after, before);
      distance = ratio;
      reason = "both";
      sources.push(fillSource(candidate, candidate.beforeAt, before), fillSource(candidate, candidate.afterAt, after));
    } else {
      const toward = before ? candidate.beforeAt : candidate.afterAt;
      const known = (before ?? after)!;
      const estimated = estimateFlowColor(candidate, toward, nearbyOriginalDots(report, candidate), known);
      method = estimated.method;
      color = estimated.color;
      ratio = estimated.method === "extrapolate" ? 1 : 0;
      delta = estimated.delta;
      distance = estimated.distance;
      reason = estimated.reason;
      flow = { used: estimated.used, rejected: estimated.rejected };
      const adopted = estimated.method === "extrapolate" ? estimated.used.slice(0, 2) : estimated.used.slice(0, 1);
      for (const sample of adopted) sources.push({ x: sample.x, y: sample.y, sx: sample.sx, sy: sample.sy, color: copyColor(sample.color) });
    }
    if (color.a <= 0) continue;
    used.add(index);
    dots.push({ x: cell.x, y: cell.y, color, gapKind: "A", method, sources, ratio, delta, distance, reason, flow });
    writeAt(fillImage, width, cell.x, cell.y, color);
    writeAt(composite, width, cell.x, cell.y, color);
    skippedTrail -= 1;
  }
  dots.sort((left, right) => left.y - right.y || left.x - right.x);
  let both = 0;
  let copy = 0;
  let extrapolate = 0;
  for (const dot of dots) {
    if (dot.method === "both") both += 1;
    else if (dot.method === "extrapolate") extrapolate += 1;
    else copy += 1;
  }
  return {
    width,
    height: report.height,
    dots,
    original: base.original,
    fills: fillImage,
    composite,
    counts: {
      both,
      copy,
      extrapolate,
      painted: dots.length,
      skippedCollision: base.counts.skippedCollision,
      skippedNone: base.counts.skippedNone,
      skippedOccupied: base.counts.skippedOccupied,
      skippedDuplicate: base.counts.skippedDuplicate,
      skippedTrail: Math.max(0, skippedTrail),
      skippedReach: base.counts.skippedReach,
      unpainted: base.counts.skippedCollision + base.counts.skippedNone + base.counts.skippedOccupied + base.counts.skippedDuplicate + Math.max(0, skippedTrail) + base.counts.skippedReach,
    },
  };
}

export const DOT_GAP_COLOR: DotRgb = { r: 255, g: 43, b: 214, a: 255 };
export const DOT_HIT_COLOR: DotRgb = { r: 61, g: 255, b: 224, a: 255 };
export const DOT_WIDE_COLOR: DotRgb = { r: 255, g: 220, b: 80, a: 255 };
export const DOT_THICK_COLOR: DotRgb = { r: 255, g: 120, b: 40, a: 255 };
export const DOT_CLEAR_HOLE: DotRgb = { r: 70, g: 74, b: 88, a: 255 };
export const DOT_BRIDGE_COLOR: DotRgb = { r: 255, g: 196, b: 48, a: 255 };
export const DOT_LOST_COLOR: DotRgb = { r: 176, g: 92, b: 255, a: 255 };
export const DOT_SKIP_COLOR: DotRgb = { r: 128, g: 128, b: 136, a: 255 };
export const DOT_BOTH_MARK: DotRgb = { r: 120, g: 230, b: 255, a: 255 };
export const DOT_COPY_MARK: DotRgb = { r: 255, g: 150, b: 40, a: 255 };
export const DOT_EXTRAPOLATE_MARK: DotRgb = { r: 150, g: 255, b: 120, a: 255 };
export const DOT_REJECT_MARK: DotRgb = { r: 90, g: 150, b: 255, a: 255 };
export const DOT_FLOW_LINK: DotRgb = { r: 255, g: 214, b: 70, a: 255 };
export const DOT_NEEDED_COLOR: DotRgb = { r: 70, g: 230, b: 120, a: 255 };
export const DOT_ENCLOSED_COLOR: DotRgb = { r: 90, g: 140, b: 255, a: 255 };
export const DOT_SPARE_COLOR: DotRgb = { r: 210, g: 140, b: 60, a: 255 };
export const DOT_DEBUG_SCALE = 6;
export const DOT_DEBUG_GAP = 4;
export const DOT_DEBUG_PANELS = ["source", "result", "moves", "gaps", "collisions", "bridges", "lost", "candidates", "fill", "composite", "both", "copy", "extrapolate", "skipped", "stage3", "flow", "used", "rejected", "flow-extrapolate", "flow-copy", "flow-skipped", "linked", "needed", "unneeded", "holes", "reach3", "reach5", "hole-filled", "hole-open", "thin", "thick", "local", "local-mark"] as const;

function paintCell(sheet: Uint8ClampedArray, sheetW: number, originX: number, originY: number, x: number, y: number, scale: number, color: DotRgb): void {
  for (let py = 0; py < scale; py += 1) {
    for (let px = 0; px < scale; px += 1) {
      writeAt(sheet, sheetW, originX + x * scale + px, originY + y * scale + py, color);
    }
  }
}

function paintMarked(sheet: Uint8ClampedArray, sheetW: number, originX: number, originY: number, x: number, y: number, scale: number, color: DotRgb, mark: DotRgb): void {
  for (let py = 0; py < scale; py += 1) {
    for (let px = 0; px < scale; px += 1) {
      const edge = scale > 1 && (py === 0 || px === 0 || py === scale - 1 || px === scale - 1);
      writeAt(sheet, sheetW, originX + x * scale + px, originY + y * scale + py, edge ? mark : color);
    }
  }
}

function paintLine(sheet: Uint8ClampedArray, sheetW: number, sheetH: number, x0: number, y0: number, x1: number, y1: number, color: DotRgb): void {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < sheetW + sheetH; guard += 1) {
    if (x >= 0 && y >= 0 && x < sheetW && y < sheetH) writeAt(sheet, sheetW, x, y, color);
    if (x === x1 && y === y1) break;
    const doubled = 2 * err;
    if (doubled > -dy) {
      err -= dy;
      x += sx;
    }
    if (doubled < dx) {
      err += dx;
      y += sy;
    }
  }
}

/** Detection panels, the stage-4 fill, and the surrounding-flow comparison. */
export function dotDeformDebugSheet(source: Uint8ClampedArray, report: DotDeformReport, scale = DOT_DEBUG_SCALE, fillsOverride?: DotFillReport): { rgba: Uint8ClampedArray; width: number; height: number } {
  const fills = fillsOverride ?? detectShapeGaps(report);
  const painted = paintShapeGaps(report, fills);
  const stage3 = paintShapeGaps(report, fills, { trailCopy: true });
  const flowed = paintShapeGaps(report, fills, { flow: "around" });
  const review = reviewShapeLinks(report, fills);
  const linked = paintReviewedGaps(report, fills, review);
  const span3 = reviewSpanLinks(report, fills, 3);
  const span5 = reviewSpanLinks(report, fills, 5);
  const reach3 = paintSpanGaps(report, fills, 3);
  const reach5 = paintSpanGaps(report, fills, 5);
  const localReview = reviewLocalSplits(report, fills);
  const local = paintLocalSplits(report, fills, localReview);
  const panelW = report.width * scale;
  const panelH = report.height * scale;
  const width = DOT_DEBUG_PANELS.length * panelW + (DOT_DEBUG_PANELS.length - 1) * DOT_DEBUG_GAP;
  const height = panelH;
  const rgba = new Uint8ClampedArray(width * height * 4);
  const ground = { r: 22, g: 18, b: 16, a: 255 };
  for (let i = 0; i < width * height; i += 1) writeAt(rgba, width, i % width, Math.floor(i / width), ground);
  const origin = (panel: number) => panel * (panelW + DOT_DEBUG_GAP);
  const kindColor = (kind: DotFillKind) => (kind === "A" ? DOT_GAP_COLOR : kind === "B" ? DOT_BRIDGE_COLOR : DOT_LOST_COLOR);
  const paintAt = new Map<number, DotPaint>();
  const flowAt = new Map<number, DotPaint>();
  const linkAt = new Map<number, ShapeLinkCell>();
  const holeAt = new Map<number, HoleCell>();
  const span3At = new Map<number, SpanCell>();
  const span5At = new Map<number, SpanCell>();
  const localAt = new Map<number, LocalSplitCell>();
  for (const dot of painted.dots) paintAt.set(dot.y * report.width + dot.x, dot);
  for (const dot of flowed.dots) flowAt.set(dot.y * report.width + dot.x, dot);
  for (const cell of review.cells) linkAt.set(cell.y * report.width + cell.x, cell);
  for (const cell of span5.holes.cells) holeAt.set(cell.y * report.width + cell.x, cell);
  for (const cell of span3.cells) span3At.set(cell.y * report.width + cell.x, cell);
  for (const cell of span5.cells) span5At.set(cell.y * report.width + cell.x, cell);
  for (const cell of localReview.cells) localAt.set(cell.y * report.width + cell.x, cell);
  for (let y = 0; y < report.height; y += 1) {
    for (let x = 0; x < report.width; x += 1) {
      const index = y * report.width + x;
      const src = readAt(source, report.width, x, y);
      const out = readAt(report.image, report.width, x, y);
      const joined = readAt(painted.composite, report.width, x, y);
      const around = readAt(flowed.composite, report.width, x, y);
      const joinedNow = readAt(linked.composite, report.width, x, y);
      const near = readAt(reach3.composite, report.width, x, y);
      const far = readAt(reach5.composite, report.width, x, y);
      const localColor = readAt(local.composite, report.width, x, y);
      const previous = readAt(stage3.composite, report.width, x, y);
      const fill = paintAt.get(index) ?? null;
      const flow = flowAt.get(index) ?? null;
      const link = linkAt.get(index) ?? null;
      const hole = holeAt.get(index) ?? null;
      const nearSpan = span3At.get(index) ?? null;
      const farSpan = span5At.get(index) ?? null;
      const localCell = localAt.get(index) ?? null;
      const kind: DotFillKind | null = fills.kindA[index] ? "A" : fills.kindB[index] ? "B" : fills.kindC[index] ? "C" : null;
      const dot = out.a > 0 ? out : ground;
      const mixed = joined.a > 0 ? joined : ground;
      const flowedColor = around.a > 0 ? around : ground;
      paintCell(rgba, width, origin(0), 0, x, y, scale, src.a > 0 ? src : ground);
      paintCell(rgba, width, origin(1), 0, x, y, scale, dot);
      paintCell(rgba, width, origin(2), 0, x, y, scale, dot);
      paintCell(rgba, width, origin(3), 0, x, y, scale, kind === "A" ? DOT_GAP_COLOR : dot);
      paintCell(rgba, width, origin(4), 0, x, y, scale, report.collision[index] ? DOT_HIT_COLOR : dot);
      paintCell(rgba, width, origin(5), 0, x, y, scale, kind === "B" ? DOT_BRIDGE_COLOR : dot);
      paintCell(rgba, width, origin(6), 0, x, y, scale, kind === "C" ? DOT_LOST_COLOR : dot);
      paintCell(rgba, width, origin(7), 0, x, y, scale, kind ? kindColor(kind) : dot);
      paintCell(rgba, width, origin(8), 0, x, y, scale, fill ? fill.color : ground);
      paintCell(rgba, width, origin(9), 0, x, y, scale, mixed);
      if (fill?.method === "both") paintMarked(rgba, width, origin(10), 0, x, y, scale, fill.color, DOT_BOTH_MARK);
      else paintCell(rgba, width, origin(10), 0, x, y, scale, ground);
      if (fill?.method === "copy") paintMarked(rgba, width, origin(11), 0, x, y, scale, fill.color, DOT_COPY_MARK);
      else paintCell(rgba, width, origin(11), 0, x, y, scale, ground);
      if (fill?.method === "extrapolate") paintMarked(rgba, width, origin(12), 0, x, y, scale, fill.color, DOT_EXTRAPOLATE_MARK);
      else paintCell(rgba, width, origin(12), 0, x, y, scale, ground);
      const skipped = kind && !fill ? (kind === "C" ? DOT_LOST_COLOR : kind === "A" ? DOT_GAP_COLOR : DOT_SKIP_COLOR) : ground;
      paintCell(rgba, width, origin(13), 0, x, y, scale, skipped);
      paintCell(rgba, width, origin(14), 0, x, y, scale, previous.a > 0 ? previous : ground);
      paintCell(rgba, width, origin(15), 0, x, y, scale, flowedColor);
      paintCell(rgba, width, origin(16), 0, x, y, scale, dot);
      paintCell(rgba, width, origin(17), 0, x, y, scale, dot);
      if (flow?.method === "extrapolate") paintMarked(rgba, width, origin(18), 0, x, y, scale, flow.color, DOT_EXTRAPOLATE_MARK);
      else paintCell(rgba, width, origin(18), 0, x, y, scale, ground);
      if (flow?.method === "copy") paintMarked(rgba, width, origin(19), 0, x, y, scale, flow.color, DOT_COPY_MARK);
      else paintCell(rgba, width, origin(19), 0, x, y, scale, ground);
      const flowSkipped = kind && !flow ? (kind === "C" ? DOT_LOST_COLOR : kind === "A" ? DOT_GAP_COLOR : DOT_SKIP_COLOR) : ground;
      paintCell(rgba, width, origin(20), 0, x, y, scale, flowSkipped);
      paintCell(rgba, width, origin(21), 0, x, y, scale, joinedNow.a > 0 ? joinedNow : ground);
      if (link?.needed) paintCell(rgba, width, origin(22), 0, x, y, scale, DOT_NEEDED_COLOR);
      else paintCell(rgba, width, origin(22), 0, x, y, scale, dot);
      const unneeded = link && !link.needed ? (link.reason === "enclosed" ? DOT_ENCLOSED_COLOR : link.reason === "spare" ? DOT_SPARE_COLOR : DOT_GAP_COLOR) : null;
      paintCell(rgba, width, origin(23), 0, x, y, scale, unneeded ?? dot);
      const holeColor = hole ? (hole.kind === "clear" ? DOT_CLEAR_HOLE : hole.kind === "between" ? DOT_GAP_COLOR : DOT_ENCLOSED_COLOR) : null;
      paintCell(rgba, width, origin(24), 0, x, y, scale, holeColor ?? dot);
      paintCell(rgba, width, origin(25), 0, x, y, scale, near.a > 0 ? near : ground);
      paintCell(rgba, width, origin(26), 0, x, y, scale, far.a > 0 ? far : ground);
      paintCell(rgba, width, origin(27), 0, x, y, scale, hole?.bridged ? DOT_NEEDED_COLOR : dot);
      paintCell(rgba, width, origin(28), 0, x, y, scale, hole && !hole.bridged ? holeColor ?? DOT_SKIP_COLOR : dot);
      const span = farSpan ?? nearSpan;
      paintCell(rgba, width, origin(29), 0, x, y, scale, span && (span.reason === "thin" || span.reason === "hole") ? DOT_NEEDED_COLOR : dot);
      paintCell(rgba, width, origin(30), 0, x, y, scale, span && (span.reason === "thick" || span.reason === "wide") ? DOT_THICK_COLOR : dot);
      paintCell(rgba, width, origin(31), 0, x, y, scale, localColor.a > 0 ? localColor : ground);
      paintCell(rgba, width, origin(32), 0, x, y, scale, localCell ? DOT_NEEDED_COLOR : dot);
    }
  }
  const center = (panel: number, x: number, y: number) => ({
    x: origin(panel) + x * scale + Math.floor(scale / 2),
    y: y * scale + Math.floor(scale / 2),
  });
  for (const dot of flowed.dots) {
    const target = center(16, dot.x, dot.y);
    for (const sample of dot.flow?.used ?? []) {
      const at = center(16, sample.x, sample.y);
      paintLine(rgba, width, height, target.x, target.y, at.x, at.y, DOT_FLOW_LINK);
    }
    const rejectedTarget = center(17, dot.x, dot.y);
    for (const sample of dot.flow?.rejected ?? []) {
      const at = center(17, sample.x, sample.y);
      paintLine(rgba, width, height, rejectedTarget.x, rejectedTarget.y, at.x, at.y, DOT_REJECT_MARK);
    }
  }
  for (let y = 0; y < report.height; y += 1) {
    for (let x = 0; x < report.width; x += 1) {
      const out = readAt(report.image, report.width, x, y);
      if (out.a > 0) {
        paintCell(rgba, width, origin(16), 0, x, y, scale, out);
        paintCell(rgba, width, origin(17), 0, x, y, scale, out);
      }
    }
  }
  for (const dot of flowed.dots) {
    for (const sample of dot.flow?.used ?? []) paintMarked(rgba, width, origin(16), 0, sample.x, sample.y, scale, sample.color, DOT_FLOW_LINK);
    paintCell(rgba, width, origin(16), 0, dot.x, dot.y, scale, dot.color);
    for (const sample of dot.flow?.rejected ?? []) paintMarked(rgba, width, origin(17), 0, sample.x, sample.y, scale, sample.color, DOT_REJECT_MARK);
    paintCell(rgba, width, origin(17), 0, dot.x, dot.y, scale, dot.color);
  }
  return { rgba, width, height };
}

function put(rgba: Uint8ClampedArray, x: number, y: number, color: DotRgb): void {
  if (x < 0 || y < 0 || x >= DOT_LOGIC || y >= DOT_LOGIC) return;
  writeAt(rgba, DOT_LOGIC, x, y, color);
}

/** Solid block on a clear ground. */
export function dotFixtureRect(): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
  const color = { r: 220, g: 48, b: 72, a: 255 };
  for (let y = 12; y < 20; y += 1) for (let x = 8; x < 18; x += 1) put(rgba, x, y, color);
  return rgba;
}

/** One horizontal run of distinct colors. */
export function dotFixtureLine(): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
  const colors: DotRgb[] = [
    { r: 220, g: 40, b: 40, a: 255 },
    { r: 255, g: 140, b: 30, a: 255 },
    { r: 250, g: 220, b: 40, a: 255 },
    { r: 80, g: 220, b: 60, a: 255 },
    { r: 40, g: 200, b: 220, a: 255 },
    { r: 50, g: 80, b: 230, a: 255 },
  ];
  for (let x = 6; x <= 25; x += 1) put(rgba, x, 16, colors[(x - 6) % colors.length] ?? colors[0]!);
  return rgba;
}

/** One-dot-wide arch. Repeated samples stay a single cell. */
export function dotFixtureCurve(): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
  const color = { r: 245, g: 245, b: 250, a: 255 };
  for (let step = 0; step <= 20; step += 1) {
    const t = step / 20;
    const x = Math.round(6 + t * 20);
    const y = Math.round(22 - Math.sin(t * Math.PI) * 12);
    put(rgba, x, y, color);
  }
  return rgba;
}

/** Thin limb. Root and tip have different colors. */
export function dotFixtureTail(): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
  for (let x = 3; x <= 26; x += 1) {
    const t = (x - 3) / 23;
    put(rgba, x, 18, { r: Math.round(180 + t * 60), g: Math.round(70 + t * 130), b: Math.round(40 + t * 40), a: 255 });
  }
  return rgba;
}

export function opaqueCount(rgba: Uint8ClampedArray): number {
  let count = 0;
  for (let i = 3; i < rgba.length; i += 4) if ((rgba[i] ?? 0) > 0) count += 1;
  return count;
}

/** A bent ramp from red to yellow, with a blue dot beside it and a purple dot across clear space. */
export function dotFixtureBend(): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
  const ramp: Array<[number, number, number, number, number]> = [
    [8, 10, 180, 40, 40],
    [9, 10, 200, 80, 40],
    [10, 10, 220, 120, 36],
    [10, 11, 235, 160, 34],
    [10, 12, 250, 200, 40],
  ];
  for (const [x, y, r, g, b] of ramp) put(rgba, x, y, { r, g, b, a: 255 });
  put(rgba, 11, 10, { r: 40, g: 70, b: 220, a: 255 });
  put(rgba, 8, 14, { r: 180, g: 40, b: 210, a: 255 });
  return rgba;
}

/** A red block beside a blue block, one clear column between them. */
export function dotFixtureRegions(): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
  for (let y = 14; y <= 16; y += 1) {
    for (let x = 8; x <= 11; x += 1) put(rgba, x, y, { r: 220, g: 48, b: 72, a: 255 });
    for (let x = 13; x <= 16; x += 1) put(rgba, x, y, { r: 40, g: 80, b: 220, a: 255 });
  }
  return rgba;
}

/** One flat color, with nothing else nearby. */
export function dotFixtureFlat(): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
  for (let y = 12; y <= 16; y += 1) for (let x = 8; x <= 13; x += 1) put(rgba, x, y, { r: 220, g: 48, b: 72, a: 255 });
  return rgba;
}
