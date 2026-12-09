/**
 * Light and dark layout.
 * Search compares saved block averages. It does not read the picture again.
 */

const TONE_ALPHA = 16;
/** Neighbor gaps smaller than this are neither light nor dark. */
export const TONE_FLAT = 8;
/** Bump only when saved tone numbers change. Color and shape stamps stay as they are. */
export const TONE_VERSION = 1;

export function toneStamp(meta: { byteSize: number; width: number; height: number }): string {
  return `${meta.byteSize}:${meta.width}:${meta.height}:t${TONE_VERSION}`;
}

export type ToneField = {
  coarse: number[];
  fine: number[];
};

export type ToneScores = {
  coarse: number | null;
  fine: number | null;
  direction: number | null;
  mixed: number | null;
};

function luma(data: ArrayLike<number>, offset: number): number {
  return 0.299 * (data[offset] ?? 0) + 0.587 * (data[offset + 1] ?? 0) + 0.114 * (data[offset + 2] ?? 0);
}

function blocks(data: ArrayLike<number>, width: number, height: number, grid: number): number[] {
  const sum = new Float64Array(grid * grid);
  const count = new Uint32Array(grid * grid);
  for (let y = 0; y < height; y += 1) {
    const gy = Math.min(grid - 1, Math.floor((y * grid) / height));
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      if ((data[offset + 3] ?? 0) < TONE_ALPHA) continue;
      const gx = Math.min(grid - 1, Math.floor((x * grid) / width));
      const index = gy * grid + gx;
      sum[index] += luma(data, offset);
      count[index] += 1;
    }
  }
  return Array.from({ length: grid * grid }, (_, index) => (count[index]! > 0 ? sum[index]! / count[index]! : Number.NaN));
}

export function toneField(data: ArrayLike<number>, width: number, height: number): ToneField {
  if (width < 1 || height < 1) return { coarse: Array.from({ length: 64 }, () => Number.NaN), fine: Array.from({ length: 256 }, () => Number.NaN) };
  return { coarse: blocks(data, width, height, 8), fine: blocks(data, width, height, 16) };
}

function levelScore(left: readonly number[], right: readonly number[]): number | null {
  let used = 0;
  let sum = 0;
  const count = Math.min(left.length, right.length);
  for (let index = 0; index < count; index += 1) {
    const a = left[index] ?? Number.NaN;
    const b = right[index] ?? Number.NaN;
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    used += 1;
    sum += Math.abs(a - b);
  }
  if (used === 0) return null;
  return Math.max(0, Math.min(100, 100 * (1 - sum / used / 255)));
}

function way(from: number, to: number): number | null {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  if (Math.abs(from - to) < TONE_FLAT) return null;
  return to > from ? 1 : 0;
}

function directionScore(left: readonly number[], right: readonly number[], grid: number): number | null {
  let used = 0;
  let match = 0;
  const visit = (from: number, to: number) => {
    const a = way(left[from] ?? Number.NaN, left[to] ?? Number.NaN);
    const b = way(right[from] ?? Number.NaN, right[to] ?? Number.NaN);
    if (a == null || b == null) return;
    used += 1;
    if (a === b) match += 1;
  };
  for (let y = 0; y < grid; y += 1) {
    for (let x = 0; x < grid - 1; x += 1) visit(y * grid + x, y * grid + x + 1);
  }
  for (let y = 0; y < grid - 1; y += 1) {
    for (let x = 0; x < grid; x += 1) visit(y * grid + x, (y + 1) * grid + x);
  }
  return used === 0 ? null : (100 * match) / used;
}

function mix(parts: readonly { share: number; value: number | null }[]): number | null {
  let weight = 0;
  let sum = 0;
  for (const part of parts) {
    if (part.value == null) continue;
    weight += part.share;
    sum += part.share * part.value;
  }
  return weight <= 0 ? null : sum / weight;
}

export function toneScores(left: ToneField, right: ToneField): ToneScores {
  const coarse = levelScore(left.coarse, right.coarse);
  const fine = levelScore(left.fine, right.fine);
  const direction = mix([
    { share: 0.5, value: directionScore(left.coarse, right.coarse, 8) },
    { share: 0.5, value: directionScore(left.fine, right.fine, 16) },
  ]);
  const levels = mix([
    { share: 0.6, value: coarse },
    { share: 0.4, value: fine },
  ]);
  return {
    coarse,
    fine,
    direction,
    mixed: mix([
      { share: 0.7, value: levels },
      { share: 0.3, value: direction },
    ]),
  };
}

/** 0 is the same layout, 1 is unlike. Null means this pair cannot be compared. */
export function toneDistance(left: ToneField | null, right: ToneField | null): number | null {
  if (!left || !right) return null;
  const mixed = toneScores(left, right).mixed;
  return mixed == null ? null : 1 - mixed / 100;
}

/** Verification mix only. Both inputs are 0–100. Separate from the live 15% share. */
export function shapeToneScore(shape: number, tone: number): number {
  return shape * 0.5 + tone * 0.5;
}
