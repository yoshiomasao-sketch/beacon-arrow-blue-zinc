/**
 * Verification-only outline match.
 * Not saved, and not part of the live search score.
 */

export const CHAMFER_EDGE = 128;
/** Same cutoff as the saved Sobel features. */
export const CHAMFER_MAG = 18;
const CHAMFER_ALPHA = 16;
/** Fewer marks than this cannot be compared. */
export const CHAMFER_MIN = 12;
/**
 * A point farther than this counts as this far, not farther.
 * 32px is a quarter of the 128px canvas.
 */
export const CHAMFER_CAP = 32;
const ORTHO = 3;
const DIAG = 4;

export function placedBox(width: number, height: number, edge = CHAMFER_EDGE): { x: number; y: number; w: number; h: number } {
  const long = Math.max(1, width, height);
  const scale = edge / long;
  const w = Math.max(1, Math.min(edge, Math.round(width * scale)));
  const h = Math.max(1, Math.min(edge, Math.round(height * scale)));
  return { x: Math.floor((edge - w) / 2), y: Math.floor((edge - h) / 2), w, h };
}

function sampleCanvas(data: ArrayLike<number>, width: number, height: number): Uint8ClampedArray {
  const box = placedBox(width, height);
  const canvas = new Uint8ClampedArray(CHAMFER_EDGE * CHAMFER_EDGE * 4);
  for (let y = 0; y < box.h; y += 1) {
    const sy = Math.min(height - 1, Math.floor(((y + 0.5) * height) / box.h));
    for (let x = 0; x < box.w; x += 1) {
      const sx = Math.min(width - 1, Math.floor(((x + 0.5) * width) / box.w));
      const src = (sy * width + sx) * 4;
      const dst = ((box.y + y) * CHAMFER_EDGE + box.x + x) * 4;
      canvas[dst] = data[src] ?? 0;
      canvas[dst + 1] = data[src + 1] ?? 0;
      canvas[dst + 2] = data[src + 2] ?? 0;
      canvas[dst + 3] = data[src + 3] ?? 0;
    }
  }
  return canvas;
}

/** Binary Sobel mask on the shared 128px canvas. 1 is an edge. */
export function chamferMask(data: ArrayLike<number>, width: number, height: number): Uint8Array {
  const canvas = sampleCanvas(data, width, height);
  const count = CHAMFER_EDGE * CHAMFER_EDGE;
  const gray = new Float64Array(count);
  const live = new Uint8Array(count);
  for (let index = 0; index < count; index += 1) {
    const offset = index * 4;
    if ((canvas[offset + 3] ?? 0) < CHAMFER_ALPHA) continue;
    live[index] = 1;
    gray[index] = 0.299 * (canvas[offset] ?? 0) + 0.587 * (canvas[offset + 1] ?? 0) + 0.114 * (canvas[offset + 2] ?? 0);
  }
  const edge = new Uint8Array(count);
  const size = CHAMFER_EDGE;
  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      const index = y * size + x;
      if (!live[index]) continue;
      const gx =
        -gray[index - size - 1]! + gray[index - size + 1]! +
        -2 * gray[index - 1]! + 2 * gray[index + 1]! +
        -gray[index + size - 1]! + gray[index + size + 1]!;
      const gy =
        -gray[index - size - 1]! - 2 * gray[index - size]! - gray[index - size + 1]! +
        gray[index + size - 1]! + 2 * gray[index + size]! + gray[index + size + 1]!;
      if (Math.hypot(gx, gy) < CHAMFER_MAG) continue;
      edge[index] = 1;
    }
  }
  return edge;
}

function edgeCount(mask: Uint8Array): number {
  let count = 0;
  for (let index = 0; index < mask.length; index += 1) if (mask[index]) count += 1;
  return count;
}

/** Two-pass chamfer. Values are in units of 3 per pixel, 4 per diagonal step. */
function distanceMap(mask: Uint8Array): Float64Array {
  const size = CHAMFER_EDGE;
  const map = new Float64Array(size * size);
  for (let index = 0; index < map.length; index += 1) map[index] = mask[index] ? 0 : 1e9;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = y * size + x;
      let value = map[index]!;
      if (x > 0) value = Math.min(value, map[index - 1]! + ORTHO);
      if (y > 0) value = Math.min(value, map[index - size]! + ORTHO);
      if (x > 0 && y > 0) value = Math.min(value, map[index - size - 1]! + DIAG);
      if (x + 1 < size && y > 0) value = Math.min(value, map[index - size + 1]! + DIAG);
      map[index] = value;
    }
  }
  for (let y = size - 1; y >= 0; y -= 1) {
    for (let x = size - 1; x >= 0; x -= 1) {
      const index = y * size + x;
      let value = map[index]!;
      if (x + 1 < size) value = Math.min(value, map[index + 1]! + ORTHO);
      if (y + 1 < size) value = Math.min(value, map[index + size]! + ORTHO);
      if (x + 1 < size && y + 1 < size) value = Math.min(value, map[index + size + 1]! + DIAG);
      if (x > 0 && y + 1 < size) value = Math.min(value, map[index + size - 1]! + DIAG);
      map[index] = value;
    }
  }
  return map;
}

function meanDistance(probe: Uint8Array, toward: Float64Array): number {
  let count = 0;
  let sum = 0;
  for (let index = 0; index < probe.length; index += 1) {
    if (!probe[index]) continue;
    count += 1;
    sum += Math.min(toward[index]! / ORTHO, CHAMFER_CAP);
  }
  return count === 0 ? CHAMFER_CAP : sum / count;
}

/**
 * 100 is the same outline, 0 is at least 32px apart on average.
 * Null means either side has too few edge pixels to compare.
 */
export function chamferScore(left: Uint8Array, right: Uint8Array): number | null {
  if (edgeCount(left) < CHAMFER_MIN || edgeCount(right) < CHAMFER_MIN) return null;
  const distance = (meanDistance(left, distanceMap(right)) + meanDistance(right, distanceMap(left))) / 2;
  return Math.max(0, Math.min(100, 100 * (1 - distance / CHAMFER_CAP)));
}

/** Verification mix only. Both inputs are 0–100. */
export function experimentShapeScore(shape: number, chamfer: number): number {
  return shape * 0.5 + chamfer * 0.5;
}
