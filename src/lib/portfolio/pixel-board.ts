/**
 * Pixel-mode drawing math.
 * The photo canvas keeps its own placements. This buffer never reads or writes them.
 * The grid is not part of this buffer, so copy and save cannot include it.
 */

export const PIXEL_SIZES = [32, 64, 96, 128, 160, 192, 224, 256] as const;
export type PixelSize = (typeof PIXEL_SIZES)[number];

/** Each side of a canvas. New choices stop at 256. Stored documents may still be up to 512. */
export const PIXEL_CANVAS_MIN = 1;
export const PIXEL_CANVAS_MAX = 512;
export const PIXEL_CANVAS_LIMIT = 256;
export const PIXEL_CANVAS_STEP = 16;

/** 16, 32, … 256. A current size outside that list stays visible so an existing canvas is not forced smaller. */
export function canvasSizeChoices(current: number): number[] {
  const options: number[] = [];
  for (let edge = PIXEL_CANVAS_STEP; edge <= PIXEL_CANVAS_LIMIT; edge += PIXEL_CANVAS_STEP) options.push(edge);
  if (Number.isInteger(current) && current >= PIXEL_CANVAS_MIN && current <= PIXEL_CANVAS_MAX && !options.includes(current)) {
    options.push(current);
    options.sort((a, b) => a - b);
  }
  return options;
}

/**
 * A newly chosen canvas may use any integer width and height up to the create limit.
 * The two sides are judged separately. An existing stored edge above the limit is not accepted here.
 */
export function newCanvasSize(width: number, height: number): { width: number; height: number } | null {
  const nextW = clampCanvasEdge(width);
  const nextH = clampCanvasEdge(height);
  if (nextW == null || nextH == null || nextW > PIXEL_CANVAS_LIMIT || nextH > PIXEL_CANVAS_LIMIT) return null;
  return { width: nextW, height: nextH };
}

/** Square tabs inherit a legacy preset size. Anything else, including a 512 square, starts at 64. */
export function newTabEdge(width: number, height: number): number {
  const edge = width === height && isPixelSize(width) ? width : 64;
  return Math.min(edge, PIXEL_CANVAS_LIMIT);
}

export type PixelGrid = { width: number; height: number };
/** Square callers pass one edge. A rectangle passes both sides. */
export type PixelSpan = number | PixelGrid;

export function gridOf(span: PixelSpan): PixelGrid {
  if (typeof span === "number") {
    const edge = Number.isFinite(span) ? Math.max(0, span) : 0;
    return { width: edge, height: edge };
  }
  const width = Number.isFinite(span.width) ? Math.max(0, span.width) : 0;
  const height = Number.isFinite(span.height) ? Math.max(0, span.height) : 0;
  return { width, height };
}

/** 0 is the start edge, 1 is the center, 2 is the end edge. */
export type CanvasAnchor = 0 | 1 | 2;

/**
 * Where the old edge starts inside the new edge.
 * A center split that is odd gives the extra pixel to the right or the bottom.
 * Shrinking uses the same split, so the extra cropped pixel comes off the left or the top.
 */
export function canvasAnchorOffset(oldSize: number, newSize: number, anchor: CanvasAnchor): number {
  if (anchor <= 0) return 0;
  if (anchor >= 2) return newSize - oldSize;
  return Math.floor((newSize - oldSize) / 2);
}

/** Integers from 1 through 512. Anything else is refused. */
export function clampCanvasEdge(value: number): number | null {
  if (!Number.isInteger(value) || value < PIXEL_CANVAS_MIN || value > PIXEL_CANVAS_MAX) return null;
  return value;
}

/**
 * Copy pixels onto a new canvas without scaling them.
 * Added cells are fully clear. Cropped cells are dropped.
 * The source buffer is not changed, including RGB stored in clear cells.
 */
export function resizePixelCanvas(
  data: Uint8ClampedArray,
  oldW: number,
  oldH: number,
  newW: number,
  newH: number,
  anchorX: CanvasAnchor,
  anchorY: CanvasAnchor,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(Math.max(0, newW) * Math.max(0, newH) * 4);
  if (oldW < 1 || oldH < 1 || newW < 1 || newH < 1 || data.length < oldW * oldH * 4) return out;
  const ox = canvasAnchorOffset(oldW, newW, anchorX);
  const oy = canvasAnchorOffset(oldH, newH, anchorY);
  const x0 = Math.max(0, ox);
  const y0 = Math.max(0, oy);
  const x1 = Math.min(newW, ox + oldW);
  const y1 = Math.min(newH, oy + oldH);
  const copyW = x1 - x0;
  if (copyW < 1 || y1 <= y0) return out;
  for (let y = y0; y < y1; y += 1) {
    const from = ((y - oy) * oldW + (x0 - ox)) * 4;
    out.set(data.subarray(from, from + copyW * 4), (y * newW + x0) * 4);
  }
  return out;
}

/** Union of the old image and the new canvas, so a preview can show both the new shape and the crop. */
export function canvasPreviewFrame(
  oldW: number,
  oldH: number,
  newW: number,
  newH: number,
  anchorX: CanvasAnchor,
  anchorY: CanvasAnchor,
): { viewW: number; viewH: number; oldX: number; oldY: number; nextX: number; nextY: number } {
  const ox = canvasAnchorOffset(oldW, newW, anchorX);
  const oy = canvasAnchorOffset(oldH, newH, anchorY);
  const left = Math.min(0, ox);
  const top = Math.min(0, oy);
  return {
    viewW: Math.max(newW, ox + oldW) - left,
    viewH: Math.max(newH, oy + oldH) - top,
    oldX: ox - left,
    oldY: oy - top,
    nextX: -left,
    nextY: -top,
  };
}

/** The tight rectangle around every pixel whose alpha is at least 1. A fully clear image has no trim. */
export type TrimBounds = {
  x: number;
  y: number;
  w: number;
  h: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export function opaquePixelBounds(data: Uint8ClampedArray, span: PixelSpan): TrimBounds | null {
  const { width, height } = gridOf(span);
  if (width < 1 || height < 1 || data.length < width * height * 4) return null;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    const row = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      if ((data[row + x * 4 + 3] ?? 0) <= 0) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0 || maxY < 0) return null;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  return {
    x: minX,
    y: minY,
    w,
    h,
    left: minX,
    right: width - maxX - 1,
    top: minY,
    bottom: height - maxY - 1,
  };
}

/**
 * Copy one rectangle onto a new canvas without scaling it.
 * RGB and alpha inside the rectangle stay as they are, including clear cells.
 * The source buffer is not changed.
 */
export function cropPixelCanvas(
  data: Uint8ClampedArray,
  oldW: number,
  oldH: number,
  x: number,
  y: number,
  w: number,
  h: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(Math.max(0, w) * Math.max(0, h) * 4);
  if (oldW < 1 || oldH < 1 || w < 1 || h < 1 || data.length < oldW * oldH * 4) return out;
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(oldW, x + w);
  const y1 = Math.min(oldH, y + h);
  const copyW = x1 - x0;
  if (copyW < 1 || y1 <= y0) return out;
  for (let row = y0; row < y1; row += 1) {
    const from = (row * oldW + x0) * 4;
    out.set(data.subarray(from, from + copyW * 4), ((row - y) * w + (x0 - x)) * 4);
  }
  return out;
}

export const PIXEL_SIZE_KEY = "pixelBoardSize";
export const PIXEL_PNG_KEY = "pixelBoardPng";
export const PIXEL_BACKDROP_KEY = "pixelBoardBackdrop";

export type PixelBackdrop = "checker" | "white" | "green" | "black";

/** Display-only backdrop. Anything else stays on the original checker. */
export function pixelBackdrop(value: string): PixelBackdrop {
  if (value === "white" || value === "green" || value === "black") return value;
  return "checker";
}

export const PIXEL_LEVELS = [0, 36, 73, 109, 146, 182, 219, 255] as const;

export type PixelColor = { r: number; g: number; b: number; a: number };

export const PIXEL_CLEAR: PixelColor = { r: 0, g: 0, b: 0, a: 0 };
export const PIXEL_WHITE: PixelColor = { r: 255, g: 255, b: 255, a: 255 };
export const PIXEL_BLACK: PixelColor = { r: 0, g: 0, b: 0, a: 255 };

export const PIXEL_ZOOM_MIN = 1;
export const PIXEL_ZOOM_MAX = 32;

export const PIXEL_TABS_KEY = "pixelBoardTabs";
/** Folder names, order, members, and collapsed state. Kept separate so a fold is not stuck behind pixel encoding. */
export const PIXEL_TAB_LAYOUT_KEY = "pixelBoardTabLayout";
/** Pen color and eyedropper history, shared by every pixel tab. */
export const PIXEL_INK_KEY = "pixelBoardInk";
/** Stamp pictures shared by every pixel canvas. Separate from layer pixels. */
export const PIXEL_STAMPS_KEY = "pixelBoardStamps";
/** Newest eyedropper colors. Three columns by eight rows. */
export const PIXEL_DROP_CAP = 24;
export const PAINT_HISTORY_CAP = 25;

export type InkPick = number | "clear" | { r: number; g: number; b: number };

/** How many extracted colors stay in the open palette. The rest stay selectable in the extra palette. */
export const PIXEL_PRIMARY_CAP = 256;

export const ALPHA_PERCENTS = [10, 20, 30, 40, 50, 60, 70, 80, 90] as const;
export type AlphaPercent = (typeof ALPHA_PERCENTS)[number];

export function rgbKey(r: number, g: number, b: number): number {
  return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
}

/**
 * Unique RGB colors that are actually painted.
 * Fully clear cells are skipped. Alpha is not part of the identity, and nothing is merged.
 * Most-used colors come first.
 */
export function collectUsedColors(data: Uint8ClampedArray, size: PixelSpan): PixelColor[] {
  const { width, height } = gridOf(size);
  const counts = new Map<number, number>();
  const cells = width * height;
  const limit = Math.min(cells, Math.floor(data.length / 4));
  for (let index = 0; index < limit; index += 1) {
    const at = index * 4;
    if ((data[at + 3] ?? 0) <= 0) continue;
    const key = rgbKey(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([key]) => ({ r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, a: 255 }));
}

export function splitUsedColors(used: readonly PixelColor[]): { primary: PixelColor[]; more: PixelColor[]; extra: PixelColor[] } {
  const seen = new Set<number>();
  const primary: PixelColor[] = [];
  const more: PixelColor[] = [];
  const extra: PixelColor[] = [];
  for (const color of used) {
    const key = rgbKey(color.r, color.g, color.b);
    if (seen.has(key)) continue;
    seen.add(key);
    const swatch = { r: color.r, g: color.g, b: color.b, a: 255 };
    if (primary.length < PIXEL_PRIMARY_CAP) primary.push(swatch);
    else more.push(swatch);
  }
  for (const color of PIXEL_PALETTE) {
    const key = rgbKey(color.r, color.g, color.b);
    if (seen.has(key)) continue;
    seen.add(key);
    extra.push(color);
  }
  return { primary, more, extra };
}

/** White or black, the two swatches pinned to the top-left. Anything else is a normal color. */
export function isPaletteMono(color: { r: number; g: number; b: number }): "white" | "black" | null {
  if (color.r === 255 && color.g === 255 && color.b === 255) return "white";
  if (color.r === 0 && color.g === 0 && color.b === 0) return "black";
  return null;
}

function swatchHue(color: { r: number; g: number; b: number }): { group: number; lum: number; hue: number } {
  const max = Math.max(color.r, color.g, color.b);
  const min = Math.min(color.r, color.g, color.b);
  const chroma = max - min;
  const lum = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  if (chroma < 14 || max === 0 || chroma / max < 0.12) return { group: 10, lum, hue: 0 };
  let hue = 0;
  if (max === color.r) hue = ((color.g - color.b) / chroma) % 6;
  else if (max === color.g) hue = (color.b - color.r) / chroma + 2;
  else hue = (color.r - color.g) / chroma + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  let group = 9;
  if (hue < 15 || hue >= 345) group = 0;
  else if (hue < 45) group = 1;
  else if (hue < 70) group = 2;
  else if (hue < 100) group = 3;
  else if (hue < 150) group = 4;
  else if (hue < 175) group = 5;
  else if (hue < 200) group = 6;
  else if (hue < 255) group = 7;
  else if (hue < 290) group = 8;
  return { group, lum, hue };
}

/** White, then black, then used colors by hue family and dark-to-light. Same RGB is kept once. */
export function usedSwatchOrder(used: readonly PixelColor[]): PixelColor[] {
  const seen = new Set<number>();
  const rest: PixelColor[] = [];
  for (const color of used) {
    const key = rgbKey(color.r, color.g, color.b);
    if (seen.has(key) || isPaletteMono(color)) continue;
    seen.add(key);
    rest.push({ r: color.r, g: color.g, b: color.b, a: 255 });
  }
  rest.sort((left, right) => {
    const a = swatchHue(left);
    const b = swatchHue(right);
    return a.group - b.group || a.lum - b.lum || a.hue - b.hue || rgbKey(left.r, left.g, left.b) - rgbKey(right.r, right.g, right.b);
  });
  return [{ ...PIXEL_WHITE }, { ...PIXEL_BLACK }, ...rest];
}

/** Reduced palette sizes. The slot list is always exactly this long. */
export const REDUCED_COUNTS = [4, 8, 16, 32] as const;
export type ReducedCount = (typeof REDUCED_COUNTS)[number];
export type ReducedSlot = { r: number; g: number; b: number } | null;
export type ReducedPalette = {
  count: ReducedCount;
  /** Shown colors. Null is an empty square. */
  slots: ReducedSlot[];
  /** Last generated slots. A difference means the user customized a color. */
  generated: ReducedSlot[];
  /** Dots were matched with lightness-weighted Lab distance. Absent means the original RGB match. */
  value?: boolean;
};

export function isReducedCount(value: number): value is ReducedCount {
  return (REDUCED_COUNTS as readonly number[]).includes(value);
}

function cloneReducedSlot(slot: ReducedSlot): ReducedSlot {
  return slot ? { r: slot.r & 255, g: slot.g & 255, b: slot.b & 255 } : null;
}

export function cloneReducedPalette(palette: ReducedPalette | null): ReducedPalette | null {
  if (!palette || !isReducedCount(palette.count) || palette.slots.length !== palette.count) return null;
  const generated = palette.generated.length === palette.count ? palette.generated : palette.slots;
  return {
    count: palette.count,
    slots: palette.slots.map(cloneReducedSlot),
    generated: generated.map(cloneReducedSlot),
    ...(palette.value ? { value: true } : {}),
  };
}

/** True when this canvas has an initial palette of the same color count as the one on screen. */
export function initialPaletteReady(current: { count: number; slots: readonly unknown[] } | null, initial: ReducedPalette | null): boolean {
  return !!current && !!initial && initial.count === current.count && initial.slots.length === current.slots.length;
}

/** Draft color changes inside the recolor popup. Separate from the canvas undo stack. */
export type RecolorTrail = {
  past: ReducedSlot[][];
  future: ReducedSlot[][];
  slots: ReducedSlot[];
};

function copyTrailSlots(slots: readonly ReducedSlot[]): ReducedSlot[] {
  return slots.map((slot) => (slot ? { r: slot.r & 255, g: slot.g & 255, b: slot.b & 255 } : null));
}

export function emptyRecolorTrail(slots: readonly ReducedSlot[]): RecolorTrail {
  return { past: [], future: [], slots: copyTrailSlots(slots) };
}

/** Remember the slots before this color change and drop any redo. */
export function noteRecolorTrail(trail: RecolorTrail, slots: readonly ReducedSlot[]): RecolorTrail {
  return { past: [...trail.past, copyTrailSlots(trail.slots)], future: [], slots: copyTrailSlots(slots) };
}

export function undoRecolorTrail(trail: RecolorTrail): RecolorTrail {
  if (trail.past.length === 0) return trail;
  const slots = trail.past[trail.past.length - 1] ?? trail.slots;
  return {
    past: trail.past.slice(0, -1),
    future: [...trail.future, copyTrailSlots(trail.slots)],
    slots: copyTrailSlots(slots),
  };
}

export function redoRecolorTrail(trail: RecolorTrail): RecolorTrail {
  if (trail.future.length === 0) return trail;
  const slots = trail.future[trail.future.length - 1] ?? trail.slots;
  return {
    past: [...trail.past, copyTrailSlots(trail.slots)],
    future: trail.future.slice(0, -1),
    slots: copyTrailSlots(slots),
  };
}

/** Jump back to the palette from when the popup opened, and clear both directions. */
export function resetRecolorTrail(origin: readonly ReducedSlot[]): RecolorTrail {
  return emptyRecolorTrail(origin);
}

export function sameReducedSlot(left: ReducedSlot, right: ReducedSlot): boolean {
  if (!left || !right) return left == null && right == null;
  return left.r === right.r && left.g === right.g && left.b === right.b;
}

/** Saved reduced palettes. Five slots for each reduced count, shared by every canvas. */
export const PALETTE_BANK_SLOTS = 5;
export const PIXEL_PALETTE_BANK_KEY = "pixelPaletteBank";
export type PaletteBank = Record<ReducedCount, (ReducedSlot[] | null)[]>;

export function emptyPaletteBank(): PaletteBank {
  const row = (): (ReducedSlot[] | null)[] => Array.from({ length: PALETTE_BANK_SLOTS }, () => null);
  return { 4: row(), 8: row(), 16: row(), 32: row() };
}

function readBankSlots(value: unknown, count: ReducedCount): ReducedSlot[] | null {
  if (!Array.isArray(value) || value.length !== count) return null;
  const slots: ReducedSlot[] = [];
  for (const entry of value) {
    if (entry == null) {
      slots.push(null);
      continue;
    }
    if (typeof entry !== "object") return null;
    const row = entry as { r?: unknown; g?: unknown; b?: unknown };
    const r = typeof row.r === "number" ? row.r & 255 : null;
    const g = typeof row.g === "number" ? row.g & 255 : null;
    const b = typeof row.b === "number" ? row.b & 255 : null;
    if (r == null || g == null || b == null || !Number.isFinite(row.r) || !Number.isFinite(row.g) || !Number.isFinite(row.b)) return null;
    slots.push({ r, g, b });
  }
  return slots;
}

/** Drop anything that is not one of the 20 saved palettes. Counts never share a slot. */
export function parsePaletteBank(raw: string): PaletteBank {
  const bank = emptyPaletteBank();
  if (!raw) return bank;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return bank;
    const record = parsed as Record<string, unknown>;
    for (const count of REDUCED_COUNTS) {
      const row = record[String(count)];
      if (!Array.isArray(row)) continue;
      for (let index = 0; index < PALETTE_BANK_SLOTS; index += 1) {
        bank[count][index] = readBankSlots(row[index], count);
      }
    }
  } catch {
    return emptyPaletteBank();
  }
  return bank;
}

export function encodePaletteBank(bank: PaletteBank): string {
  const out: Record<string, (ReducedSlot[] | null)[]> = {};
  for (const count of REDUCED_COUNTS) {
    const row = bank[count] ?? [];
    out[String(count)] = Array.from({ length: PALETTE_BANK_SLOTS }, (_, index) => {
      const slots = row[index];
      if (!slots || slots.length !== count) return null;
      return slots.map((slot) => (slot ? { r: slot.r & 255, g: slot.g & 255, b: slot.b & 255 } : null));
    });
  }
  return JSON.stringify(out);
}

export function putPaletteBank(bank: PaletteBank, count: ReducedCount, index: number, slots: readonly ReducedSlot[]): PaletteBank {
  const next = emptyPaletteBank();
  for (const size of REDUCED_COUNTS) {
    next[size] = bank[size].map((entry) => (entry ? entry.map(cloneReducedSlot) : null));
  }
  if (index < 0 || index >= PALETTE_BANK_SLOTS || slots.length !== count) return next;
  next[count][index] = slots.map(cloneReducedSlot);
  return next;
}

/**
 * Map each old slot color to the new color at the same index, in one pass.
 * The first slot that owns a color wins, so a later slot cannot chain the swap.
 * Empty slots do not move any dots.
 */
export function paletteSlotSwaps(
  from: readonly ReducedSlot[],
  to: readonly ReducedSlot[],
): Map<number, { r: number; g: number; b: number }> {
  const swaps = new Map<number, { r: number; g: number; b: number }>();
  const claimed = new Set<number>();
  const limit = Math.min(from.length, to.length);
  for (let index = 0; index < limit; index += 1) {
    const prev = from[index];
    const next = to[index];
    if (!prev || !next) continue;
    if (prev.r === next.r && prev.g === next.g && prev.b === next.b) continue;
    const key = rgbKey(prev.r, prev.g, prev.b);
    if (claimed.has(key)) continue;
    claimed.add(key);
    swaps.set(key, { r: next.r & 255, g: next.g & 255, b: next.b & 255 });
  }
  return swaps;
}

/** Paint slot swaps onto one buffer. Clear cells stay clear and keep their alpha. */
export function applyRgbSwaps(
  data: Uint8ClampedArray,
  swaps: ReadonlyMap<number, { r: number; g: number; b: number }>,
): number {
  if (swaps.size === 0) return 0;
  let painted = 0;
  for (let index = 0; index + 3 < data.length; index += 4) {
    if ((data[index + 3] ?? 0) <= 0) continue;
    const next = swaps.get(rgbKey(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0));
    if (!next) continue;
    data[index] = next.r;
    data[index + 1] = next.g;
    data[index + 2] = next.b;
    painted += 1;
  }
  return painted;
}

/** True when a slot was edited after the last generation. */
export function reducedCustomized(palette: ReducedPalette): boolean {
  if (palette.slots.length !== palette.generated.length) return true;
  return palette.slots.some((slot, index) => !sameReducedSlot(slot, palette.generated[index] ?? null));
}

/**
 * Colors the normal palette is offering right now.
 * After color extraction, that is the registered used colors.
 * Before extraction, it is the fixed 512-color cube. The cube itself is never edited.
 */
export function normalPaletteColors(extracted: boolean, used: readonly PixelColor[]): { r: number; g: number; b: number }[] {
  const source = extracted && used.length > 0 ? used : PIXEL_PALETTE;
  const seen = new Set<number>();
  const colors: { r: number; g: number; b: number }[] = [];
  for (const color of source) {
    if (color.a <= 0) continue;
    const key = rgbKey(color.r, color.g, color.b);
    if (seen.has(key)) continue;
    seen.add(key);
    colors.push({ r: color.r & 255, g: color.g & 255, b: color.b & 255 });
  }
  return colors;
}

type PaletteSample = { r: number; g: number; b: number; w: number };

function sampleChannel(color: PaletteSample, channel: 0 | 1 | 2): number {
  if (channel === 0) return color.r;
  if (channel === 1) return color.g;
  return color.b;
}

function sortReducedColors(colors: { r: number; g: number; b: number }[]): { r: number; g: number; b: number }[] {
  return colors.slice().sort((left, right) => {
    const a = swatchHue(left);
    const b = swatchHue(right);
    return a.group - b.group || a.lum - b.lum || a.hue - b.hue || rgbKey(left.r, left.g, left.b) - rgbKey(right.r, right.g, right.b);
  });
}

/**
 * Median cut. Equal weights stay equal. The same colors always cut the same way.
 * Representatives are rounded means, then sorted by hue so the row does not jump around.
 * A set hue does not change this cut. It reserves slots for that hue family first.
 * `value` adds perceptual lightness range to the box priority.
 * When that range outweighs the widest RGB span, the box is median-cut along lightness.
 * Otherwise the cut stays the weighted median of the widest RGB channel.
 */
const HUE_SAT_FLOOR = 0.15;
/** Colors within this arc of the chosen hue, and saturated enough, share that family. */
const HUE_FAMILY_DEG = 36;
/** A family this rare does not get a reserved chip. The plain cut may still keep it. */
const HUE_FAMILY_FLOOR = 0.02;
/** Standard priority: the family can take at most this share of the palette. */
const HUE_FAMILY_CAP = 0.45;

function rgbHueSat(color: { r: number; g: number; b: number }): { h: number; s: number } {
  const rf = color.r / 255;
  const gf = color.g / 255;
  const bf = color.b / 255;
  const max = Math.max(rf, gf, bf);
  const min = Math.min(rf, gf, bf);
  const delta = max - min;
  let h = 0;
  if (delta > 1e-8) {
    if (max === rf) h = ((gf - bf) / delta) % 6;
    else if (max === gf) h = (bf - rf) / delta + 2;
    else h = (rf - gf) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const light = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * light - 1));
  return { h, s };
}

function hueTargetOf(hue: { r: number; g: number; b: number }): { h: number; s: number } | null {
  const target = rgbHueSat(hue);
  if (target.s < HUE_SAT_FLOOR) return null;
  return target;
}

function hueArc(left: number, right: number): number {
  const distance = Math.abs(left - right) % 360;
  return distance > 180 ? 360 - distance : distance;
}

/** Saturated colors on the chosen arc. Neutrals and clear cells never qualify. */
function inHueFamily(color: { r: number; g: number; b: number }, target: { h: number; s: number }): boolean {
  const sample = rgbHueSat(color);
  if (sample.s < HUE_SAT_FLOOR) return false;
  return hueArc(sample.h, target.h) <= HUE_FAMILY_DEG;
}

function orderedBy(box: readonly PaletteSample[], channel: 0 | 1 | 2): PaletteSample[] {
  return box.slice().sort((left, right) => sampleChannel(left, channel) - sampleChannel(right, channel) || rgbKey(left.r, left.g, left.b) - rgbKey(right.r, right.g, right.b));
}

function widestBox(boxes: readonly PaletteSample[][]): { index: number; span: number; channel: 0 | 1 | 2 } | null {
  let best = -1;
  let bestSpan = -1;
  let bestChannel: 0 | 1 | 2 = 0;
  for (let index = 0; index < boxes.length; index += 1) {
    const box = boxes[index];
    if (!box || box.length < 2) continue;
    let r0 = 255;
    let r1 = 0;
    let g0 = 255;
    let g1 = 0;
    let b0 = 255;
    let b1 = 0;
    for (const color of box) {
      if (color.r < r0) r0 = color.r;
      if (color.r > r1) r1 = color.r;
      if (color.g < g0) g0 = color.g;
      if (color.g > g1) g1 = color.g;
      if (color.b < b0) b0 = color.b;
      if (color.b > b1) b1 = color.b;
    }
    const spans: [0 | 1 | 2, number][] = [
      [0, r1 - r0],
      [1, g1 - g0],
      [2, b1 - b0],
    ];
    spans.sort((left, right) => right[1] - left[1] || left[0] - right[0]);
    const chosen = spans[0];
    if (!chosen || chosen[1] <= 0) continue;
    if (chosen[1] < bestSpan || (chosen[1] === bestSpan && best >= 0)) continue;
    best = index;
    bestSpan = chosen[1];
    bestChannel = chosen[0];
  }
  if (best < 0 || bestSpan <= 0) return null;
  return { index: best, span: bestSpan, channel: bestChannel };
}

/** CIE76 ΔE. Below the chroma limit, two palette chips are the same color. Neutrals use a wider limit. */
const HUE_CHROMA_DELTA_E = 8;
const HUE_NEUTRAL_DELTA_E = 10;

function deltaE76(left: { r: number; g: number; b: number }, right: { r: number; g: number; b: number }): number {
  const linear = (channel: number) => {
    const coded = channel / 255;
    return coded <= 0.04045 ? coded / 12.92 : ((coded + 0.055) / 1.055) ** 2.4;
  };
  const lab = (color: { r: number; g: number; b: number }) => {
    const r = linear(color.r);
    const g = linear(color.g);
    const b = linear(color.b);
    let x = r * 0.4124564 + g * 0.3575761 + b * 0.1804375;
    let y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
    let z = r * 0.0193339 + g * 0.119192 + b * 0.9503041;
    x /= 0.95047;
    z /= 1.08883;
    const cube = (6 / 29) ** 3;
    const f = (t: number) => (t > cube ? Math.cbrt(t) : (t * (24389 / 27) + 16) / 116);
    const fx = f(x);
    const fy = f(y);
    const fz = f(z);
    return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  };
  const a = lab(left);
  const b = lab(right);
  return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b);
}

function neutralColor(color: { r: number; g: number; b: number }): boolean {
  return rgbHueSat(color).s < HUE_SAT_FLOOR;
}

function sameHueChip(left: { r: number; g: number; b: number }, right: { r: number; g: number; b: number }): boolean {
  const limit = neutralColor(left) && neutralColor(right) ? HUE_NEUTRAL_DELTA_E : HUE_CHROMA_DELTA_E;
  return deltaE76(left, right) < limit;
}

function farEnough(color: { r: number; g: number; b: number }, kept: readonly { r: number; g: number; b: number }[]): boolean {
  return kept.every((have) => !sameHueChip(have, color));
}

function rgbAssignDistance(left: { r: number; g: number; b: number }, right: { r: number; g: number; b: number }): number {
  return (left.r - right.r) ** 2 + (left.g - right.g) ** 2 + (left.b - right.b) ** 2;
}

function labAssignDistance(left: { l: number; a: number; b: number }, right: { l: number; a: number; b: number }): number {
  const light = VALUE_ASSIGN_L_WEIGHT * (left.l - right.l);
  return light * light + (left.a - right.a) ** 2 + (left.b - right.b) ** 2;
}

/**
 * Keep hue-priority colors that are visibly different, in their original order.
 * Empty slots are filled from the hue-off cut of the same image.
 * Each added color is the one that most reduces the weighted match error of the opaque dots.
 * A candidate that does not make any dot closer is left out. Kept hue colors are never replaced.
 */
function fillHuePalette(
  hueColors: readonly { r: number; g: number; b: number }[],
  plainColors: readonly { r: number; g: number; b: number }[],
  limit: number,
  samples: readonly PaletteSample[],
  value: boolean,
): { r: number; g: number; b: number }[] {
  const kept: { r: number; g: number; b: number }[] = [];
  for (const color of hueColors) {
    if (kept.length >= limit) break;
    if (!farEnough(color, kept)) continue;
    kept.push({ r: color.r, g: color.g, b: color.b });
  }
  const pool = plainColors.map((color) => ({
    r: color.r,
    g: color.g,
    b: color.b,
    lab: value ? srgbToLab(color) : null,
  }));
  const dots = samples.map((sample) => ({
    r: sample.r,
    g: sample.g,
    b: sample.b,
    w: sample.w,
    lab: value ? srgbToLab(sample) : null,
  }));
  const nearest = dots.map((dot) => {
    let best = Number.POSITIVE_INFINITY;
    for (const have of kept) {
      const distance = value && dot.lab ? labAssignDistance(dot.lab, srgbToLab(have)) : rgbAssignDistance(dot, have);
      if (distance < best) best = distance;
    }
    return best;
  });
  const distanceTo = (dot: (typeof dots)[number], color: (typeof pool)[number]) =>
    value && dot.lab && color.lab ? labAssignDistance(dot.lab, color.lab) : rgbAssignDistance(dot, color);
  while (kept.length < limit) {
    let best = -1;
    let bestGain = 0;
    for (let index = 0; index < pool.length; index += 1) {
      const color = pool[index];
      if (!color || !farEnough(color, kept)) continue;
      let gain = 0;
      for (let dotIndex = 0; dotIndex < dots.length; dotIndex += 1) {
        const dot = dots[dotIndex];
        if (!dot) continue;
        const closer = (nearest[dotIndex] ?? 0) - distanceTo(dot, color);
        if (closer > 0) gain += closer * dot.w;
      }
      const better =
        gain > bestGain ||
        (gain === bestGain && gain > 0 && rgbKey(color.r, color.g, color.b) < rgbKey(pool[best]?.r ?? 0, pool[best]?.g ?? 0, pool[best]?.b ?? 0));
      if (!better) continue;
      best = index;
      bestGain = gain;
    }
    const chosen = pool[best];
    if (!chosen || bestGain <= 0) break;
    kept.push({ r: chosen.r, g: chosen.g, b: chosen.b });
    for (let dotIndex = 0; dotIndex < dots.length; dotIndex += 1) {
      const dot = dots[dotIndex];
      if (!dot) continue;
      const distance = distanceTo(dot, chosen);
      if (distance < (nearest[dotIndex] ?? 0)) nearest[dotIndex] = distance;
    }
    pool.splice(best, 1);
  }
  return kept;
}
function perceptualLightness(color: { r: number; g: number; b: number }): number {
  const linear = (channel: number) => {
    const coded = channel / 255;
    return coded <= 0.04045 ? coded / 12.92 : ((coded + 0.055) / 1.055) ** 2.4;
  };
  const y = 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
  const l = y <= (6 / 29) ** 3 ? y * (24389 / 27) : 116 * Math.cbrt(y) - 16;
  return (l * 255) / 100;
}

function lightnessSpan(box: readonly PaletteSample[]): number {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (const color of box) {
    const light = perceptualLightness(color);
    if (light < low) low = light;
    if (light > high) high = light;
  }
  if (!Number.isFinite(low) || high <= low) return 0;
  return high - low;
}

function rgbSpanOf(box: readonly PaletteSample[]): { span: number; channel: 0 | 1 | 2 } | null {
  let r0 = 255;
  let r1 = 0;
  let g0 = 255;
  let g1 = 0;
  let b0 = 255;
  let b1 = 0;
  for (const color of box) {
    if (color.r < r0) r0 = color.r;
    if (color.r > r1) r1 = color.r;
    if (color.g < g0) g0 = color.g;
    if (color.g > g1) g1 = color.g;
    if (color.b < b0) b0 = color.b;
    if (color.b > b1) b1 = color.b;
  }
  const spans: [0 | 1 | 2, number][] = [
    [0, r1 - r0],
    [1, g1 - g0],
    [2, b1 - b0],
  ];
  spans.sort((left, right) => right[1] - left[1] || left[0] - right[0]);
  const chosen = spans[0];
  if (!chosen || chosen[1] <= 0) return null;
  return { span: chosen[1], channel: chosen[0] };
}

/**
 * Same population rule as `widestBox`, with perceptual lightness added.
 * Priority is max(widest RGB span, VALUE_LIGHT_WEIGHT × L* range).
 * A small lightness gap stays under the RGB span and does not take the cut.
 * A wide lightness gap is split along L* with the same weighted median.
 */
const VALUE_LIGHT_WEIGHT = 2;
/** How many times an L* step counts against one a* or b* step when value preservation assigns a dot. */
const VALUE_ASSIGN_L_WEIGHT = 2;

function valueWidestBox(boxes: readonly PaletteSample[][]): { index: number; span: number; channel: 0 | 1 | 2; lightness: boolean } | null {
  let best = -1;
  let bestSpan = -1;
  let bestChannel: 0 | 1 | 2 = 0;
  let bestScore = Number.NEGATIVE_INFINITY;
  let bestLight = -1;
  let bestLightness = false;
  for (let index = 0; index < boxes.length; index += 1) {
    const box = boxes[index];
    if (!box || box.length < 2) continue;
    const rgb = rgbSpanOf(box);
    if (!rgb) continue;
    const light = lightnessSpan(box);
    const weightedLight = VALUE_LIGHT_WEIGHT * light;
    const score = Math.max(rgb.span, weightedLight);
    const lightness = weightedLight > rgb.span;
    const better =
      score > bestScore ||
      (score === bestScore && (light > bestLight || (light === bestLight && (rgb.span > bestSpan || (rgb.span === bestSpan && index < best)))));
    if (!better) continue;
    best = index;
    bestSpan = rgb.span;
    bestChannel = rgb.channel;
    bestScore = score;
    bestLight = light;
    bestLightness = lightness;
  }
  if (best < 0 || bestSpan <= 0) return null;
  return { index: best, span: bestSpan, channel: bestChannel, lightness: bestLightness };
}

function splitAtLightness(box: readonly PaletteSample[]): [PaletteSample[], PaletteSample[]] {
  const ordered = box.slice().sort((left, right) => perceptualLightness(left) - perceptualLightness(right) || rgbKey(left.r, left.g, left.b) - rgbKey(right.r, right.g, right.b));
  let total = 0;
  for (const color of ordered) total += color.w;
  let acc = 0;
  let cut = Math.floor(ordered.length / 2);
  for (let index = 0; index < ordered.length - 1; index += 1) {
    acc += ordered[index]?.w ?? 0;
    if (acc >= total / 2) {
      cut = index + 1;
      break;
    }
  }
  if (cut <= 0 || cut >= ordered.length) cut = Math.floor(ordered.length / 2);
  return [ordered.slice(0, cut), ordered.slice(cut)];
}

function splitAtMedian(box: readonly PaletteSample[], channel: 0 | 1 | 2): [PaletteSample[], PaletteSample[]] {
  const ordered = orderedBy(box, channel);
  let total = 0;
  for (const color of ordered) total += color.w;
  let acc = 0;
  let cut = Math.floor(ordered.length / 2);
  for (let index = 0; index < ordered.length - 1; index += 1) {
    acc += ordered[index]?.w ?? 0;
    if (acc >= total / 2) {
      cut = index + 1;
      break;
    }
  }
  if (cut <= 0 || cut >= ordered.length) cut = Math.floor(ordered.length / 2);
  return [ordered.slice(0, cut), ordered.slice(cut)];
}

function familySlotBudget(samples: readonly PaletteSample[], family: readonly PaletteSample[], count: number): number {
  let total = 0;
  let familyWeight = 0;
  let otherChroma = 0;
  const familyKeys = new Set<number>();
  for (const color of family) {
    familyWeight += color.w;
    familyKeys.add(rgbKey(color.r, color.g, color.b));
  }
  for (const color of samples) {
    total += color.w;
    if (familyKeys.has(rgbKey(color.r, color.g, color.b))) continue;
    if (rgbHueSat(color).s >= HUE_SAT_FLOOR) otherChroma += color.w;
  }
  if (total <= 0 || familyKeys.size === 0) return 0;
  const presence = familyWeight / total;
  if (presence < HUE_FAMILY_FLOOR) return 0;
  const reserved = otherChroma / total >= 0.08 ? Math.max(1, Math.round(count * 0.4)) : 0;
  const cap = Math.min(count, Math.max(0, count - reserved));
  const share = Math.min(HUE_FAMILY_CAP, presence * 1.7);
  let slots = Math.round(count * share);
  if (cap > 0) slots = Math.max(slots, 1);
  const hues = family.map((color) => rgbHueSat(color).h).sort((left, right) => left - right);
  if (hues.length >= 2) {
    let gap = 0;
    for (let index = 0; index < hues.length; index += 1) {
      const current = hues[index] ?? 0;
      const next = index + 1 < hues.length ? (hues[index + 1] ?? 0) : (hues[0] ?? 0) + 360;
      gap = Math.max(gap, next - current);
    }
    if (360 - gap > 20 && familyKeys.size >= 2 && cap >= 2) slots = Math.max(slots, Math.min(2, cap, familyKeys.size));
  }
  return Math.max(0, Math.min(slots, familyKeys.size, cap));
}

/** Means taken only from the chosen hue family. The target RGB itself is never inserted. */
function hueFamilyMeans(
  samples: readonly PaletteSample[],
  hue: { r: number; g: number; b: number },
  count: number,
  value: boolean,
): { r: number; g: number; b: number }[] {
  const target = hueTargetOf(hue);
  if (!target || count < 1) return [];
  const family = samples.filter((color) => inHueFamily(color, target));
  const slots = familySlotBudget(samples, family, count);
  if (slots < 1) return [];
  return medianCutPalette(family, slots, value);
}


function srgbToLab(color: { r: number; g: number; b: number }): { l: number; a: number; b: number } {
  const linear = (channel: number) => {
    const coded = channel / 255;
    return coded <= 0.04045 ? coded / 12.92 : ((coded + 0.055) / 1.055) ** 2.4;
  };
  const r = linear(color.r);
  const g = linear(color.g);
  const b = linear(color.b);
  let x = r * 0.4124564 + g * 0.3575761 + b * 0.1804375;
  let y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
  let z = r * 0.0193339 + g * 0.119192 + b * 0.9503041;
  x /= 0.95047;
  z /= 1.08883;
  const cube = (6 / 29) ** 3;
  const f = (t: number) => (t > cube ? Math.cbrt(t) : (t * (24389 / 27) + 16) / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

function labToSrgb(lab: { l: number; a: number; b: number }): { r: number; g: number; b: number } {
  const fy = (lab.l + 16) / 116;
  const fx = lab.a / 500 + fy;
  const fz = fy - lab.b / 200;
  const delta = 6 / 29;
  const inv = (t: number) => (t > delta ? t ** 3 : 3 * delta * delta * (t - 4 / 29));
  const x = inv(fx) * 0.95047;
  const y = inv(fy);
  const z = inv(fz) * 1.08883;
  const rl = x * 3.240454836 - y * 1.5371388501 - z * 0.4985315469;
  const gl = x * -0.9692663899 + y * 1.8760109288 + z * 0.0415560823;
  const bl = x * 0.0556434196 - y * 0.2040258543 + z * 1.0572251625;
  const encode = (channel: number) => {
    const c = channel <= 0.0031308 ? 12.92 * channel : 1.055 * Math.max(channel, 0) ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(255, Math.max(0, c * 255)));
  };
  return { r: encode(rl), g: encode(gl), b: encode(bl) };
}

function weightedRgbMean(box: readonly PaletteSample[]): { r: number; g: number; b: number } {
  let red = 0;
  let green = 0;
  let blue = 0;
  let weight = 0;
  for (const color of box) {
    red += color.r * color.w;
    green += color.g * color.w;
    blue += color.b * color.w;
    weight += color.w;
  }
  if (weight <= 0) return { r: box[0]?.r ?? 0, g: box[0]?.g ?? 0, b: box[0]?.b ?? 0 };
  return { r: Math.round(red / weight), g: Math.round(green / weight), b: Math.round(blue / weight) };
}

/** Weighted mean in CIE Lab, then back to sRGB. One RGB in the box is returned unchanged. */
function weightedLabMean(box: readonly PaletteSample[]): { r: number; g: number; b: number } {
  let l = 0;
  let a = 0;
  let b = 0;
  let weight = 0;
  let onlyKey = -1;
  let mixed = false;
  for (const color of box) {
    const key = rgbKey(color.r, color.g, color.b);
    if (onlyKey < 0) onlyKey = key;
    else if (key !== onlyKey) mixed = true;
    const lab = srgbToLab(color);
    l += lab.l * color.w;
    a += lab.a * color.w;
    b += lab.b * color.w;
    weight += color.w;
  }
  const first = box[0];
  if (!first || weight <= 0) return { r: first?.r ?? 0, g: first?.g ?? 0, b: first?.b ?? 0 };
  if (!mixed) return { r: first.r, g: first.g, b: first.b };
  return labToSrgb({ l: l / weight, a: a / weight, b: b / weight });
}

/** Two passes: match dots by weighted Lab, then rebuild each mean from the dots that chose it. */
function refineValueMeans(
  samples: readonly PaletteSample[],
  means: readonly { r: number; g: number; b: number }[],
): { r: number; g: number; b: number }[] {
  let current = means.map((color) => ({ r: color.r, g: color.g, b: color.b }));
  for (let round = 0; round < 2; round += 1) {
    const slots: ReducedSlot[] = current.map((color) => ({ r: color.r, g: color.g, b: color.b }));
    const buckets: PaletteSample[][] = current.map(() => []);
    for (const sample of samples) {
      const nearest = nearestValueRgb(sample, slots);
      if (!nearest) continue;
      const index = slots.findIndex((slot) => slot != null && slot.r === nearest.r && slot.g === nearest.g && slot.b === nearest.b);
      const bucket = buckets[index];
      if (bucket) bucket.push(sample);
    }
    current = current.map((color, index) => {
      const bucket = buckets[index];
      return bucket && bucket.length > 0 ? weightedLabMean(bucket) : color;
    });
  }
  return current;
}

function medianCutPalette(
  samples: readonly PaletteSample[],
  limit: number,
  value = false,
): { r: number; g: number; b: number }[] {
  if (samples.length === 0 || limit < 1) return [];
  const sorted = samples.slice().sort((left, right) => rgbKey(left.r, left.g, left.b) - rgbKey(right.r, right.g, right.b));
  if (sorted.length <= limit) return sortReducedColors(sorted.map(({ r, g, b }) => ({ r, g, b })));
  const boxes: PaletteSample[][] = [sorted];
  while (boxes.length < limit) {
    const valued = value ? valueWidestBox(boxes) : null;
    const plain = valued ?? widestBox(boxes);
    const index = plain?.index ?? -1;
    const channel = plain?.channel ?? 0;
    const span = plain?.span ?? -1;
    if (index < 0 || span <= 0) break;
    const box = boxes[index];
    if (!box) break;
    const [left, right] = valued?.lightness ? splitAtLightness(box) : splitAtMedian(box, channel);
    boxes.splice(index, 1, left, right);
  }
  const means = value ? refineValueMeans(sorted, boxes.map((box) => weightedLabMean(box))) : boxes.map((box) => weightedRgbMean(box));
  const seen = new Set<number>();
  const unique: { r: number; g: number; b: number }[] = [];
  for (const color of means) {
    const key = rgbKey(color.r, color.g, color.b);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(color);
  }
  return sortReducedColors(unique);
}

/** Build `count` slots from palette colors. Fewer unique colors leave empty squares. Input order does not matter. */
export function buildReducedPalette(colors: readonly { r: number; g: number; b: number }[], count: ReducedCount): ReducedPalette {
  const seen = new Set<number>();
  const unique: PaletteSample[] = [];
  for (const color of colors) {
    const r = color.r & 255;
    const g = color.g & 255;
    const b = color.b & 255;
    const key = rgbKey(r, g, b);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ r, g, b, w: 1 });
  }
  const picked = medianCutPalette(unique, count);
  const slots: ReducedSlot[] = picked.map((color) => ({ r: color.r, g: color.g, b: color.b }));
  while (slots.length < count) slots.push(null);
  return {
    count,
    slots: slots.slice(0, count),
    generated: slots.slice(0, count).map(cloneReducedSlot),
  };
}

function collectOpaqueSamples(buffers: readonly Uint8ClampedArray[]): PaletteSample[] {
  const map = new Map<number, PaletteSample>();
  for (const data of buffers) {
    for (let index = 0; index + 3 < data.length; index += 4) {
      if ((data[index + 3] ?? 0) <= 0) continue;
      const r = data[index] ?? 0;
      const g = data[index + 1] ?? 0;
      const b = data[index + 2] ?? 0;
      const key = rgbKey(r, g, b);
      const found = map.get(key);
      if (found) found.w += 1;
      else map.set(key, { r, g, b, w: 1 });
    }
  }
  return [...map.values()];
}

function paletteFromColors(colors: readonly { r: number; g: number; b: number }[], count: ReducedCount, value = false): ReducedPalette {
  const slots: ReducedSlot[] = sortReducedColors(colors.map((color) => ({ r: color.r & 255, g: color.g & 255, b: color.b & 255 })))
    .slice(0, count)
    .map((color) => ({ r: color.r, g: color.g, b: color.b }));
  while (slots.length < count) slots.push(null);
  return { count, slots, generated: slots.map(cloneReducedSlot), ...(value ? { value: true } : {}) };
}

function slotKeySet(slots: readonly ReducedSlot[]): Set<number> {
  const allowed = new Set<number>();
  for (const slot of slots) {
    if (slot) allowed.add(rgbKey(slot.r, slot.g, slot.b));
  }
  return allowed;
}

function usedReducedColors(
  samples: readonly PaletteSample[],
  means: readonly { r: number; g: number; b: number }[],
  value = false,
): { r: number; g: number; b: number }[] {
  const slots: ReducedSlot[] = means.map((color) => ({ r: color.r, g: color.g, b: color.b }));
  const used: { r: number; g: number; b: number }[] = [];
  const seen = new Set<number>();
  for (const sample of samples) {
    const nearest = value ? nearestValueRgb(sample, slots) : nearestReducedRgb(sample, slots);
    if (!nearest) continue;
    const key = rgbKey(nearest.r, nearest.g, nearest.b);
    if (seen.has(key)) continue;
    seen.add(key);
    used.push(nearest);
  }
  return used;
}

/**
 * Palette for these dot buffers. Pixel counts weight the cut, so a large area beats a single speck.
 * At or under `count`, colors stay exact unless hue priority drops chips that look the same.
 * Over `count`, every returned color is one the dots will actually use.
 * `tune.hue` reserves palette slots for that hue family, then fills the rest from the hue-off cut.
 * The target RGB is never inserted. A family that is barely present gets no reserved chip.
 * Near-duplicate hue means are dropped, then empty slots are filled from the hue-off cut
 * by the color that most reduces the opaque-dot match error.
 * Hue-off results are not passed through that filter.
 * `tune.value` keeps the lightness-first split, then averages each box in CIE Lab
 * and matches dots by Lab distance with L* counted VALUE_ASSIGN_L_WEIGHT times.
 * It is ignored when false, and also ignored at 4 or 8 colors.
 * Hue-only cuts stay on the original RGB mean and RGB match.
 * Omit every field, or pass false/null, for the original cut.
 * Later adjustments (saturation, distance, dither) can be added as their own optional fields.
 */
export type ReducePlanTune = {
  hue?: { r: number; g: number; b: number } | null;
  value?: boolean;
};

export function planReducedImage(
  buffers: readonly Uint8ClampedArray[],
  count: ReducedCount,
  tune?: ReducePlanTune,
  samples?: readonly PaletteSample[] | null,
): ReducedPalette {
  const colors = samples ?? collectOpaqueSamples(buffers);
  const hue = tune?.hue ?? null;
  const value = tune?.value === true && (count === 16 || count === 32);
  if (colors.length <= count) {
    const exact = colors.map(({ r, g, b }) => ({ r, g, b }));
    if (!hue) return paletteFromColors(exact, count);
    return paletteFromColors(fillHuePalette(exact, exact, count, colors, false), count);
  }
  const family = hue ? hueFamilyMeans(colors, hue, count, value) : [];
  const plainMeans = medianCutPalette(colors, count, value);
  const plainUsed = usedReducedColors(colors, plainMeans, value);
  if (!hue || family.length === 0) return paletteFromColors(plainUsed, count, value);
  const usedHue = usedReducedColors(colors, family, value);
  return paletteFromColors(fillHuePalette(usedHue, plainUsed, count, colors, value), count, value);
}

/** True when every opaque dot already uses one of these slots. Clear cells are ignored. */
export function opaqueFitsSlots(buffers: readonly Uint8ClampedArray[], slots: readonly ReducedSlot[]): boolean {
  const allowed = slotKeySet(slots);
  for (const data of buffers) {
    for (let index = 0; index + 3 < data.length; index += 4) {
      if ((data[index + 3] ?? 0) <= 0) continue;
      if (!allowed.has(rgbKey(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0))) return false;
    }
  }
  return true;
}

/**
 * Shift opaque RGB before a reduction. 0 and 0 leave every byte alone.
 * Contrast is measured from mid gray, then brightness is added. Alpha stays.
 * Clear cells, including any RGB they store, stay put.
 */
export function gradeReducePixels(data: Uint8ClampedArray, brightness: number, contrast: number): boolean {
  const bright = Math.min(100, Math.max(-100, Math.round(brightness)));
  const tone = Math.min(100, Math.max(-100, Math.round(contrast)));
  if (bright === 0 && tone === 0) return false;
  const factor = (100 + tone) / 100;
  const shift = (bright / 100) * 255;
  let changed = false;
  for (let index = 0; index + 3 < data.length; index += 4) {
    if ((data[index + 3] ?? 0) <= 0) continue;
    for (let channel = 0; channel < 3; channel += 1) {
      const value = data[index + channel] ?? 0;
      const next = Math.max(0, Math.min(255, Math.round((value - 128) * factor + 128 + shift)));
      if (next === value) continue;
      data[index + channel] = next;
      changed = true;
    }
  }
  return changed;
}

/**
 * Graded copies and the opaque-color tally for one reduce preview.
 * `sources` are the untouched layer buffers, in the order the preview scans them.
 * The same source objects, brightness, and contrast reuse both results.
 * A new source object, even with the same bytes, builds them again.
 */
export type ReducePrep = {
  sources: readonly Uint8ClampedArray[];
  brightness: number;
  contrast: number;
  graded: Uint8ClampedArray[];
  samples: PaletteSample[];
};

export function prepareReduceWork(
  sources: readonly Uint8ClampedArray[],
  brightness: number,
  contrast: number,
  cache: ReducePrep | null,
): { prep: ReducePrep; reused: boolean; graded: boolean; collected: boolean } {
  const bright = Math.min(100, Math.max(-100, Math.round(brightness)));
  const tone = Math.min(100, Math.max(-100, Math.round(contrast)));
  if (
    cache &&
    cache.brightness === bright &&
    cache.contrast === tone &&
    cache.sources.length === sources.length &&
    cache.sources.every((buffer, index) => buffer === sources[index])
  ) {
    return { prep: cache, reused: true, graded: false, collected: false };
  }
  const gradedBuffers = sources.map((buffer) => new Uint8ClampedArray(buffer));
  const needsGrade = bright !== 0 || tone !== 0;
  if (needsGrade) {
    for (const buffer of gradedBuffers) gradeReducePixels(buffer, bright, tone);
  }
  const prep: ReducePrep = {
    sources,
    brightness: bright,
    contrast: tone,
    graded: gradedBuffers,
    samples: collectOpaqueSamples(gradedBuffers),
  };
  return { prep, reused: false, graded: needsGrade, collected: true };
}

/** Palette built from one `ReducePrep`. Count, hue, and value are part of the key. */
export type ReducePaletteCache = {
  prep: ReducePrep;
  count: ReducedCount;
  hueKey: string;
  value: boolean;
  palette: ReducedPalette;
};

function paletteHueKey(hue: { r: number; g: number; b: number } | null): string {
  if (!hue) return "";
  return `${hue.r & 255},${hue.g & 255},${hue.b & 255}`;
}

/**
 * Reuse a median-cut palette while the graded samples, color count, hue, and value stay the same.
 * The stored palette is never returned, so later edits cannot change the cache.
 */
export function prepareReducePalette(
  prep: ReducePrep,
  count: ReducedCount,
  tune: ReducePlanTune | undefined,
  cache: ReducePaletteCache | null,
): { cache: ReducePaletteCache; reused: boolean; palette: ReducedPalette } {
  const hue = tune?.hue ?? null;
  const value = tune?.value === true;
  const hueKey = paletteHueKey(hue);
  if (cache && cache.prep === prep && cache.count === count && cache.hueKey === hueKey && cache.value === value) {
    const palette = cloneReducedPalette(cache.palette);
    if (palette) return { cache, reused: true, palette };
  }
  const built = planReducedImage(prep.graded, count, { hue, value }, prep.samples);
  const stored = cloneReducedPalette(built) ?? built;
  const palette = cloneReducedPalette(stored) ?? stored;
  return { cache: { prep, count, hueKey, value, palette: stored }, reused: false, palette };
}

/**
 * Move opaque RGB onto `palette`. Alpha stays. Clear cells stay clear, even when they store an RGB.
 * A color already on the palette is not rewritten.
 */
export function applyReducedImage(buffers: readonly Uint8ClampedArray[], palette: ReducedPalette): boolean {
  const allowed = slotKeySet(palette.slots);
  let changed = false;
  for (const data of buffers) {
    for (let index = 0; index + 3 < data.length; index += 4) {
      if ((data[index + 3] ?? 0) <= 0) continue;
      const key = rgbKey(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0);
      if (allowed.has(key)) continue;
      const nearest = palette.value
        ? nearestValueRgb({ r: data[index] ?? 0, g: data[index + 1] ?? 0, b: data[index + 2] ?? 0 }, palette.slots)
        : nearestReducedRgb({ r: data[index] ?? 0, g: data[index + 1] ?? 0, b: data[index + 2] ?? 0 }, palette.slots);
      if (!nearest) continue;
      data[index] = nearest.r;
      data[index + 1] = nearest.g;
      data[index + 2] = nearest.b;
      changed = true;
    }
  }
  return changed;
}

/** 2×2 ordered thresholds. The middle level is a checkerboard. Brighter mixes pass more cells. */
const DITHER_BAYER = [
  [0, 2],
  [3, 1],
] as const;
/** Source lightness within this many L* of the base color stays a flat color. */
const DITHER_L_DEAD = 6;
const DITHER_HUE_LIMIT = 45;

function ditherMod2(value: number): number {
  return ((value % 2) + 2) % 2;
}

function ditherActive(mix: number): number {
  let active = 0;
  if (mix > 0) active += 1;
  if (mix > 0.25) active += 1;
  if (mix > 0.5) active += 1;
  if (mix > 0.75) active += 1;
  return active;
}

function ditherKeepActive(active: number, strength: number): number {
  if (strength >= 100) return active;
  if (strength <= 0) return 0;
  return Math.floor((active * strength) / 100);
}

function ditherPartner(
  source: { r: number; g: number; b: number },
  base: { r: number; g: number; b: number },
  slots: readonly ReducedSlot[],
): { r: number; g: number; b: number } | null {
  const from = srgbToLab(source);
  const baseLab = srgbToLab(base);
  if (Math.abs(from.l - baseLab.l) <= DITHER_L_DEAD) return null;
  const lighter = from.l > baseLab.l;
  const sourceHue = rgbHueSat(source);
  let best: { r: number; g: number; b: number } | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const slot of slots) {
    if (!slot || (slot.r === base.r && slot.g === base.g && slot.b === base.b)) continue;
    const lab = srgbToLab(slot);
    if (lighter ? lab.l <= baseLab.l : lab.l >= baseLab.l) continue;
    const slotHue = rgbHueSat(slot);
    if (sourceHue.s >= HUE_SAT_FLOOR && slotHue.s >= HUE_SAT_FLOOR && hueArc(sourceHue.h, slotHue.h) > DITHER_HUE_LIMIT) continue;
    const score = (lab.l - from.l) ** 2 + (lab.a - from.a) ** 2 + (lab.b - from.b) ** 2;
    if (score < bestScore) {
      best = slot;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Paint opaque dots with an existing reduced palette.
 * Mid lightness mixes the nearest palette color with one lighter or darker palette color.
 * The mix is a fixed 2×2 checker, so a brighter source uses more of the lighter color.
 * `strength` is 0–100. 100 keeps every partner cell the checker would use.
 * Lower values keep that same pair and the same cell order, but fewer partner cells.
 * 0 uses only the base color.
 * Clear cells, including any RGB they store, stay put. No color outside the palette is created.
 */
const DITHER_NO_PARTNER = 0x1000000;

/** Base and partner colors for one buffer. Strength is applied later and does not change these. */
export type CheckerDitherPlan = {
  source: Uint8ClampedArray;
  palette: ReducedPalette;
  width: number;
  height: number;
  originX: number;
  originY: number;
  index: Uint32Array;
  base: Uint32Array;
  partner: Uint32Array;
  active: Uint8Array;
  bayer: Uint8Array;
  searches: number;
};

function growUint32(buffer: Uint32Array, next: number): Uint32Array<ArrayBuffer> {
  const grown = new Uint32Array(next);
  grown.set(buffer);
  return grown;
}

function growUint8(buffer: Uint8Array, next: number): Uint8Array<ArrayBuffer> {
  const grown = new Uint8Array(next);
  grown.set(buffer);
  return grown;
}

function trimUint32(buffer: Uint32Array, count: number): Uint32Array<ArrayBuffer> {
  const next = new Uint32Array(count);
  next.set(buffer.subarray(0, count));
  return next;
}

function trimUint8(buffer: Uint8Array, count: number): Uint8Array<ArrayBuffer> {
  const next = new Uint8Array(count);
  next.set(buffer.subarray(0, count));
  return next;
}

/**
 * Find the checker base and partner for every opaque dot that is not already a palette color.
 * The source buffer is only read. Strength is not part of this result.
 */
export function planCheckerDither(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  palette: ReducedPalette,
  originX = 0,
  originY = 0,
): CheckerDitherPlan | null {
  if (width < 1 || height < 1 || source.length < width * height * 4) return null;
  const allowed = slotKeySet(palette.slots);
  let cap = 64;
  let count = 0;
  let index = new Uint32Array(cap);
  let base = new Uint32Array(cap);
  let partner = new Uint32Array(cap);
  let active = new Uint8Array(cap);
  let bayer = new Uint8Array(cap);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4;
      if ((source[at + 3] ?? 0) <= 0) continue;
      const color = { r: source[at] ?? 0, g: source[at + 1] ?? 0, b: source[at + 2] ?? 0 };
      if (allowed.has(rgbKey(color.r, color.g, color.b))) continue;
      const chosen = palette.value ? nearestValueRgb(color, palette.slots) : nearestReducedRgb(color, palette.slots);
      if (!chosen) continue;
      const pair = ditherPartner(color, chosen, palette.slots);
      let mixActive = 0;
      let cell = 0;
      if (pair) {
        const from = srgbToLab(color).l;
        const baseL = srgbToLab(chosen).l;
        const partnerL = srgbToLab(pair).l;
        const span = partnerL - baseL;
        const mix = span === 0 ? 0 : Math.min(1, Math.max(0, (from - baseL) / span));
        mixActive = ditherActive(mix);
        cell = DITHER_BAYER[ditherMod2(originY + y)]?.[ditherMod2(originX + x)] ?? 0;
      }
      if (count === cap) {
        cap *= 2;
        index = growUint32(index, cap);
        base = growUint32(base, cap);
        partner = growUint32(partner, cap);
        active = growUint8(active, cap);
        bayer = growUint8(bayer, cap);
      }
      index[count] = at;
      base[count] = rgbKey(chosen.r, chosen.g, chosen.b);
      partner[count] = pair ? rgbKey(pair.r, pair.g, pair.b) : DITHER_NO_PARTNER;
      active[count] = mixActive;
      bayer[count] = cell;
      count += 1;
    }
  }
  return {
    source,
    palette,
    width,
    height,
    originX,
    originY,
    index: trimUint32(index, count),
    base: trimUint32(base, count),
    partner: trimUint32(partner, count),
    active: trimUint8(active, count),
    bayer: trimUint8(bayer, count),
    searches: count,
  };
}

/** Reuse a plan while the source buffer, palette object, size, and origin stay the same. */
export function prepareCheckerDither(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  palette: ReducedPalette,
  originX: number,
  originY: number,
  cache: CheckerDitherPlan | null,
): { plan: CheckerDitherPlan | null; reused: boolean } {
  if (
    cache &&
    cache.source === source &&
    cache.palette === palette &&
    cache.width === width &&
    cache.height === height &&
    cache.originX === originX &&
    cache.originY === originY
  ) {
    return { plan: cache, reused: true };
  }
  return { plan: planCheckerDither(source, width, height, palette, originX, originY), reused: false };
}

/** Apply a stored checker plan. Only the strength threshold runs here. */
export function applyCheckerDitherPlan(data: Uint8ClampedArray, plan: CheckerDitherPlan, strength = 100): boolean {
  if (plan.width < 1 || plan.height < 1 || data.length < plan.width * plan.height * 4) return false;
  const amount = Math.min(100, Math.max(0, strength));
  let changed = false;
  for (let entry = 0; entry < plan.searches; entry += 1) {
    const index = plan.index[entry] ?? 0;
    const baseKey = plan.base[entry] ?? 0;
    let chosen = baseKey;
    const partnerKey = plan.partner[entry] ?? DITHER_NO_PARTNER;
    if (amount > 0 && partnerKey !== DITHER_NO_PARTNER && (plan.bayer[entry] ?? 0) + 1 <= ditherKeepActive(plan.active[entry] ?? 0, amount)) {
      chosen = partnerKey;
    }
    const red = (chosen >> 16) & 255;
    const green = (chosen >> 8) & 255;
    const blue = chosen & 255;
    if (data[index] === red && data[index + 1] === green && data[index + 2] === blue) continue;
    data[index] = red;
    data[index + 1] = green;
    data[index + 2] = blue;
    changed = true;
  }
  return changed;
}

export function applyCheckerDither(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  palette: ReducedPalette,
  originX = 0,
  originY = 0,
  strength = 100,
): boolean {
  const plan = planCheckerDither(data, width, height, palette, originX, originY);
  if (!plan) return false;
  return applyCheckerDitherPlan(data, plan, strength);
}

/** Visible color change. Softer shading stays below this and is not treated as an edge. */
const EDGE_DELTA_MIN = 15;
/** At full strength, a boundary color may be this much farther in ΔE than the collapsed color. */
const EDGE_SLACK = 48;

/**
 * After a reduction, pull a collapsed boundary back apart using colors already in the palette.
 * Only the side that fits the shared color worse can move. Strength widens how far that color may be.
 * 0 changes nothing. Clear cells and alpha stay. No new color is created.
 */
export function applyEdgePreserve(
  data: Uint8ClampedArray,
  source: Uint8ClampedArray,
  width: number,
  height: number,
  palette: ReducedPalette,
  strength: number,
): boolean {
  const amount = Math.min(100, Math.max(0, Math.round(strength)));
  if (amount <= 0 || width < 1 || height < 1) return false;
  const cells = width * height;
  if (data.length < cells * 4 || source.length < cells * 4) return false;
  const fit = (color: { r: number; g: number; b: number }, slot: { r: number; g: number; b: number }) =>
    palette.value ? labAssignDistance(srgbToLab(color), srgbToLab(slot)) : rgbAssignDistance(color, slot);
  const at = (buffer: Uint8ClampedArray, x: number, y: number) => {
    const index = (y * width + x) * 4;
    return { r: buffer[index] ?? 0, g: buffer[index + 1] ?? 0, b: buffer[index + 2] ?? 0, a: buffer[index + 3] ?? 0, index };
  };
  const next = new Uint32Array(cells);
  const move = new Uint8Array(cells);
  let changed = false;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = at(source, x, y);
      if (pixel.a <= 0) continue;
      const mine = at(data, x, y);
      const shared = { r: mine.r, g: mine.g, b: mine.b };
      const found: { color: { r: number; g: number; b: number } | null; edge: number } = { color: null, edge: 0 };
      const look = (nx: number, ny: number) => {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) return;
        const other = at(source, nx, ny);
        if (other.a <= 0) return;
        const edge = deltaE76(pixel, other);
        if (edge < EDGE_DELTA_MIN || edge < found.edge) return;
        const painted = at(data, nx, ny);
        if (painted.r === shared.r && painted.g === shared.g && painted.b === shared.b) {
          found.color = { r: other.r, g: other.g, b: other.b };
          found.edge = edge;
        }
      };
      look(x - 1, y);
      look(x + 1, y);
      look(x, y - 1);
      look(x, y + 1);
      const neighbor = found.color;
      if (!neighbor) continue;
      const myFit = fit(pixel, shared);
      const neighborFit = fit(neighbor, shared);
      const myKey = rgbKey(pixel.r, pixel.g, pixel.b);
      const neighborKey = rgbKey(neighbor.r, neighbor.g, neighbor.b);
      if (myFit < neighborFit || (myFit === neighborFit && myKey <= neighborKey)) continue;
      let alt: { r: number; g: number; b: number } | null = null;
      let altFit = Number.POSITIVE_INFINITY;
      for (const slot of palette.slots) {
        if (!slot || (slot.r === shared.r && slot.g === shared.g && slot.b === shared.b)) continue;
        const mineFit = fit(pixel, slot);
        if (mineFit >= fit(neighbor, slot) || mineFit >= altFit) continue;
        alt = slot;
        altFit = mineFit;
      }
      if (!alt) continue;
      const room = deltaE76(pixel, shared) + (EDGE_SLACK * amount) / 100;
      if (deltaE76(pixel, alt) > room) continue;
      next[y * width + x] = rgbKey(alt.r, alt.g, alt.b);
      move[y * width + x] = 1;
      changed = true;
    }
  }
  if (!changed) return false;
  for (let index = 0; index < cells; index += 1) {
    if (!move[index]) continue;
    const key = next[index] ?? 0;
    const offset = index * 4;
    data[offset] = (key >> 16) & 255;
    data[offset + 1] = (key >> 8) & 255;
    data[offset + 2] = key & 255;
  }
  return true;
}

/**
 * Edge candidates for one buffer. Strength is not part of the choice.
 * Every pixel that reached an alternate color is stored, even if the current strength would reject it.
 * The reduced buffer is read only while building. Later strength changes reuse the indexes and colors.
 */
export type EdgePreservePlan = {
  source: Uint8ClampedArray;
  palette: ReducedPalette;
  dithered: boolean;
  ditherStrength: number;
  width: number;
  height: number;
  originX: number;
  originY: number;
  index: Uint32Array;
  alt: Uint32Array;
  count: number;
};

export function planEdgePreserve(
  data: Uint8ClampedArray,
  source: Uint8ClampedArray,
  width: number,
  height: number,
  palette: ReducedPalette,
  dithered: boolean,
  ditherStrength: number,
  originX = 0,
  originY = 0,
): EdgePreservePlan | null {
  if (width < 1 || height < 1) return null;
  const cells = width * height;
  if (data.length < cells * 4 || source.length < cells * 4) return null;
  const fit = (color: { r: number; g: number; b: number }, slot: { r: number; g: number; b: number }) =>
    palette.value ? labAssignDistance(srgbToLab(color), srgbToLab(slot)) : rgbAssignDistance(color, slot);
  const at = (buffer: Uint8ClampedArray, x: number, y: number) => {
    const index = (y * width + x) * 4;
    return { r: buffer[index] ?? 0, g: buffer[index + 1] ?? 0, b: buffer[index + 2] ?? 0, a: buffer[index + 3] ?? 0, index };
  };
  let cap = 64;
  let count = 0;
  let index = new Uint32Array(cap);
  let alt = new Uint32Array(cap);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = at(source, x, y);
      if (pixel.a <= 0) continue;
      const mine = at(data, x, y);
      const shared = { r: mine.r, g: mine.g, b: mine.b };
      const found: { color: { r: number; g: number; b: number } | null; edge: number } = { color: null, edge: 0 };
      const look = (nx: number, ny: number) => {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) return;
        const other = at(source, nx, ny);
        if (other.a <= 0) return;
        const edge = deltaE76(pixel, other);
        if (edge < EDGE_DELTA_MIN || edge < found.edge) return;
        const painted = at(data, nx, ny);
        if (painted.r === shared.r && painted.g === shared.g && painted.b === shared.b) {
          found.color = { r: other.r, g: other.g, b: other.b };
          found.edge = edge;
        }
      };
      look(x - 1, y);
      look(x + 1, y);
      look(x, y - 1);
      look(x, y + 1);
      const neighbor = found.color;
      if (!neighbor) continue;
      const myFit = fit(pixel, shared);
      const neighborFit = fit(neighbor, shared);
      const myKey = rgbKey(pixel.r, pixel.g, pixel.b);
      const neighborKey = rgbKey(neighbor.r, neighbor.g, neighbor.b);
      if (myFit < neighborFit || (myFit === neighborFit && myKey <= neighborKey)) continue;
      let chosen: { r: number; g: number; b: number } | null = null;
      let altFit = Number.POSITIVE_INFINITY;
      for (const slot of palette.slots) {
        if (!slot || (slot.r === shared.r && slot.g === shared.g && slot.b === shared.b)) continue;
        const mineFit = fit(pixel, slot);
        if (mineFit >= fit(neighbor, slot) || mineFit >= altFit) continue;
        chosen = slot;
        altFit = mineFit;
      }
      if (!chosen) continue;
      if (count === cap) {
        cap *= 2;
        index = growUint32(index, cap);
        alt = growUint32(alt, cap);
      }
      index[count] = pixel.index;
      alt[count] = rgbKey(chosen.r, chosen.g, chosen.b);
      count += 1;
    }
  }
  return {
    source,
    palette,
    dithered,
    ditherStrength,
    width,
    height,
    originX,
    originY,
    index: trimUint32(index, count),
    alt: trimUint32(alt, count),
    count,
  };
}

/** Reuse candidates while the graded buffer, stored palette, dither settings, size, and origin stay the same. */
export function prepareEdgePreserve(
  data: Uint8ClampedArray,
  source: Uint8ClampedArray,
  width: number,
  height: number,
  palette: ReducedPalette,
  dithered: boolean,
  ditherStrength: number,
  originX: number,
  originY: number,
  cache: EdgePreservePlan | null,
): { plan: EdgePreservePlan | null; reused: boolean } {
  if (
    cache &&
    cache.source === source &&
    cache.palette === palette &&
    cache.dithered === dithered &&
    cache.ditherStrength === ditherStrength &&
    cache.width === width &&
    cache.height === height &&
    cache.originX === originX &&
    cache.originY === originY
  ) {
    return { plan: cache, reused: true };
  }
  return { plan: planEdgePreserve(data, source, width, height, palette, dithered, ditherStrength, originX, originY), reused: false };
}

/**
 * Accept cached edge candidates with the same room test as `applyEdgePreserve`.
 * The two distances are computed again from the graded source and the pre-edge pixels.
 * Alpha is left unchanged. Strength 0 writes nothing.
 */
export function applyEdgePreservePlan(
  data: Uint8ClampedArray,
  source: Uint8ClampedArray,
  plan: EdgePreservePlan,
  strength: number,
): boolean {
  const amount = Math.min(100, Math.max(0, Math.round(strength)));
  if (amount <= 0 || plan.width < 1 || plan.height < 1) return false;
  const cells = plan.width * plan.height;
  if (data.length < cells * 4 || source.length < cells * 4) return false;
  let changed = false;
  for (let entry = 0; entry < plan.count; entry += 1) {
    const index = plan.index[entry] ?? 0;
    const altKey = plan.alt[entry] ?? 0;
    const pixel = { r: source[index] ?? 0, g: source[index + 1] ?? 0, b: source[index + 2] ?? 0 };
    const shared = { r: data[index] ?? 0, g: data[index + 1] ?? 0, b: data[index + 2] ?? 0 };
    const alt = { r: (altKey >> 16) & 255, g: (altKey >> 8) & 255, b: altKey & 255 };
    const room = deltaE76(pixel, shared) + (EDGE_SLACK * amount) / 100;
    if (deltaE76(pixel, alt) > room) continue;
    if (data[index] === alt.r && data[index + 1] === alt.g && data[index + 2] === alt.b) continue;
    data[index] = alt.r;
    data[index + 1] = alt.g;
    data[index + 2] = alt.b;
    changed = true;
  }
  return changed;
}

/** Adjustments applied while an imported picture is first turned into dots. */
export type ImportDotTune = {
  brightness: number;
  contrast: number;
  value: boolean;
  edge: boolean;
  edgeStrength: number;
};

/**
 * Finest existing reduced count. Value and edge read a reduced palette,
 * so an import uses this count only when one of those is on. Off leaves the sampled colors.
 */
const IMPORT_DOT_COUNT: ReducedCount = 32;

/**
 * Turn a source picture into dots.
 * Brightness and contrast are applied to a copy, then the picture is fitted.
 * Value and edge then use the same reduction path as the reduce dialog.
 * The source buffer is not changed. Alpha of clear cells stays clear.
 */
export function composeImportedDots(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  tune: ImportDotTune,
): Uint8ClampedArray {
  const graded = new Uint8ClampedArray(src);
  const brightness = Math.min(100, Math.max(-100, Math.round(tune.brightness)));
  const contrast = Math.min(100, Math.max(-100, Math.round(tune.contrast)));
  if (brightness !== 0 || contrast !== 0) gradeReducePixels(graded, brightness, contrast);
  const dots = blitContain(graded, srcW, srcH, dstW, dstH);
  const value = tune.value === true;
  const edge = tune.edge === true && Math.round(tune.edgeStrength) > 0;
  if (!value && !edge) return dots;
  const beforeEdge = edge ? new Uint8ClampedArray(dots) : null;
  const palette = planReducedImage([dots], IMPORT_DOT_COUNT, { value });
  applyReducedImage([dots], palette);
  if (beforeEdge) applyEdgePreserve(dots, beforeEdge, dstW, dstH, palette, tune.edgeStrength);
  return dots;
}

/**
 * Keep a gradient inside the reduced palette.
 * New colors fill empty slots in order, without duplicates. Anything past the cap snaps to the nearest slot.
 * Untouched cells and clear cells stay. Alpha of a changed cell stays.
 */
export function fitReducedGradient(
  data: Uint8ClampedArray,
  before: Uint8ClampedArray,
  slots: readonly ReducedSlot[],
): { slots: ReducedSlot[] } {
  const next = slots.map(cloneReducedSlot);
  const allowed = slotKeySet(next);
  const blanks: number[] = [];
  next.forEach((slot, index) => {
    if (!slot) blanks.push(index);
  });
  const fresh: { r: number; g: number; b: number }[] = [];
  const seen = new Set<number>();
  const cells = Math.min(data.length, before.length);
  for (let index = 0; index + 3 < cells; index += 4) {
    if ((data[index + 3] ?? 0) <= 0) continue;
    if ((data[index] ?? 0) === (before[index] ?? 0) && (data[index + 1] ?? 0) === (before[index + 1] ?? 0) && (data[index + 2] ?? 0) === (before[index + 2] ?? 0)) continue;
    const key = rgbKey(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0);
    if (allowed.has(key) || seen.has(key)) continue;
    seen.add(key);
    fresh.push({ r: data[index] ?? 0, g: data[index + 1] ?? 0, b: data[index + 2] ?? 0 });
  }
  for (const color of fresh) {
    const index = blanks.shift();
    if (index == null) break;
    next[index] = { r: color.r, g: color.g, b: color.b };
    allowed.add(rgbKey(color.r, color.g, color.b));
  }
  for (let index = 0; index + 3 < cells; index += 4) {
    if ((data[index + 3] ?? 0) <= 0) continue;
    if ((data[index] ?? 0) === (before[index] ?? 0) && (data[index + 1] ?? 0) === (before[index + 1] ?? 0) && (data[index + 2] ?? 0) === (before[index + 2] ?? 0)) continue;
    const key = rgbKey(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0);
    if (allowed.has(key)) continue;
    const nearest = nearestReducedRgb({ r: data[index] ?? 0, g: data[index + 1] ?? 0, b: data[index + 2] ?? 0 }, next);
    if (!nearest) {
      data[index] = before[index] ?? 0;
      data[index + 1] = before[index + 1] ?? 0;
      data[index + 2] = before[index + 2] ?? 0;
      data[index + 3] = before[index + 3] ?? 0;
      continue;
    }
    data[index] = nearest.r;
    data[index + 1] = nearest.g;
    data[index + 2] = nearest.b;
  }
  return { slots: next };
}

/** Snap RGB this edit just wrote onto the reduced palette. A color with nowhere to go is put back. Clear cells stay. */
export function constrainChangedRgb(data: Uint8ClampedArray, before: Uint8ClampedArray, slots: readonly ReducedSlot[]): boolean {
  const allowed = slotKeySet(slots);
  let changed = false;
  const cells = Math.min(data.length, before.length);
  for (let index = 0; index + 3 < cells; index += 4) {
    if ((data[index + 3] ?? 0) <= 0) continue;
    if ((data[index] ?? 0) === (before[index] ?? 0) && (data[index + 1] ?? 0) === (before[index + 1] ?? 0) && (data[index + 2] ?? 0) === (before[index + 2] ?? 0)) continue;
    const key = rgbKey(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0);
    if (allowed.has(key)) continue;
    const nearest = nearestReducedRgb({ r: data[index] ?? 0, g: data[index + 1] ?? 0, b: data[index + 2] ?? 0 }, slots);
    if (!nearest) {
      data[index] = before[index] ?? 0;
      data[index + 1] = before[index + 1] ?? 0;
      data[index + 2] = before[index + 2] ?? 0;
      data[index + 3] = before[index + 3] ?? 0;
      changed = true;
      continue;
    }
    data[index] = nearest.r;
    data[index + 1] = nearest.g;
    data[index + 2] = nearest.b;
    changed = true;
  }
  return changed;
}

export function nearestReducedRgb(
  color: { r: number; g: number; b: number },
  slots: readonly ReducedSlot[],
): { r: number; g: number; b: number } | null {
  let best: { r: number; g: number; b: number } | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const slot of slots) {
    if (!slot) continue;
    const distance = (slot.r - color.r) ** 2 + (slot.g - color.g) ** 2 + (slot.b - color.b) ** 2;
    if (distance < bestDistance || (distance === bestDistance && best && rgbKey(slot.r, slot.g, slot.b) < rgbKey(best.r, best.g, best.b))) {
      bestDistance = distance;
      best = { r: slot.r, g: slot.g, b: slot.b };
    }
  }
  return best;
}

/** Lab match used only while lightness preservation built the palette. L* is weighted; hue still counts. */
function nearestValueRgb(
  color: { r: number; g: number; b: number },
  slots: readonly ReducedSlot[],
): { r: number; g: number; b: number } | null {
  const from = srgbToLab(color);
  let best: { r: number; g: number; b: number } | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const slot of slots) {
    if (!slot) continue;
    const to = srgbToLab(slot);
    const light = VALUE_ASSIGN_L_WEIGHT * (from.l - to.l);
    const distance = light * light + (from.a - to.a) ** 2 + (from.b - to.b) ** 2;
    if (distance < bestDistance || (distance === bestDistance && best && rgbKey(slot.r, slot.g, slot.b) < rgbKey(best.r, best.g, best.b))) {
      bestDistance = distance;
      best = { r: slot.r, g: slot.g, b: slot.b };
    }
  }
  return best;
}

/**
 * Replace one exact RGB on this buffer only.
 * Clear cells stay clear, even if they still store that RGB. Other colors stay put.
 * A changed cell keeps its alpha. Returns how many cells changed.
 */
export function replaceExactRgb(
  data: Uint8ClampedArray,
  from: { r: number; g: number; b: number },
  to: { r: number; g: number; b: number },
): number {
  if (from.r === to.r && from.g === to.g && from.b === to.b) return 0;
  let painted = 0;
  for (let index = 0; index + 3 < data.length; index += 4) {
    if ((data[index + 3] ?? 0) <= 0) continue;
    if ((data[index] ?? 0) !== from.r || (data[index + 1] ?? 0) !== from.g || (data[index + 2] ?? 0) !== from.b) continue;
    data[index] = to.r & 255;
    data[index + 1] = to.g & 255;
    data[index + 2] = to.b & 255;
    painted += 1;
  }
  return painted;
}

/**
 * Copy `source` into `data`, then apply exact RGB swaps. Alpha is copied and never remapped.
 * Clear cells stay clear. Reading `source` each time keeps a preview from stacking.
 */
export function restoreRemappedRgb(
  data: Uint8ClampedArray,
  source: Uint8ClampedArray,
  swaps: ReadonlyMap<number, { r: number; g: number; b: number }>,
): number {
  const cells = Math.min(data.length, source.length);
  let painted = 0;
  for (let index = 0; index + 3 < cells; index += 4) {
    const r = source[index] ?? 0;
    const g = source[index + 1] ?? 0;
    const b = source[index + 2] ?? 0;
    const a = source[index + 3] ?? 0;
    data[index + 3] = a;
    if (a <= 0) {
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      continue;
    }
    const next = swaps.get(rgbKey(r, g, b));
    if (!next || (next.r === r && next.g === g && next.b === b)) {
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      continue;
    }
    data[index] = next.r & 255;
    data[index + 1] = next.g & 255;
    data[index + 2] = next.b & 255;
    painted += 1;
  }
  return painted;
}

/** Snap RGB that this edit just wrote, when it is not already a reduced-palette color. Alpha and untouched cells stay. */
export function snapChangedRgb(data: Uint8ClampedArray, before: Uint8ClampedArray, slots: readonly ReducedSlot[]): boolean {
  const allowed = new Set<number>();
  for (const slot of slots) {
    if (slot) allowed.add(rgbKey(slot.r, slot.g, slot.b));
  }
  if (allowed.size === 0) return false;
  let changed = false;
  const cells = Math.min(data.length, before.length);
  for (let index = 0; index + 3 < cells; index += 4) {
    if ((data[index + 3] ?? 0) <= 0) continue;
    if ((data[index] ?? 0) === (before[index] ?? 0) && (data[index + 1] ?? 0) === (before[index + 1] ?? 0) && (data[index + 2] ?? 0) === (before[index + 2] ?? 0)) continue;
    const key = rgbKey(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0);
    if (allowed.has(key)) continue;
    const nearest = nearestReducedRgb({ r: data[index] ?? 0, g: data[index + 1] ?? 0, b: data[index + 2] ?? 0 }, slots);
    if (!nearest) continue;
    data[index] = nearest.r;
    data[index + 1] = nearest.g;
    data[index + 2] = nearest.b;
    changed = true;
  }
  return changed;
}

function readReducedSlot(value: unknown): ReducedSlot | undefined {
  if (value == null) return null;
  if (!value || typeof value !== "object") return undefined;
  const row = value as { r?: unknown; g?: unknown; b?: unknown };
  if (!inkByte(row.r) || !inkByte(row.g) || !inkByte(row.b)) return undefined;
  return { r: row.r, g: row.g, b: row.b };
}

/** Drop a saved reduced palette that is not one of the four sizes. Missing data stays missing. */
export function parseReducedPalette(value: unknown): ReducedPalette | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { count?: unknown; slots?: unknown; generated?: unknown };
  if (typeof row.count !== "number" || !isReducedCount(row.count) || !Array.isArray(row.slots) || row.slots.length !== row.count) return null;
  const slots: ReducedSlot[] = [];
  for (const entry of row.slots) {
    const slot = readReducedSlot(entry);
    if (slot === undefined) return null;
    slots.push(slot);
  }
  const generated: ReducedSlot[] = [];
  const source = Array.isArray(row.generated) && row.generated.length === row.count ? row.generated : slots;
  for (const entry of source) {
    const slot = readReducedSlot(entry);
    if (slot === undefined) return null;
    generated.push(slot);
  }
  const palette: ReducedPalette = { count: row.count, slots, generated };
  if ((row as { value?: unknown }).value === true) palette.value = true;
  return palette;
}

export type PixelHistory = { undo: Uint8ClampedArray[]; redo: Uint8ClampedArray[] };

export const PIXEL_HISTORY_LIMIT = 40;

export function emptyPixelHistory(): PixelHistory {
  return { undo: [], redo: [] };
}

/** Remember the buffer from before one edit. A new edit drops the redo branch. */
export function notePixelHistory(history: PixelHistory, before: Uint8ClampedArray): void {
  history.undo.push(before);
  if (history.undo.length > PIXEL_HISTORY_LIMIT) history.undo.shift();
  history.redo = [];
}

export function undoPixelHistory(history: PixelHistory, current: Uint8ClampedArray): Uint8ClampedArray | null {
  const prev = history.undo.pop();
  if (!prev) return null;
  history.redo.push(current);
  return prev;
}

export function redoPixelHistory(history: PixelHistory, current: Uint8ClampedArray): Uint8ClampedArray | null {
  const next = history.redo.pop();
  if (!next) return null;
  history.undo.push(current);
  return next;
}

/** RGBA kept for one layer. Layers omitted from a snapshot keep their live buffers on restore. */
export type HistoryLayerPixels = {
  id: string;
  pixels: Uint8ClampedArray;
  rest: ImagePlane | null;
};

export type HistoryLivePixels = {
  id: string;
  visible: boolean;
  pixels: Uint8ClampedArray;
  rest: ImagePlane | null;
};

export type HistoryRestoredPixels = {
  id: string;
  visible: boolean;
  pixels: Uint8ClampedArray;
  rest: ImagePlane | null;
  /** True when `pixels` and `rest` are copies of the snapshot. False when the live buffers were kept. */
  fromSnapshot: boolean;
};

function copyHistoryBuffer(pixels: Uint8ClampedArray): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels);
}

function copyHistoryRest(rest: ImagePlane | null | undefined): ImagePlane | null {
  if (!rest || rest.width < 1 || rest.height < 1 || rest.pixels.length < rest.width * rest.height * 4) return null;
  return { x: rest.x, y: rest.y, width: rest.width, height: rest.height, pixels: new Uint8ClampedArray(rest.pixels) };
}

/**
 * Layer ids the inverse snapshot has to keep.
 * A layer saved on the way down must be saved on the way back, and so must a layer that exists only on the current side.
 * Ids that are not in the live document are still returned; the caller skips those.
 */
export function historyRedoChangedIds(beforeLayerIds: readonly string[], beforeChangedIds: readonly string[], currentLayerIds: readonly string[]): string[] {
  const before = new Set(beforeLayerIds);
  const ids = new Set<string>();
  for (const id of beforeChangedIds) ids.add(id);
  for (const id of currentLayerIds) {
    if (!before.has(id)) ids.add(id);
  }
  return [...ids];
}

/**
 * Rebuild layer pixels from a snapshot.
 * Saved RGBA is copied, so later edits cannot rewrite the history entry.
 * A layer with no saved RGBA keeps the live buffers.
 * An existing layer keeps its current visibility. A layer that is neither live nor saved cannot be rebuilt.
 */
export function restoreHistoryLayerPixels(
  metas: readonly { id: string; visible: boolean }[],
  changed: readonly HistoryLayerPixels[],
  live: readonly HistoryLivePixels[],
): HistoryRestoredPixels[] | null {
  const saved = new Map<string, HistoryLayerPixels>();
  for (const entry of changed) saved.set(entry.id, entry);
  const liveById = new Map<string, HistoryLivePixels>();
  for (const entry of live) liveById.set(entry.id, entry);
  const out: HistoryRestoredPixels[] = [];
  for (const meta of metas) {
    const shot = saved.get(meta.id);
    const current = liveById.get(meta.id);
    if (shot) {
      out.push({
        id: meta.id,
        visible: current ? current.visible : meta.visible,
        pixels: copyHistoryBuffer(shot.pixels),
        rest: copyHistoryRest(shot.rest),
        fromSnapshot: true,
      });
      continue;
    }
    if (!current) return null;
    out.push({
      id: meta.id,
      visible: current.visible,
      pixels: current.pixels,
      rest: current.rest,
      fromSnapshot: false,
    });
  }
  return out;
}

/** One changed cell, with both RGBA values. `cells` are pixel indexes (`y * width + x`), not byte offsets. */
export type HistoryPixelDiff = {
  id: string;
  cells: Uint32Array;
  /** Packed RGBA from before the edit. 4 bytes per cell, same order as `cells`. */
  before: Uint8Array;
  /** Packed RGBA from after the edit. 4 bytes per cell, same order as `cells`. */
  after: Uint8Array;
};

/** Index + before RGBA + after RGBA. */
export function historyPixelDiffBytes(cells: number): number {
  return cells * 12;
}

export function historyPixelDiffSize(diff: HistoryPixelDiff): number {
  return diff.cells.byteLength + diff.before.byteLength + diff.after.byteLength;
}

/** A diff this large is not smaller than the layer buffer, so the caller should store the layer instead. */
export function historyPixelDiffPrefersFull(cells: number, layerBytes: number): boolean {
  return cells > 0 && historyPixelDiffBytes(cells) >= layerBytes;
}

/** Changed cells recorded while an edit is happening. `cells` are pixel indexes. */
export type PixelEditLog = {
  cells: Uint32Array;
  before: Uint8Array;
  after: Uint8Array;
  count: number;
};

export function createPixelEditLog(capacity = 16): PixelEditLog {
  const room = Math.max(1, capacity);
  return { cells: new Uint32Array(room), before: new Uint8Array(room * 4), after: new Uint8Array(room * 4), count: 0 };
}

/** Remember one cell. Identical RGBA is ignored. The caller must not record the same index twice. */
export function notePixelEdit(
  log: PixelEditLog,
  index: number,
  beforeR: number,
  beforeG: number,
  beforeB: number,
  beforeA: number,
  afterR: number,
  afterG: number,
  afterB: number,
  afterA: number,
): void {
  if (beforeR === afterR && beforeG === afterG && beforeB === afterB && beforeA === afterA) return;
  let count = log.count;
  if (count === log.cells.length) {
    const room = Math.max(16, count * 2);
    const cells = new Uint32Array(room);
    const before = new Uint8Array(room * 4);
    const after = new Uint8Array(room * 4);
    cells.set(log.cells);
    before.set(log.before);
    after.set(log.after);
    log.cells = cells;
    log.before = before;
    log.after = after;
  }
  log.cells[count] = index;
  const at = count * 4;
  log.before[at] = beforeR;
  log.before[at + 1] = beforeG;
  log.before[at + 2] = beforeB;
  log.before[at + 3] = beforeA;
  log.after[at] = afterR;
  log.after[at + 1] = afterG;
  log.after[at + 2] = afterB;
  log.after[at + 3] = afterA;
  log.count = count + 1;
}

/** Same packed diff as a full-buffer compare. Cells are ordered by pixel index. */
export function historyPixelDiffFromLog(id: string, log: PixelEditLog): HistoryPixelDiff | null {
  const count = log.count;
  if (count < 1) return null;
  const order = Array.from({ length: count }, (_, index) => index);
  order.sort((a, b) => (log.cells[a] ?? 0) - (log.cells[b] ?? 0));
  const cells = new Uint32Array(count);
  const before = new Uint8Array(count * 4);
  const after = new Uint8Array(count * 4);
  for (let index = 0; index < count; index += 1) {
    const from = order[index] ?? 0;
    cells[index] = log.cells[from] ?? 0;
    before.set(log.before.subarray(from * 4, from * 4 + 4), index * 4);
    after.set(log.after.subarray(from * 4, from * 4 + 4), index * 4);
  }
  return { id, cells, before, after };
}

/** Write one side of a log onto `target`. A bad index writes nothing. */
export function applyPixelEditLog(target: Uint8ClampedArray, log: PixelEditLog, side: "before" | "after"): boolean {
  const count = log.count;
  for (let index = 0; index < count; index += 1) {
    const byte = (log.cells[index] ?? 0) * 4;
    if (byte < 0 || byte + 3 >= target.length) return false;
  }
  const packed = side === "before" ? log.before : log.after;
  for (let index = 0; index < count; index += 1) {
    const byte = (log.cells[index] ?? 0) * 4;
    const at = index * 4;
    target[byte] = packed[at] ?? 0;
    target[byte + 1] = packed[at + 1] ?? 0;
    target[byte + 2] = packed[at + 2] ?? 0;
    target[byte + 3] = packed[at + 3] ?? 0;
  }
  return true;
}

/** How many pixels differ. Null when the buffers cannot be compared cell by cell. */
export function countChangedPixels(before: Uint8ClampedArray, after: Uint8ClampedArray): number | null {
  if (before.length !== after.length || (before.length & 3) !== 0) return null;
  let count = 0;
  for (let index = 0; index < before.length; index += 4) {
    if (
      before[index] !== after[index] ||
      (before[index + 1] ?? 0) !== (after[index + 1] ?? 0) ||
      (before[index + 2] ?? 0) !== (after[index + 2] ?? 0) ||
      (before[index + 3] ?? 0) !== (after[index + 3] ?? 0)
    ) {
      count += 1;
    }
  }
  return count;
}

/**
 * Pixels whose RGBA actually changed.
 * Alpha-only changes count. Clear cells keep the RGB that was stored.
 * Returns null when nothing changed or the buffers are not the same length.
 * The result does not alias either buffer.
 */
export function historyPixelDiff(id: string, before: Uint8ClampedArray, after: Uint8ClampedArray): HistoryPixelDiff | null {
  const count = countChangedPixels(before, after);
  if (count == null || count === 0) return null;
  const cells = new Uint32Array(count);
  const beforeRgba = new Uint8Array(count * 4);
  const afterRgba = new Uint8Array(count * 4);
  let at = 0;
  for (let index = 0; index < before.length; index += 4) {
    if (
      before[index] === after[index] &&
      (before[index + 1] ?? 0) === (after[index + 1] ?? 0) &&
      (before[index + 2] ?? 0) === (after[index + 2] ?? 0) &&
      (before[index + 3] ?? 0) === (after[index + 3] ?? 0)
    ) {
      continue;
    }
    cells[at] = index / 4;
    const dest = at * 4;
    beforeRgba[dest] = before[index] ?? 0;
    beforeRgba[dest + 1] = before[index + 1] ?? 0;
    beforeRgba[dest + 2] = before[index + 2] ?? 0;
    beforeRgba[dest + 3] = before[index + 3] ?? 0;
    afterRgba[dest] = after[index] ?? 0;
    afterRgba[dest + 1] = after[index + 1] ?? 0;
    afterRgba[dest + 2] = after[index + 2] ?? 0;
    afterRgba[dest + 3] = after[index + 3] ?? 0;
    at += 1;
  }
  return { id, cells, before: beforeRgba, after: afterRgba };
}

/** True when every cell fits in `targetLength` and both RGBA packs match the cell count. */
export function historyPixelDiffFits(diff: HistoryPixelDiff, targetLength: number): boolean {
  const count = diff.cells.length;
  if (diff.before.length !== count * 4 || diff.after.length !== count * 4) return false;
  for (let index = 0; index < count; index += 1) {
    const byte = (diff.cells[index] ?? 0) * 4;
    if (byte < 0 || byte + 3 >= targetLength) return false;
  }
  return true;
}

/**
 * Write one side onto `target`.
 * Checks every cell before writing, so a bad index leaves the buffer alone.
 * Does not modify `diff`.
 */
export function applyHistoryPixelDiff(target: Uint8ClampedArray, diff: HistoryPixelDiff, side: "before" | "after"): boolean {
  if (!historyPixelDiffFits(diff, target.length)) return false;
  const packed = side === "before" ? diff.before : diff.after;
  for (let index = 0; index < diff.cells.length; index += 1) {
    const byte = (diff.cells[index] ?? 0) * 4;
    const from = index * 4;
    target[byte] = packed[from] ?? 0;
    target[byte + 1] = packed[from + 1] ?? 0;
    target[byte + 2] = packed[from + 2] ?? 0;
    target[byte + 3] = packed[from + 3] ?? 0;
  }
  return true;
}

/**
 * Copy a diff and replace one side with the bytes now in `current`.
 * Used when Undo / Redo stores the pixels that are actually on the canvas.
 * Returns null without reading past the buffer. `diff` is not modified.
 */
export function invertHistoryPixelDiff(
  diff: HistoryPixelDiff,
  current: Uint8ClampedArray,
  refresh: "before" | "after",
): HistoryPixelDiff | null {
  if (!historyPixelDiffFits(diff, current.length)) return null;
  const cells = new Uint32Array(diff.cells);
  const before = new Uint8Array(diff.before);
  const after = new Uint8Array(diff.after);
  const into = refresh === "before" ? before : after;
  for (let index = 0; index < cells.length; index += 1) {
    const byte = (cells[index] ?? 0) * 4;
    const dest = index * 4;
    into[dest] = current[byte] ?? 0;
    into[dest + 1] = current[byte + 1] ?? 0;
    into[dest + 2] = current[byte + 2] ?? 0;
    into[dest + 3] = current[byte + 3] ?? 0;
  }
  return { id: diff.id, cells, before, after };
}

export function rememberColor(used: readonly PixelColor[], color: PixelColor): PixelColor[] {
  if (color.a <= 0) return [...used];
  const key = rgbKey(color.r, color.g, color.b);
  if (used.some((entry) => rgbKey(entry.r, entry.g, entry.b) === key)) return [...used];
  return [{ r: color.r, g: color.g, b: color.b, a: 255 }, ...used];
}

export function usesOffCube(data: Uint8ClampedArray): boolean {
  for (let index = 0; index < data.length; index += 4) {
    if ((data[index + 3] ?? 0) <= 0) continue;
    if (!cubeHas(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0)) return true;
  }
  return false;
}

/** 10% transparent → alpha 230. 50% → 128. 90% → 26. The number is transparency, not remaining coverage. */
export function alphaByte(percent: number): number {
  const step = ALPHA_PERCENTS.includes(percent as AlphaPercent) ? percent : 50;
  return Math.round(((100 - step) / 100) * 255);
}

export function alphaSwatch(percent: number): PixelColor {
  const t = Math.max(0, Math.min(1, (percent - 10) / 80));
  return {
    r: Math.round(186 - t * 160),
    g: Math.round(214 - t * 150),
    b: Math.round(255 - t * 30),
    a: 255,
  };
}

export function hasPartialAlpha(data: Uint8ClampedArray): boolean {
  for (let index = 3; index < data.length; index += 4) {
    const alpha = data[index] ?? 0;
    if (alpha > 0 && alpha < 255) return true;
  }
  return false;
}

/**
 * Remove transparency-edit marks only.
 * Cells with alpha 1–254 become opaque. RGB, empty cells, and already opaque cells stay.
 * Returns null when there is nothing to clear. The input buffer is not changed.
 */
export function clearTransparencyEdits(data: Uint8ClampedArray): Uint8ClampedArray | null {
  const copy = new Uint8ClampedArray(data);
  let touched = false;
  for (let index = 3; index < copy.length; index += 4) {
    const alpha = copy[index] ?? 0;
    if (alpha <= 0 || alpha >= 255) continue;
    copy[index] = 255;
    touched = true;
  }
  return touched ? copy : null;
}

export function canvasHasInk(data: Uint8ClampedArray): boolean {
  for (let index = 3; index < data.length; index += 4) {
    if ((data[index] ?? 0) > 0) return true;
  }
  return false;
}

/** Change only alpha. A clear cell has no RGB to keep, so it is left alone. */
export function writeAlpha(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number, alpha: number): boolean {
  const { width, height } = gridOf(size);
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  const pixel = readPixel(data, size, x, y);
  if (pixel.a <= 0) return false;
  const next = Math.max(0, Math.min(255, Math.round(alpha)));
  if (pixel.a === next) return false;
  writePixel(data, size, x, y, { r: pixel.r, g: pixel.g, b: pixel.b, a: next });
  return true;
}

/** Flood one exact RGBA region and change only its alpha. Cells outside `selection` are left alone. */
export function floodAlpha(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number, alpha: number, selection: PixelSelection | null = null, log: PixelEditLog | null = null): number {
  const { width, height } = gridOf(size);
  if (x < 0 || y < 0 || x >= width || y >= height) return 0;
  if (selection && !selectionHas(selection, x, y, size)) return 0;
  const target = readPixel(data, size, x, y);
  if (target.a <= 0) return 0;
  const next = Math.max(0, Math.min(255, Math.round(alpha)));
  if (target.a === next) return 0;
  return floodFill(data, size, x, y, { r: target.r, g: target.g, b: target.b, a: next }, selection, log);
}

/** Colored cells become opaque. Clear cells stay clear. The source buffer is not changed. */
export function bakeOpaque(data: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  for (let index = 3; index < out.length; index += 4) {
    if ((out[index] ?? 0) > 0) out[index] = 255;
  }
  return out;
}

/**
 * Edit-only picture. The source RGB stays put.
 * The art is ghosted, and blue gets stronger as the pixel gets more transparent.
 */
export function previewAlpha(data: Uint8ClampedArray, size: PixelSpan): Uint8ClampedArray {
  const { width, height } = gridOf(size);
  const out = new Uint8ClampedArray(width * height * 4);
  const cells = Math.min(Math.floor(data.length / 4), Math.floor(out.length / 4));
  for (let index = 0; index < cells; index += 1) {
    const at = index * 4;
    const alpha = data[at + 3] ?? 0;
    if (alpha <= 0) continue;
    const cover = alpha / 255;
    const artA = 0.45 * cover;
    const blueA = (1 - cover) * 0.92;
    const outA = blueA + artA * (1 - blueA);
    if (outA <= 0) continue;
    const keep = artA * (1 - blueA);
    out[at] = Math.round((24 * blueA + (data[at] ?? 0) * keep) / outA);
    out[at + 1] = Math.round((72 * blueA + (data[at + 1] ?? 0) * keep) / outA);
    out[at + 2] = Math.round((220 * blueA + (data[at + 2] ?? 0) * keep) / outA);
    out[at + 3] = Math.round(outA * 255);
  }
  return out;
}

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return PIXEL_ZOOM_MIN;
  return Math.max(PIXEL_ZOOM_MIN, Math.min(PIXEL_ZOOM_MAX, Math.round(value)));
}

/** Keep the point under the cursor still when the centered frame changes size. */
export function panAfterZoom(pan: number, cursor: number, origin: number, oldSize: number, newSize: number, center: number): number {
  if (oldSize < 1 || newSize < 1) return pan;
  const offset = cursor - origin;
  const newOrigin = cursor - offset * (newSize / oldSize);
  return newOrigin - center + newSize / 2;
}

/**
 * Stored cell under a view cell.
 * A horizontal mirror only swaps the column. Callers still write the original buffer.
 */
export function viewCellToLogical(x: number, y: number, width: number, mirrorX: boolean): { x: number; y: number } {
  if (!mirrorX || !(width > 0)) return { x, y };
  return { x: width - 1 - x, y };
}

/** Stored point under a view point. The right edge, x = width, lands on logical 0. */
export function viewPointToLogical(x: number, y: number, width: number, mirrorX: boolean): { x: number; y: number } {
  if (!mirrorX || !(width > 0)) return { x, y };
  return { x: width - x, y };
}

/** Left edge of a logical span, in cells, so chrome sits on the side the user sees. */
export function viewSpanLeft(x: number, span: number, frameCells: number, mirrorX: boolean): number {
  if (!mirrorX) return x;
  return frameCells - (x + span);
}

const PALETTE: PixelColor[] = [];
for (const r of PIXEL_LEVELS) {
  for (const g of PIXEL_LEVELS) {
    for (const b of PIXEL_LEVELS) PALETTE.push({ r, g, b, a: 255 });
  }
}

/** 8×8×8 opaque RGB cube. Transparent is a separate tool color, not one of these 512. */
export const PIXEL_PALETTE: readonly PixelColor[] = PALETTE;

/** Display order. White is the first cell, black the next. The other 510 keep their cube order. */
export const PIXEL_PALETTE_ORDER: readonly number[] = (() => {
  let white = 0;
  let black = 0;
  const rest: number[] = [];
  PIXEL_PALETTE.forEach((color, index) => {
    const kind = isPaletteMono(color);
    if (kind === "white") white = index;
    else if (kind === "black") black = index;
    else rest.push(index);
  });
  return [white, black, ...rest];
})();

const CUBE_KEYS = new Set<number>(PIXEL_PALETTE.map((color) => rgbKey(color.r, color.g, color.b)));

function cubeHas(r: number, g: number, b: number): boolean {
  return CUBE_KEYS.has(rgbKey(r, g, b));
}

/** Near the ink red, so the first pen color is obvious on a transparent canvas. */
export const PIXEL_DEFAULT_INDEX = 393;

export type PixelRect = { x: number; y: number; w: number; h: number };

/** A rectangle, or a pixel mask for a freehand lasso or a magic-wand region. The mask is display-only data and is never painted into the image. */
export type PixelSelection =
  | { kind: "rect"; rect: PixelRect }
  | { kind: "lasso"; mask: Uint8Array; bounds: PixelRect };

export function selectionBox(selection: PixelSelection): PixelRect {
  return selection.kind === "rect" ? selection.rect : selection.bounds;
}

/**
 * Place a menu under an anchor, then keep the whole menu inside the stage.
 * Coordinates are relative to the stage center. A short stage pins the menu to the top edge.
 */
export function clampFollowMenu(
  anchorLeft: number,
  anchorBottom: number,
  stageW: number,
  stageH: number,
  menuW: number,
  menuH: number,
  gap = 4,
  edge = 6,
): { left: number; top: number } {
  let top = anchorBottom + gap;
  let left = anchorLeft;
  if (stageH > 0 && menuH > 0) {
    const minTop = -stageH / 2 + edge;
    const maxTop = stageH / 2 - edge - menuH;
    top = maxTop < minTop ? minTop : Math.min(maxTop, Math.max(minTop, top));
  }
  if (stageW > 0 && menuW > 0) {
    const minLeft = -stageW / 2 + edge;
    const maxLeft = stageW / 2 - edge - menuW;
    left = maxLeft < minLeft ? minLeft : Math.min(maxLeft, Math.max(minLeft, left));
  }
  return { left, top };
}

export function clonePixelSelection(selection: PixelSelection | null): PixelSelection | null {
  if (!selection) return null;
  if (selection.kind === "rect") return { kind: "rect", rect: { ...selection.rect } };
  return { kind: "lasso", mask: new Uint8Array(selection.mask), bounds: { ...selection.bounds } };
}

/** Move a selection with the pixels when the canvas changes size. Cells that leave the canvas are dropped. */
export function shiftPixelSelection(
  selection: PixelSelection | null,
  dx: number,
  dy: number,
  oldSpan: PixelSpan,
  nextSpan: PixelSpan,
): PixelSelection | null {
  if (!selection) return null;
  const oldGrid = gridOf(oldSpan);
  const nextGrid = gridOf(nextSpan);
  if (selection.kind === "rect") {
    const rect = selection.rect;
    const x0 = Math.max(0, rect.x + dx);
    const y0 = Math.max(0, rect.y + dy);
    const x1 = Math.min(nextGrid.width, rect.x + dx + rect.w);
    const y1 = Math.min(nextGrid.height, rect.y + dy + rect.h);
    if (x1 <= x0 || y1 <= y0) return null;
    return { kind: "rect", rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
  }
  const mask = new Uint8Array(nextGrid.width * nextGrid.height);
  let minX = nextGrid.width;
  let minY = nextGrid.height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = 0; y < oldGrid.height; y += 1) {
    for (let x = 0; x < oldGrid.width; x += 1) {
      if (selection.mask[y * oldGrid.width + x] !== 1) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= nextGrid.width || ny >= nextGrid.height) continue;
      mask[ny * nextGrid.width + nx] = 1;
      count += 1;
      if (nx < minX) minX = nx;
      if (ny < minY) minY = ny;
      if (nx > maxX) maxX = nx;
      if (ny > maxY) maxY = ny;
    }
  }
  if (count === 0) return null;
  const rect = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  if (count === rect.w * rect.h) return { kind: "rect", rect };
  return { kind: "lasso", mask, bounds: rect };
}

export function selectionHas(selection: PixelSelection, x: number, y: number, size: PixelSpan): boolean {
  const { width, height } = gridOf(size);
  if (selection.kind === "rect") return rectHas(selection.rect, x, y);
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  return selection.mask[y * width + x] === 1;
}

export type StampCut = { width: number; height: number; rgba: Uint8ClampedArray };

/**
 * Tight copy of every dot whose alpha is above 0, including partial alpha.
 * Fully clear margins are dropped. Holes inside the box stay clear.
 * The source buffer is not changed.
 */
export function trimStampPixels(data: Uint8ClampedArray, width: number, height: number): StampCut | null {
  const box = opaquePixelBounds(data, { width, height });
  if (!box || box.w < 1 || box.h < 1) return null;
  const rgba = new Uint8ClampedArray(box.w * box.h * 4);
  for (let y = 0; y < box.h; y += 1) {
    const from = ((box.y + y) * width + box.x) * 4;
    rgba.set(data.subarray(from, from + box.w * 4), y * box.w * 4);
  }
  return { width: box.w, height: box.h, rgba };
}

/**
 * Top-left of a stamp so the clicked cell is its center.
 * Odd sizes put the center pixel on that cell.
 * Even sizes keep the click on the upper-left pixel of the central pair,
 * so the extra pixel falls toward the bottom-right and the error stays half a pixel.
 */
export function stampOrigin(cellX: number, cellY: number, width: number, height: number): { x: number; y: number } {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  return {
    x: cellX - Math.floor((w - 1) / 2),
    y: cellY - Math.floor((h - 1) / 2),
  };
}

/**
 * Copy stamp dots onto a canvas. Alpha 0 does not erase. Other dots replace the cell, so the stamp's color and alpha stay.
 * Cells outside the canvas or the selection are skipped. The stamp buffer is not changed.
 * Returns how many cells actually changed.
 */
export function paintStamp(
  dest: Uint8ClampedArray,
  destW: number,
  destH: number,
  stamp: StampCut,
  originX: number,
  originY: number,
  selection: PixelSelection | null = null,
): number {
  if (destW < 1 || destH < 1 || stamp.width < 1 || stamp.height < 1) return 0;
  if (dest.length < destW * destH * 4 || stamp.rgba.length < stamp.width * stamp.height * 4) return 0;
  const span = { width: destW, height: destH };
  let wrote = 0;
  for (let y = 0; y < stamp.height; y += 1) {
    const dy = originY + y;
    if (dy < 0 || dy >= destH) continue;
    for (let x = 0; x < stamp.width; x += 1) {
      const dx = originX + x;
      if (dx < 0 || dx >= destW) continue;
      if (selection && !selectionHas(selection, dx, dy, span)) continue;
      const from = (y * stamp.width + x) * 4;
      const alpha = stamp.rgba[from + 3] ?? 0;
      if (alpha <= 0) continue;
      const to = (dy * destW + dx) * 4;
      const red = stamp.rgba[from] ?? 0;
      const green = stamp.rgba[from + 1] ?? 0;
      const blue = stamp.rgba[from + 2] ?? 0;
      if ((dest[to] ?? 0) === red && (dest[to + 1] ?? 0) === green && (dest[to + 2] ?? 0) === blue && (dest[to + 3] ?? 0) === alpha) continue;
      dest[to] = red;
      dest[to + 1] = green;
      dest[to + 2] = blue;
      dest[to + 3] = alpha;
      wrote += 1;
    }
  }
  return wrote;
}

export type StoredStamp = { id: string; name: string; width: number; height: number; png: string };

const STAMP_NAME_MAX = 40;

/** Next automatic name. Existing numbered names are skipped. Other names do not matter. */
export function nextStampName(names: readonly string[]): string {
  let max = 0;
  for (const name of names) {
    const match = /^スタンプ(\d+)$/.exec(name);
    if (!match) continue;
    const value = Number(match[1]);
    if (Number.isInteger(value) && value > max) max = value;
  }
  return `スタンプ${max + 1}`;
}

/** Keep order, ids, and names. Broken rows are dropped. */
export function parseStampList(raw: string): StoredStamp[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  const list = parsed && typeof parsed === "object" && Array.isArray((parsed as { stamps?: unknown }).stamps) ? (parsed as { stamps: unknown[] }).stamps : [];
  const out: StoredStamp[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as { id?: unknown; name?: unknown; width?: unknown; height?: unknown; png?: unknown };
    if (typeof row.id !== "string" || row.id.length === 0 || seen.has(row.id)) continue;
    if (typeof row.png !== "string" || row.png.length === 0) continue;
    if (!Number.isInteger(row.width) || !Number.isInteger(row.height)) continue;
    const width = row.width as number;
    const height = row.height as number;
    if (width < 1 || height < 1 || width > 4096 || height > 4096) continue;
    const name = typeof row.name === "string" ? row.name.trim().slice(0, STAMP_NAME_MAX) : "";
    if (!name) continue;
    seen.add(row.id);
    out.push({ id: row.id, name, width, height, png: row.png });
  }
  return out;
}

export function encodeStampList(stamps: readonly StoredStamp[]): string {
  return JSON.stringify({
    stamps: stamps.map((stamp) => ({ id: stamp.id, name: stamp.name, width: stamp.width, height: stamp.height, png: stamp.png })),
  });
}

/** Swap selected and unselected cells. Pixel data is not touched. A solid block stays a rectangle. */
export function invertPixelSelection(selection: PixelSelection, size: PixelSpan): PixelSelection | null {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1) return null;
  const mask = new Uint8Array(width * height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (selectionHas(selection, x, y, size)) continue;
      mask[y * width + x] = 1;
      count += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (count === 0) return null;
  const rect = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  if (count === rect.w * rect.h) return { kind: "rect", rect };
  return { kind: "lasso", mask, bounds: rect };
}

/**
 * Cells to select from one layer buffer. The buffer is not changed.
 * `rgba` is normal drawing: any alpha above 0, including partial alpha. Clear RGB is not drawn.
 * `alpha` is the transparency edit stored in that same buffer: alpha from 1 through 254.
 * Opaque ink (255) is the normal picture and is left out. The preview composite is not read.
 * A solid block is a rectangle. A gap stays a mask. Nothing to select returns null.
 */
export function selectDrawnPixels(data: Uint8ClampedArray, span: PixelSpan, mode: "rgba" | "alpha" = "rgba"): PixelSelection | null {
  const { width, height } = gridOf(span);
  if (width < 1 || height < 1 || data.length < width * height * 4) return null;
  const mask = new Uint8Array(width * height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  const alphaOnly = mode === "alpha";
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(row + x) * 4 + 3] ?? 0;
      if (alphaOnly ? alpha <= 0 || alpha >= 255 : alpha <= 0) continue;
      mask[row + x] = 1;
      count += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (count === 0) return null;
  const rect = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  if (count === rect.w * rect.h) return { kind: "rect", rect };
  return { kind: "lasso", mask, bounds: rect };
}

/** Inclusive pixel bounds. The result sits on whole cells inside the canvas. */
export function pixelRect(x0: number, y0: number, x1: number, y1: number, size: PixelSpan): PixelRect | null {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1) return null;
  const clampX = (value: number) => Math.max(0, Math.min(width - 1, Math.round(value)));
  const clampY = (value: number) => Math.max(0, Math.min(height - 1, Math.round(value)));
  const left = Math.min(clampX(x0), clampX(x1));
  const right = Math.max(clampX(x0), clampX(x1));
  const top = Math.min(clampY(y0), clampY(y1));
  const bottom = Math.max(clampY(y0), clampY(y1));
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

export function rectHas(rect: PixelRect, x: number, y: number): boolean {
  return x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;
}

/** Slide the box only. The pixels stay where they are. The box stays fully on the canvas. */
export function slideRect(rect: PixelRect, dx: number, dy: number, size: PixelSpan): PixelRect {
  const { width, height } = gridOf(size);
  const x = Math.max(0, Math.min(Math.max(0, width - rect.w), rect.x + dx));
  const y = Math.max(0, Math.min(Math.max(0, height - rect.h), rect.y + dy));
  return { x, y, w: rect.w, h: rect.h };
}

function forEachCell(size: PixelSpan, rect: PixelRect | null, visit: (x: number, y: number) => void): void {
  const { width, height } = gridOf(size);
  const x0 = rect ? Math.max(0, rect.x) : 0;
  const y0 = rect ? Math.max(0, rect.y) : 0;
  const x1 = rect ? Math.min(width, rect.x + rect.w) : width;
  const y1 = rect ? Math.min(height, rect.y + rect.h) : height;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) visit(x, y);
  }
}

/**
 * `rgba` clears color and alpha. `alpha` puts painted cells back to opaque and leaves RGB alone.
 * A null rect covers the whole canvas. Empty cells stay empty in alpha mode.
 */
export function clearPixels(data: Uint8ClampedArray, size: PixelSpan, rect: PixelRect | null, mode: "rgba" | "alpha"): void {
  const { width, height } = gridOf(size);
  forEachCell(size, rect, (x, y) => {
    const pixel = readPixel(data, size, x, y);
    if (mode === "alpha") {
      if (pixel.a > 0 && pixel.a !== 255) writePixel(data, size, x, y, { r: pixel.r, g: pixel.g, b: pixel.b, a: 255 });
      return;
    }
    writePixel(data, size, x, y, PIXEL_CLEAR);
  });
}

/** `alpha` writes only alpha, and only onto cells that already have ink. */
export function fillRect(data: Uint8ClampedArray, size: PixelSpan, rect: PixelRect, color: PixelColor, mode: "rgba" | "alpha"): void {
  const { width, height } = gridOf(size);
  forEachCell(size, rect, (x, y) => {
    if (mode === "alpha") {
      const pixel = readPixel(data, size, x, y);
      if (pixel.a <= 0) return;
      writePixel(data, size, x, y, { r: pixel.r, g: pixel.g, b: pixel.b, a: color.a });
      return;
    }
    if (color.a <= 0) {
      writePixel(data, size, x, y, PIXEL_CLEAR);
      return;
    }
    writeRgb(data, size, x, y, color);
  });
}

/**
 * Move the rectangle by whole pixels. The source is cleared so the image is not doubled.
 * Cells that leave the canvas are dropped. Alpha mode moves alpha only and keeps both RGB buffers.
 */
export function movePixels(data: Uint8ClampedArray, size: PixelSpan, rect: PixelRect, dx: number, dy: number, mode: "rgba" | "alpha"): PixelRect | null {
  const { width, height } = gridOf(size);
  if (dx === 0 && dy === 0) return rect;
  const src = new Uint8ClampedArray(rect.w * rect.h * 4);
  for (let y = 0; y < rect.h; y += 1) {
    for (let x = 0; x < rect.w; x += 1) {
      const pixel = readPixel(data, size, rect.x + x, rect.y + y);
      const at = (y * rect.w + x) * 4;
      src[at] = pixel.r;
      src[at + 1] = pixel.g;
      src[at + 2] = pixel.b;
      src[at + 3] = pixel.a;
    }
  }
  clearPixels(data, size, rect, mode);
  for (let y = 0; y < rect.h; y += 1) {
    for (let x = 0; x < rect.w; x += 1) {
      const nx = rect.x + dx + x;
      const ny = rect.y + dy + y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const at = (y * rect.w + x) * 4;
      if (mode === "alpha") {
        const dest = readPixel(data, size, nx, ny);
        if (dest.a <= 0 && (src[at + 3] ?? 0) <= 0) continue;
        if (dest.a <= 0) continue;
        writePixel(data, size, nx, ny, { r: dest.r, g: dest.g, b: dest.b, a: src[at + 3] ?? 0 });
        continue;
      }
      writePixel(data, size, nx, ny, { r: src[at] ?? 0, g: src[at + 1] ?? 0, b: src[at + 2] ?? 0, a: src[at + 3] ?? 0 });
    }
  }
  return pixelRect(rect.x + dx, rect.y + dy, rect.x + dx + rect.w - 1, rect.y + dy + rect.h - 1, size);
}

function maskBounds(mask: Uint8Array, size: PixelSpan): PixelRect | null {
  const { width, height } = gridOf(size);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x] !== 1) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/** Closed pixel mask. The outline is included and nothing is antialiased. Empty shapes return null. */
export function lassoMask(points: readonly { x: number; y: number }[], size: PixelSpan): PixelSelection | null {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1 || points.length < 3) return null;
  const mask = new Uint8Array(width * height);
  const mark = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    mask[y * width + x] = 1;
  };
  for (let index = 0; index < points.length; index += 1) {
    const from = points[index];
    const to = points[(index + 1) % points.length];
    if (!from || !to) continue;
    for (const point of bresenham(from.x, from.y, to.x, to.y)) mark(point.x, point.y);
  }
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }
  minX = Math.max(0, minX);
  minY = Math.max(0, minY);
  maxX = Math.min(width - 1, maxX);
  maxY = Math.min(height - 1, maxY);
  for (let y = minY; y <= maxY; y += 1) {
    const sampleY = y + 0.5;
    const hits: number[] = [];
    for (let index = 0; index < points.length; index += 1) {
      const from = points[index];
      const to = points[(index + 1) % points.length];
      if (!from || !to) continue;
      const y0 = from.y + 0.5;
      const y1 = to.y + 0.5;
      if (y0 === y1 || y0 > sampleY === y1 > sampleY) continue;
      const x0 = from.x + 0.5;
      const x1 = to.x + 0.5;
      hits.push(((x1 - x0) * (sampleY - y0)) / (y1 - y0) + x0);
    }
    hits.sort((left, right) => left - right);
    for (let pair = 0; pair + 1 < hits.length; pair += 2) {
      const start = Math.ceil(hits[pair] ?? 0);
      const end = Math.floor((hits[pair + 1] ?? 0) - 1e-6);
      for (let x = Math.max(minX, start); x <= Math.min(maxX, end); x += 1) mark(x, y);
    }
  }
  const bounds = maskBounds(mask, size);
  if (!bounds) return null;
  return { kind: "lasso", mask, bounds };
}

/**
 * 4-connected region of one exact RGBA color. Diagonal neighbors stay separate.
 * A fully clear cell is not selectable: clicking one returns nothing, and clear cells never join a region.
 * Opaque and translucent cells match only the same red, green, blue, and alpha.
 * The source buffer is not written.
 */
export function magicWandMask(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number): PixelSelection | null {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1 || x < 0 || y < 0 || x >= width || y >= height) return null;
  const origin = (y * width + x) * 4;
  const tr = data[origin] ?? 0;
  const tg = data[origin + 1] ?? 0;
  const tb = data[origin + 2] ?? 0;
  const ta = data[origin + 3] ?? 0;
  if (ta <= 0) return null;
  const mask = new Uint8Array(width * height);
  const matches = (px: number, py: number): boolean => {
    const at = (py * width + px) * 4;
    return (data[at + 3] ?? 0) === ta && (data[at] ?? 0) === tr && (data[at + 1] ?? 0) === tg && (data[at + 2] ?? 0) === tb;
  };
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  const stackX = [x];
  const stackY = [y];
  while (stackX.length > 0) {
    let px = stackX.pop() ?? 0;
    const py = stackY.pop() ?? 0;
    if (py < 0 || py >= height || px < 0 || px >= width) continue;
    if (mask[py * width + px] === 1 || !matches(px, py)) continue;
    while (px > 0 && mask[py * width + (px - 1)] === 0 && matches(px - 1, py)) px -= 1;
    let spanUp = false;
    let spanDown = false;
    for (; px < width && mask[py * width + px] === 0 && matches(px, py); px += 1) {
      mask[py * width + px] = 1;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
      if (py > 0) {
        const above = mask[(py - 1) * width + px] === 0 && matches(px, py - 1);
        if (!spanUp && above) {
          stackX.push(px);
          stackY.push(py - 1);
          spanUp = true;
        } else if (!above) spanUp = false;
      }
      if (py + 1 < height) {
        const below = mask[(py + 1) * width + px] === 0 && matches(px, py + 1);
        if (!spanDown && below) {
          stackX.push(px);
          stackY.push(py + 1);
          spanDown = true;
        } else if (!below) spanDown = false;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { kind: "lasso", mask, bounds: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

/**
 * Every pixel of the clicked color, including ones that do not touch.
 * Match rule is exact RGBA. Fully clear cells match any other clear cell, ignoring leftover RGB, and never match ink.
 * The source buffer is not written.
 */
export function colorSelectMask(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number): PixelSelection | null {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1 || x < 0 || y < 0 || x >= width || y >= height) return null;
  const origin = (y * width + x) * 4;
  const tr = data[origin] ?? 0;
  const tg = data[origin + 1] ?? 0;
  const tb = data[origin + 2] ?? 0;
  const ta = data[origin + 3] ?? 0;
  const mask = new Uint8Array(width * height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  const count = width * height;
  for (let index = 0; index < count; index += 1) {
    const at = index * 4;
    const alpha = data[at + 3] ?? 0;
    const hit = ta <= 0 ? alpha <= 0 : alpha === ta && (data[at] ?? 0) === tr && (data[at + 1] ?? 0) === tg && (data[at + 2] ?? 0) === tb;
    if (!hit) continue;
    mask[index] = 1;
    const px = index % width;
    const py = (index - px) / width;
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  if (maxX < minX || maxY < minY) return null;
  return { kind: "lasso", mask, bounds: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

/** Slide the mask only. Pixels stay put, and the shape stays on the canvas. */
export function slideLasso(selection: Extract<PixelSelection, { kind: "lasso" }>, dx: number, dy: number, size: PixelSpan): PixelSelection {
  const { width, height } = gridOf(size);
  const box = selection.bounds;
  const x = Math.max(0, Math.min(Math.max(0, width - box.w), box.x + dx));
  const y = Math.max(0, Math.min(Math.max(0, height - box.h), box.y + dy));
  const shiftX = x - box.x;
  const shiftY = y - box.y;
  if (shiftX === 0 && shiftY === 0) return selection;
  const mask = new Uint8Array(width * height);
  for (let py = box.y; py < box.y + box.h; py += 1) {
    for (let px = box.x; px < box.x + box.w; px += 1) {
      if (selection.mask[py * width + px] !== 1) continue;
      mask[(py + shiftY) * width + (px + shiftX)] = 1;
    }
  }
  return { kind: "lasso", mask, bounds: { x, y, w: box.w, h: box.h } };
}

function paintCell(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number, mode: "rgba" | "alpha"): void {
  const { width, height } = gridOf(size);
  const pixel = readPixel(data, size, x, y);
  if (mode === "alpha") {
    if (pixel.a > 0 && pixel.a !== 255) writePixel(data, size, x, y, { r: pixel.r, g: pixel.g, b: pixel.b, a: 255 });
    return;
  }
  writePixel(data, size, x, y, PIXEL_CLEAR);
}

function fillCell(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number, color: PixelColor, mode: "rgba" | "alpha"): void {
  const { width, height } = gridOf(size);
  if (mode === "alpha") {
    const pixel = readPixel(data, size, x, y);
    if (pixel.a <= 0) return;
    writePixel(data, size, x, y, { r: pixel.r, g: pixel.g, b: pixel.b, a: color.a });
    return;
  }
  if (color.a <= 0) {
    writePixel(data, size, x, y, PIXEL_CLEAR);
    return;
  }
  writeRgb(data, size, x, y, color);
}

/** `rgba` clears color and alpha. `alpha` restores painted cells and leaves RGB alone. Null covers the canvas. */
export function clearSelection(data: Uint8ClampedArray, size: PixelSpan, selection: PixelSelection | null, mode: "rgba" | "alpha"): void {
  const { width, height } = gridOf(size);
  if (!selection || selection.kind === "rect") {
    clearPixels(data, size, selection ? selection.rect : null, mode);
    return;
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (selection.mask[y * width + x] === 1) paintCell(data, size, x, y, mode);
    }
  }
}

export function fillSelection(data: Uint8ClampedArray, size: PixelSpan, selection: PixelSelection, color: PixelColor, mode: "rgba" | "alpha"): void {
  const { width, height } = gridOf(size);
  if (selection.kind === "rect") {
    fillRect(data, size, selection.rect, color, mode);
    return;
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (selection.mask[y * width + x] === 1) fillCell(data, size, x, y, color, mode);
    }
  }
}

/**
 * Move masked pixels by whole cells. Cells that leave the canvas are dropped.
 * Alpha mode moves alpha only. A rectangle keeps the existing rectangle move.
 */
export function moveSelectionPixels(
  data: Uint8ClampedArray,
  size: PixelSpan,
  selection: PixelSelection,
  dx: number,
  dy: number,
  mode: "rgba" | "alpha",
): PixelSelection | null {
  const { width, height } = gridOf(size);
  if (selection.kind === "rect") {
    const next = movePixels(data, size, selection.rect, dx, dy, mode);
    return next ? { kind: "rect", rect: next } : null;
  }
  if (dx === 0 && dy === 0) return selection;
  const lifted: { x: number; y: number; pixel: PixelColor }[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (selection.mask[y * width + x] !== 1) continue;
      lifted.push({ x, y, pixel: readPixel(data, size, x, y) });
    }
  }
  for (const cell of lifted) paintCell(data, size, cell.x, cell.y, mode);
  const mask = new Uint8Array(width * height);
  for (const cell of lifted) {
    const nx = cell.x + dx;
    const ny = cell.y + dy;
    if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
    mask[ny * width + nx] = 1;
    if (mode === "alpha") {
      const dest = readPixel(data, size, nx, ny);
      if (dest.a <= 0) continue;
      writePixel(data, size, nx, ny, { r: dest.r, g: dest.g, b: dest.b, a: cell.pixel.a });
      continue;
    }
    writePixel(data, size, nx, ny, cell.pixel);
  }
  const bounds = maskBounds(mask, size);
  if (!bounds) return null;
  return { kind: "lasso", mask, bounds };
}

/**
 * Mirror pixels horizontally around the selection's center.
 * A null selection flips the whole canvas. The canvas size stays put.
 * A selection moves each selected pixel to its mirror and clears the cells it left.
 * Cells outside the selection's box are not touched.
 */
export function flipSelectionHorizontal(data: Uint8ClampedArray, size: PixelSpan, selection: PixelSelection | null): boolean {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1 || data.length < width * height * 4) return false;
  const box = selection ? selectionBox(selection) : { x: 0, y: 0, w: width, h: height };
  if (box.w < 2 || box.h < 1) return false;
  const copy = new Uint8ClampedArray(data);
  if (!selection) {
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;
    let changed = false;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const mx = box.x + (box.w - 1 - (x - box.x));
        if (!inside(mx, y) || !inside(x, y)) continue;
        const src = readPixel(copy, size, mx, y);
        const dest = readPixel(copy, size, x, y);
        if (samePixel(src, dest)) continue;
        writePixel(data, size, x, y, src);
        changed = true;
      }
    }
    return changed;
  }
  const cells: { x: number; y: number; pixel: PixelColor }[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!selectionHas(selection, x, y, size)) continue;
      cells.push({ x, y, pixel: readPixel(copy, size, x, y) });
    }
  }
  if (cells.length === 0) return false;
  for (const cell of cells) writePixel(data, size, cell.x, cell.y, PIXEL_CLEAR);
  for (const cell of cells) {
    const mx = box.x + (box.w - 1 - (cell.x - box.x));
    const my = cell.y;
    if (mx < 0 || my < 0 || mx >= width || my >= height) continue;
    writePixel(data, size, mx, my, cell.pixel);
  }
  let changed = false;
  for (let index = 0; index < data.length; index += 1) {
    if (data[index] !== copy[index]) {
      changed = true;
      break;
    }
  }
  return changed;
}

/** Mirror a selection across its own box. A rectangle stays put. The canvas size stays put. */
export function mirrorSelectionHorizontal(selection: PixelSelection, size: PixelSpan): PixelSelection {
  const box = selectionBox(selection);
  if (selection.kind === "rect" || box.w < 2) return clonePixelSelection(selection) ?? selection;
  const { width, height } = gridOf(size);
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!selectionHas(selection, x, y, size)) continue;
      const mx = box.x + (box.w - 1 - (x - box.x));
      const my = y;
      if (mx < 0 || my < 0 || mx >= width || my >= height) continue;
      mask[my * width + mx] = 1;
    }
  }
  return selectionFromMask(mask, size) ?? (clonePixelSelection(selection) ?? selection);
}

/** Saved tab names are capped at 24. Duplicate names stay inside that cap. */
export const PIXEL_TAB_NAME_MAX = 24;

/** `キャラクター` → `キャラクター（1）`. A copy of `キャラクター（1）` stays on the same stem. */
export function duplicatePixelTabName(source: string, names: readonly string[]): string {
  const trimmed = source.trim() || "キャンバス";
  const stem = trimmed.replace(/（\d+）$/, "") || trimmed;
  const taken = new Set(names);
  for (let n = 1; n < 10000; n += 1) {
    const suffix = `（${n}）`;
    const room = PIXEL_TAB_NAME_MAX - suffix.length;
    if (room < 1) break;
    const candidate = `${stem.slice(0, room)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${stem.slice(0, 12)}（${names.length + 1}）`.slice(0, PIXEL_TAB_NAME_MAX);
}

/** A grid line between cells. Coordinates are in cell units, on the cell edges. */
export type GridEdge = { x0: number; y0: number; x1: number; y1: number };

function outlineSelected(selection: PixelSelection, x: number, y: number, size: PixelSpan): boolean {
  const { width, height } = gridOf(size);
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  if (selection.kind === "rect") {
    const rect = selection.rect;
    return x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;
  }
  return selection.mask[y * width + x] === 1;
}

/**
 * Outer contour of a selection, snapped to the pixel grid.
 * Shared edges between two selected cells are omitted, and the image is not touched.
 */
export function selectionGridEdges(selection: PixelSelection | null, size: PixelSpan): GridEdge[] {
  const { width, height } = gridOf(size);
  if (!selection || width < 1 || height < 1) return [];
  const edges: GridEdge[] = [];
  const on = (x: number, y: number) => outlineSelected(selection, x, y, size);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) edges.push({ x0: x, y0: y, x1: x + 1, y1: y });
      if (!on(x, y + 1)) edges.push({ x0: x, y0: y + 1, x1: x + 1, y1: y + 1 });
      if (!on(x - 1, y)) edges.push({ x0: x, y0: y, x1: x, y1: y + 1 });
      if (!on(x + 1, y)) edges.push({ x0: x + 1, y0: y, x1: x + 1, y1: y + 1 });
    }
  }
  return edges;
}

export type PixelClip = {
  w: number;
  h: number;
  /** Tight RGBA of the selection bounds. Transparent cells inside the mask stay transparent. */
  rgba: Uint8ClampedArray;
  /** 1 where the selection includes that cell. Independent of the source image. */
  mask: Uint8Array;
  /** Canvas cell of the selection box's top-left. Kept so a paste can start where the art was cut. */
  x?: number;
  y?: number;
};

/** Copies the selected cells into a new buffer. The source image is not changed. */
export function copyPixelSelection(data: Uint8ClampedArray, size: PixelSpan, selection: PixelSelection): PixelClip | null {
  const { width, height } = gridOf(size);
  const box = selectionBox(selection);
  if (box.w < 1 || box.h < 1) return null;
  const rgba = new Uint8ClampedArray(box.w * box.h * 4);
  const mask = new Uint8Array(box.w * box.h);
  let any = false;
  for (let y = 0; y < box.h; y += 1) {
    for (let x = 0; x < box.w; x += 1) {
      const sx = box.x + x;
      const sy = box.y + y;
      if (!selectionHas(selection, sx, sy, size)) continue;
      any = true;
      const index = y * box.w + x;
      mask[index] = 1;
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
      const from = (sy * width + sx) * 4;
      rgba[index * 4] = data[from] ?? 0;
      rgba[index * 4 + 1] = data[from + 1] ?? 0;
      rgba[index * 4 + 2] = data[from + 2] ?? 0;
      rgba[index * 4 + 3] = data[from + 3] ?? 0;
    }
  }
  if (!any) return null;
  return { w: box.w, h: box.h, rgba, mask, x: box.x, y: box.y };
}

/** Mirrors a clip inside its own box. The source clip is not changed. */
export function flipPixelClip(clip: PixelClip, axis: "x" | "y"): PixelClip {
  const w = Math.max(0, clip.w);
  const h = Math.max(0, clip.h);
  const rgba = new Uint8ClampedArray(w * h * 4);
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const nx = axis === "x" ? w - 1 - x : x;
      const ny = axis === "y" ? h - 1 - y : y;
      const from = (y * w + x) * 4;
      const to = (ny * w + nx) * 4;
      rgba[to] = clip.rgba[from] ?? 0;
      rgba[to + 1] = clip.rgba[from + 1] ?? 0;
      rgba[to + 2] = clip.rgba[from + 2] ?? 0;
      rgba[to + 3] = clip.rgba[from + 3] ?? 0;
      mask[ny * w + nx] = clip.mask[y * w + x] ?? 0;
    }
  }
  return { ...clip, w, h, rgba, mask };
}

export function clipHas(clip: PixelClip, ox: number, oy: number, x: number, y: number): boolean {
  const lx = x - ox;
  const ly = y - oy;
  if (lx < 0 || ly < 0 || lx >= clip.w || ly >= clip.h) return false;
  return clip.mask[ly * clip.w + lx] === 1;
}

/** Writes masked cells with source-over. Alpha 0 changes nothing. Cells outside the canvas or `selection` are skipped. */
export function stampPixelClip(
  data: Uint8ClampedArray,
  size: PixelSpan,
  clip: PixelClip,
  ox: number,
  oy: number,
  selection: PixelSelection | null = null,
): void {
  const { width, height } = gridOf(size);
  for (let y = 0; y < clip.h; y += 1) {
    const dy = oy + y;
    if (dy < 0 || dy >= height) continue;
    for (let x = 0; x < clip.w; x += 1) {
      const index = y * clip.w + x;
      if (clip.mask[index] !== 1) continue;
      const dx = ox + x;
      if (dx < 0 || dx >= width) continue;
      if (selection && !selectionHas(selection, dx, dy, size)) continue;
      const from = index * 4;
      const sa = clip.rgba[from + 3] ?? 0;
      if (sa <= 0) continue;
      const to = (dy * width + dx) * 4;
      if (sa >= 255) {
        data[to] = clip.rgba[from] ?? 0;
        data[to + 1] = clip.rgba[from + 1] ?? 0;
        data[to + 2] = clip.rgba[from + 2] ?? 0;
        data[to + 3] = 255;
        continue;
      }
      const da = data[to + 3] ?? 0;
      if (da <= 0) {
        data[to] = clip.rgba[from] ?? 0;
        data[to + 1] = clip.rgba[from + 1] ?? 0;
        data[to + 2] = clip.rgba[from + 2] ?? 0;
        data[to + 3] = sa;
        continue;
      }
      const s = sa / 255;
      const d = da / 255;
      const outA = s + d * (1 - s);
      const keep = d * (1 - s);
      data[to] = Math.round(((clip.rgba[from] ?? 0) * s + (data[to] ?? 0) * keep) / outA);
      data[to + 1] = Math.round(((clip.rgba[from + 1] ?? 0) * s + (data[to + 1] ?? 0) * keep) / outA);
      data[to + 2] = Math.round(((clip.rgba[from + 2] ?? 0) * s + (data[to + 2] ?? 0) * keep) / outA);
      data[to + 3] = Math.round(outA * 255);
    }
  }
}

function paintPlaneCell(plane: ImagePlane, x: number, y: number, color: PixelColor): ImagePlane {
  let next = plane;
  if (x < next.x || y < next.y || x >= next.x + next.width || y >= next.y + next.height) next = coverImagePlane(next, x, y, x, y);
  const lx = x - next.x;
  const ly = y - next.y;
  if (lx < 0 || ly < 0 || lx >= next.width || ly >= next.height) return next;
  const at = (ly * next.width + lx) * 4;
  if (color.a <= 0) {
    next.pixels[at] = 0;
    next.pixels[at + 1] = 0;
    next.pixels[at + 2] = 0;
    next.pixels[at + 3] = 0;
    return next;
  }
  if (color.a >= 255) {
    next.pixels[at] = color.r;
    next.pixels[at + 1] = color.g;
    next.pixels[at + 2] = color.b;
    next.pixels[at + 3] = 255;
    return next;
  }
  const da = next.pixels[at + 3] ?? 0;
  if (da <= 0) {
    next.pixels[at] = color.r;
    next.pixels[at + 1] = color.g;
    next.pixels[at + 2] = color.b;
    next.pixels[at + 3] = color.a;
    return next;
  }
  const s = color.a / 255;
  const d = da / 255;
  const outA = s + d * (1 - s);
  const keep = d * (1 - s);
  next.pixels[at] = Math.round((color.r * s + (next.pixels[at] ?? 0) * keep) / outA);
  next.pixels[at + 1] = Math.round((color.g * s + (next.pixels[at + 1] ?? 0) * keep) / outA);
  next.pixels[at + 2] = Math.round((color.b * s + (next.pixels[at + 2] ?? 0) * keep) / outA);
  next.pixels[at + 3] = Math.round(outA * 255);
  return next;
}

/**
 * Lift a selection off `base` and stamp its clip at ox,oy.
 * Fully clear clip cells do not erase the destination. Cells that leave the canvas stay in `rest`.
 */
export function commitFloatMove(
  base: Uint8ClampedArray,
  rest: ImagePlane | null,
  width: number,
  height: number,
  selection: PixelSelection,
  clip: PixelClip,
  ox: number,
  oy: number,
): { pixels: Uint8ClampedArray; rest: ImagePlane | null } {
  let plane = pixelLayerPlane(base, width, height, rest);
  const size = { width, height };
  const { width: gridW, height: gridH } = gridOf(size);
  for (let y = 0; y < gridH; y += 1) {
    for (let x = 0; x < gridW; x += 1) {
      if (!selectionHas(selection, x, y, size)) continue;
      plane = paintPlaneCell(plane, x, y, PIXEL_CLEAR);
    }
  }
  for (let y = 0; y < clip.h; y += 1) {
    for (let x = 0; x < clip.w; x += 1) {
      if (clip.mask[y * clip.w + x] !== 1) continue;
      const from = (y * clip.w + x) * 4;
      const color = {
        r: clip.rgba[from] ?? 0,
        g: clip.rgba[from + 1] ?? 0,
        b: clip.rgba[from + 2] ?? 0,
        a: clip.rgba[from + 3] ?? 0,
      };
      if (color.a <= 0) continue;
      plane = paintPlaneCell(plane, ox + x, oy + y, color);
    }
  }
  return shiftContentPlane(plane, 0, 0, width, height);
}

/** The pasted cells that landed on the canvas. A solid mask stays a rectangle. */
export function pastedSelection(clip: PixelClip, ox: number, oy: number, size: PixelSpan): PixelSelection | null {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1) return null;
  let solid = true;
  for (let index = 0; index < clip.mask.length; index += 1) {
    if (clip.mask[index] !== 1) {
      solid = false;
      break;
    }
  }
  if (solid) {
    const x0 = Math.max(0, ox);
    const y0 = Math.max(0, oy);
    const x1 = Math.min(width, ox + clip.w);
    const y1 = Math.min(height, oy + clip.h);
    if (x1 <= x0 || y1 <= y0) return null;
    return { kind: "rect", rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
  }
  const mask = new Uint8Array(width * height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < clip.h; y += 1) {
    const dy = oy + y;
    if (dy < 0 || dy >= height) continue;
    for (let x = 0; x < clip.w; x += 1) {
      if (clip.mask[y * clip.w + x] !== 1) continue;
      const dx = ox + x;
      if (dx < 0 || dx >= width) continue;
      mask[dy * width + dx] = 1;
      if (dx < minX) minX = dx;
      if (dy < minY) minY = dy;
      if (dx > maxX) maxX = dx;
      if (dy > maxY) maxY = dy;
    }
  }
  if (maxX < 0) return null;
  return { kind: "lasso", mask, bounds: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

export type PixelWarp = {
  cx: number;
  cy: number;
  scaleX: number;
  scaleY: number;
  /** Clockwise degrees. Positive and negative are both kept. */
  degrees: number;
  filter: "nearest" | "bilinear" | "dot";
};

const WARP_MAX_EDGE = 4096;

export function clampWarpScale(length: number, scale: number): number {
  const size = Math.max(1, length);
  const min = 1 / size;
  const max = WARP_MAX_EDGE / size;
  if (!Number.isFinite(scale) || scale <= 0) return 1;
  return Math.max(min, Math.min(max, scale));
}

export function warpEdge(length: number, scale: number): number {
  return Math.max(1, Math.min(WARP_MAX_EDGE, Math.round(Math.max(1, length) * clampWarpScale(length, scale))));
}

/** Exact axes for right angles. Other angles use radians. */
export function warpSinCos(degrees: number): { sin: number; cos: number } {
  const turns = ((degrees % 360) + 360) % 360;
  if (turns === 0) return { sin: 0, cos: 1 };
  if (turns === 90) return { sin: 1, cos: 0 };
  if (turns === 180) return { sin: 0, cos: -1 };
  if (turns === 270) return { sin: -1, cos: 0 };
  const rad = (degrees * Math.PI) / 180;
  return { sin: Math.sin(rad), cos: Math.cos(rad) };
}

export function warpSetWidth(clip: PixelClip, scaleY: number, width: number, lock: boolean): { scaleX: number; scaleY: number } {
  const scaleX = clampWarpScale(clip.w, width / Math.max(1, clip.w));
  return { scaleX, scaleY: lock ? clampWarpScale(clip.h, scaleX) : clampWarpScale(clip.h, scaleY) };
}

export function warpSetHeight(clip: PixelClip, scaleX: number, height: number, lock: boolean): { scaleX: number; scaleY: number } {
  const scaleY = clampWarpScale(clip.h, height / Math.max(1, clip.h));
  return { scaleY, scaleX: lock ? clampWarpScale(clip.w, scaleY) : clampWarpScale(clip.w, scaleX) };
}

export function warpCorners(clip: PixelClip, warp: PixelWarp): { x: number; y: number }[] {
  const { sin, cos } = warpSinCos(warp.degrees);
  return [0, 1, 2, 3].map((index) => {
    const lx = (index === 1 || index === 2 ? clip.w : 0) - clip.w / 2;
    const ly = (index >= 2 ? clip.h : 0) - clip.h / 2;
    const px = lx * warp.scaleX;
    const py = ly * warp.scaleY;
    return { x: warp.cx + px * cos - py * sin, y: warp.cy + px * sin + py * cos };
  });
}

/** Circles sitting just outside each corner, along the diagonal, so they miss the square handles. */
export function warpRotateHandles(clip: PixelClip, warp: PixelWarp, pad: number): { x: number; y: number }[] {
  const gap = Number.isFinite(pad) ? Math.max(0, pad) : 0;
  return warpCorners(clip, warp).map((corner) => {
    const vx = corner.x - warp.cx;
    const vy = corner.y - warp.cy;
    const len = Math.hypot(vx, vy) || 1;
    return { x: corner.x + (vx / len) * gap, y: corner.y + (vy / len) * gap };
  });
}

export type WarpHandleKind = "nw" | "ne" | "se" | "sw" | "n" | "e" | "s" | "w" | "move" | "rotate";

/**
 * Nearest scale or rotate handle within `hit` canvas pixels, else the quad interior.
 * Points outside 0..width are valid: a handle past the canvas edge still wins.
 */
export function warpHandleAtPoint(
  point: { x: number; y: number },
  hit: number,
  rotatePad: number,
  clip: PixelClip,
  warp: PixelWarp,
): WarpHandleKind | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || !(hit > 0)) return null;
  const corners = warpCorners(clip, warp);
  const c0 = corners[0];
  const c1 = corners[1];
  const c2 = corners[2];
  const c3 = corners[3];
  if (!c0 || !c1 || !c2 || !c3) return null;
  const handles: { kind: WarpHandleKind; x: number; y: number }[] = [
    { kind: "nw", x: c0.x, y: c0.y },
    { kind: "ne", x: c1.x, y: c1.y },
    { kind: "se", x: c2.x, y: c2.y },
    { kind: "sw", x: c3.x, y: c3.y },
    { kind: "n", x: (c0.x + c1.x) / 2, y: (c0.y + c1.y) / 2 },
    { kind: "e", x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 },
    { kind: "s", x: (c2.x + c3.x) / 2, y: (c2.y + c3.y) / 2 },
    { kind: "w", x: (c3.x + c0.x) / 2, y: (c3.y + c0.y) / 2 },
    ...warpRotateHandles(clip, warp, rotatePad).map((handle) => ({ kind: "rotate" as const, x: handle.x, y: handle.y })),
  ];
  let kind: WarpHandleKind | null = null;
  let best = hit;
  for (const handle of handles) {
    const distance = Math.hypot(point.x - handle.x, point.y - handle.y);
    if (distance <= best) {
      best = distance;
      kind = handle.kind;
    }
  }
  if (kind == null) {
    const local = warpLocal(clip, warp, point.x, point.y);
    if (local.x >= 0 && local.y >= 0 && local.x <= clip.w && local.y <= clip.h) kind = "move";
  }
  return kind;
}

/** Grow or shrink both axes together. The scale ratio from the drag start stays put. */
export function warpLockedScales(
  clipW: number,
  clipH: number,
  scaleX: number,
  scaleY: number,
  unX: number,
  unY: number,
): { scaleX: number; scaleY: number } {
  const base = Math.hypot((Math.max(1, clipW) / 2) * scaleX, (Math.max(1, clipH) / 2) * scaleY);
  const factor = base > 0 ? Math.hypot(unX, unY) / base : 1;
  return { scaleX: scaleX * factor, scaleY: scaleY * factor };
}

/** Map a canvas point into the source clip. 0,0 is the clip's top-left edge. */
export function warpLocal(clip: PixelClip, warp: PixelWarp, x: number, y: number): { x: number; y: number } {
  const { sin, cos } = warpSinCos(warp.degrees);
  const dx = x - warp.cx;
  const dy = y - warp.cy;
  const px = (dx * cos + dy * sin) / warp.scaleX;
  const py = (-dx * sin + dy * cos) / warp.scaleY;
  return { x: px + clip.w / 2, y: py + clip.h / 2 };
}

function warpSample(
  clip: PixelClip,
  u: number,
  v: number,
  filter: PixelWarp["filter"],
): { r: number; g: number; b: number; a: number } | null {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < clip.w && y < clip.h && clip.mask[y * clip.w + x] === 1;
  const read = (x: number, y: number) => {
    const from = (y * clip.w + x) * 4;
    return { r: clip.rgba[from] ?? 0, g: clip.rgba[from + 1] ?? 0, b: clip.rgba[from + 2] ?? 0, a: clip.rgba[from + 3] ?? 0 };
  };
  if (filter !== "bilinear") {
    const x = Math.floor(u + 0.5);
    const y = Math.floor(v + 0.5);
    return inside(x, y) ? read(x, y) : null;
  }
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const tx = u - x0;
  const ty = v - y0;
  let weight = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  const mix = (x: number, y: number, amount: number) => {
    if (amount <= 0 || !inside(x, y)) return;
    const pixel = read(x, y);
    const cover = amount * (pixel.a / 255);
    r += pixel.r * cover;
    g += pixel.g * cover;
    b += pixel.b * cover;
    a += pixel.a * amount;
    weight += amount;
  };
  mix(x0, y0, (1 - tx) * (1 - ty));
  mix(x0 + 1, y0, tx * (1 - ty));
  mix(x0, y0 + 1, (1 - tx) * ty);
  mix(x0 + 1, y0 + 1, tx * ty);
  if (weight <= 0 || a <= 0) {
    if (weight <= 0) return null;
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return {
    r: Math.max(0, Math.min(255, Math.round(r / (a / 255)))),
    g: Math.max(0, Math.min(255, Math.round(g / (a / 255)))),
    b: Math.max(0, Math.min(255, Math.round(b / (a / 255)))),
    a: Math.max(0, Math.min(255, Math.round(a / weight))),
  };
}

function selectionFromMask(mask: Uint8Array, size: PixelSpan): PixelSelection | null {
  const { width, height } = gridOf(size);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x] !== 1) continue;
      count += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (count === 0) return null;
  const rect = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  if (count === rect.w * rect.h) return { kind: "rect", rect };
  return { kind: "lasso", mask, bounds: rect };
}

/** Working image stays at most this long on a side, so a full canvas does not allocate an 8× buffer. */
const DOT_MAX_EDGE = 1024;

/**
 * Integer upscale used before a dot-art transform.
 * 8× is the RotSprite baseline. Larger clips step down to 4, 2, or 1 so the buffer stays within DOT_MAX_EDGE.
 */
export function dotWarpScale(width: number, height: number): number {
  const w = Math.max(1, Math.round(width) || 1);
  const h = Math.max(1, Math.round(height) || 1);
  let scale = 8;
  while (scale > 1 && (w * scale > DOT_MAX_EDGE || h * scale > DOT_MAX_EDGE)) scale >>= 1;
  return scale;
}

/** Right angles and whole-number scales already land on pixels. Those stay on the nearest path. */
function gridAlignedWarp(warp: PixelWarp): boolean {
  if (!(warp.scaleX > 0) || !(warp.scaleY > 0) || !Number.isFinite(warp.degrees)) return false;
  const turns = ((warp.degrees % 360) + 360) % 360;
  const right =
    turns <= 1e-4 ||
    Math.abs(turns - 90) <= 1e-4 ||
    Math.abs(turns - 180) <= 1e-4 ||
    Math.abs(turns - 270) <= 1e-4 ||
    Math.abs(turns - 360) <= 1e-4;
  if (!right) return false;
  const whole = (value: number) => Number.isFinite(value) && Math.abs(value - Math.round(value)) <= 1e-4;
  return whole(warp.scaleX) && whole(warp.scaleY);
}

type DotField = { scale: number; width: number; height: number; rgba: Uint8ClampedArray };

const dotFieldCache = new WeakMap<Uint8ClampedArray, { scale: number; mask: Uint8Array; field: DotField }>();

/** Aseprite / EPX Scale2x. Each output pixel is one existing color, never a blend. Edges repeat the center. */
function scale2xRgba(src: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const dw = width * 2;
  const dst = new Uint8ClampedArray(dw * height * 2 * 4);
  const same = (a: number, b: number) =>
    src[a] === src[b] && src[a + 1] === src[b + 1] && src[a + 2] === src[b + 2] && src[a + 3] === src[b + 3];
  const paint = (from: number, at: number) => {
    dst[at] = src[from] ?? 0;
    dst[at + 1] = src[from + 1] ?? 0;
    dst[at + 2] = src[from + 2] ?? 0;
    dst[at + 3] = src[from + 3] ?? 0;
  };
  for (let y = 0; y < height; y += 1) {
    const rowBytes = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      const p = rowBytes + x * 4;
      const up = y > 0 ? p - width * 4 : p;
      const right = x + 1 < width ? p + 4 : p;
      const left = x > 0 ? p - 4 : p;
      const down = y + 1 < height ? p + width * 4 : p;
      const dest = (y * 2 * dw + x * 2) * 4;
      const below = dest + dw * 4;
      paint(same(left, up) && !same(left, down) && !same(up, right) ? up : p, dest);
      paint(same(up, right) && !same(up, left) && !same(right, down) ? right : p, dest + 4);
      paint(same(down, left) && !same(down, right) && !same(left, up) ? left : p, below);
      paint(same(right, down) && !same(right, up) && !same(down, left) ? down : p, below + 4);
    }
  }
  return dst;
}

function buildDotField(clip: PixelClip, scale: number): DotField {
  const cached = dotFieldCache.get(clip.rgba);
  if (cached && cached.scale === scale && cached.mask === clip.mask) return cached.field;
  const count = Math.max(0, clip.w) * Math.max(0, clip.h);
  let image: Uint8ClampedArray = new Uint8ClampedArray(count * 4);
  const maskLen = Math.min(clip.mask.length, count);
  for (let index = 0; index < maskLen; index += 1) {
    if (clip.mask[index] !== 1) continue;
    const from = index * 4;
    if (from + 3 >= clip.rgba.length) break;
    image[from] = clip.rgba[from] ?? 0;
    image[from + 1] = clip.rgba[from + 1] ?? 0;
    image[from + 2] = clip.rgba[from + 2] ?? 0;
    image[from + 3] = clip.rgba[from + 3] ?? 0;
  }
  let width = Math.max(0, clip.w);
  let height = Math.max(0, clip.h);
  let factor = 1;
  if (scale >= 2 && width > 0 && height > 0) {
    image = scale2xRgba(image, width, height);
    width *= 2;
    height *= 2;
    factor = 2;
  }
  if (factor < scale && width > 0 && height > 0) {
    const grow = scale / factor;
    const dw = width * grow;
    const dh = height * grow;
    const dst = new Uint8ClampedArray(dw * dh * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const from = (y * width + x) * 4;
        for (let j = 0; j < grow; j += 1) {
          const row = ((y * grow + j) * dw + x * grow) * 4;
          for (let i = 0; i < grow; i += 1) {
            const at = row + i * 4;
            dst[at] = image[from] ?? 0;
            dst[at + 1] = image[from + 1] ?? 0;
            dst[at + 2] = image[from + 2] ?? 0;
            dst[at + 3] = image[from + 3] ?? 0;
          }
        }
      }
    }
    image = dst;
    width *= grow;
    height *= grow;
    factor = scale;
  }
  const field: DotField = { scale: factor, width, height, rgba: image };
  if (clip.rgba.length > 0) dotFieldCache.set(clip.rgba, { scale: factor, mask: clip.mask, field });
  return field;
}

export type WarpSample = {
  /** Preview may read fewer samples. Both read the same upscaled field, and neither reads a previous result. */
  quality?: "preview" | "final";
  /** When set, an opaque color outside this list snaps to the nearest slot. Null slots are ignored. */
  palette?: readonly ReducedSlot[] | null;
};

function dotColorKey(r: number, g: number, b: number, a: number): number {
  if (a <= 0) return 0;
  return (r & 255) + ((g & 255) << 8) + ((b & 255) << 16) + (a & 255) * 16777216;
}

/**
 * RotSprite-style transform.
 * Scale2x three times (or fewer when the clip is large), sample that field through the same
 * inverse map as the other filters, then keep one existing RGBA.
 * A nearest-neighbor hit is never erased, so a thin mark cannot gain a hole.
 * A cell nearest leaves empty is filled only when the smoothed sample covers it,
 * which closes notches without mixing a new color.
 * Fully clear samples never become a new color. The source buffer is not changed.
 */
function warpDotPixels(
  base: Uint8ClampedArray,
  size: PixelSpan,
  clip: PixelClip,
  ox: number,
  oy: number,
  warp: PixelWarp,
  limit: PixelSelection | null,
  sample: WarpSample | null,
): { data: Uint8ClampedArray; selection: PixelSelection | null } {
  const { width, height } = gridOf(size);
  const data = new Uint8ClampedArray(base);
  const written = new Uint8Array(width * height);
  for (let y = 0; y < clip.h; y += 1) {
    const dy = oy + y;
    if (dy < 0 || dy >= height) continue;
    for (let x = 0; x < clip.w; x += 1) {
      if (clip.mask[y * clip.w + x] !== 1) continue;
      const dx = ox + x;
      if (dx < 0 || dx >= width) continue;
      const at = (dy * width + dx) * 4;
      data[at] = 0;
      data[at + 1] = 0;
      data[at + 2] = 0;
      data[at + 3] = 0;
    }
  }
  const corners = warpCorners(clip, warp);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (const corner of corners) {
    minX = Math.min(minX, Math.floor(corner.x));
    minY = Math.min(minY, Math.floor(corner.y));
    maxX = Math.max(maxX, Math.ceil(corner.x));
    maxY = Math.max(maxY, Math.ceil(corner.y));
  }
  const x0 = Math.max(0, minX);
  const y0 = Math.max(0, minY);
  const x1 = Math.min(width - 1, maxX);
  const y1 = Math.min(height - 1, maxY);
  const scale = dotWarpScale(clip.w, clip.h);
  const field = buildDotField(clip, scale);
  const quality = sample?.quality === "preview" ? "preview" : "final";
  const grid = scale <= 1 ? 1 : quality === "preview" ? Math.min(4, scale) : scale;
  const slots = sample?.palette ?? null;
  let allowed: Set<number> | null = null;
  if (slots) {
    for (const slot of slots) {
      if (!slot) continue;
      if (!allowed) allowed = new Set();
      allowed.add(rgbKey(slot.r, slot.g, slot.b));
    }
  }
  const { sin, cos } = warpSinCos(warp.degrees);
  const readKey = (fx: number, fy: number) => {
    if (!(warp.scaleX > 0) || !(warp.scaleY > 0) || field.width < 1 || field.height < 1) return 0;
    const dx = fx - warp.cx;
    const dy = fy - warp.cy;
    const px = (dx * cos + dy * sin) / warp.scaleX;
    const py = (-dx * sin + dy * cos) / warp.scaleY;
    const u = px + clip.w / 2 - 0.5;
    const v = py + clip.h / 2 - 0.5;
    const hx = Math.floor((u + 0.5) * field.scale);
    const hy = Math.floor((v + 0.5) * field.scale);
    if (hx < 0 || hy < 0 || hx >= field.width || hy >= field.height) return 0;
    const at = (hy * field.width + hx) * 4;
    return dotColorKey(field.rgba[at] ?? 0, field.rgba[at + 1] ?? 0, field.rgba[at + 2] ?? 0, field.rgba[at + 3] ?? 0);
  };
  const mid = (grid - 1) / 2;
  const keys: number[] = [];
  const weights: number[] = [];
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (limit && !selectionHas(limit, x, y, size)) continue;
      keys.length = 0;
      weights.length = 0;
      let totalW = 0;
      for (let j = 0; j < grid; j += 1) {
        for (let i = 0; i < grid; i += 1) {
          const key = readKey(x + (i + 0.5) / grid, y + (j + 0.5) / grid);
          const weight = grid - Math.abs(i - mid) - Math.abs(j - mid);
          totalW += weight;
          let found = -1;
          for (let index = 0; index < keys.length; index += 1) {
            if (keys[index] === key) {
              found = index;
              break;
            }
          }
          if (found >= 0) weights[found] = (weights[found] ?? 0) + weight;
          else {
            keys.push(key);
            weights.push(weight);
          }
        }
      }
      const centerKey = readKey(x + 0.5, y + 0.5);
      let best = 0;
      let bestW = -1;
      for (let index = 0; index < keys.length; index += 1) {
        const key = keys[index] ?? 0;
        const weight = weights[index] ?? 0;
        if (weight < bestW) continue;
        if (weight === bestW) {
          if (key === centerKey) best = key;
          else if (best !== centerKey && key !== 0 && (best === 0 || key < best)) best = key;
          continue;
        }
        best = key;
        bestW = weight;
      }
      const dotKey = best !== 0 && bestW * 2 >= totalW ? best : centerKey;
      const dx = x + 0.5 - warp.cx;
      const dy = y + 0.5 - warp.cy;
      const px = (dx * cos + dy * sin) / warp.scaleX;
      const py = (-dx * sin + dy * cos) / warp.scaleY;
      const nearestHit = warpSample(clip, px + clip.w / 2 - 0.5, py + clip.h / 2 - 0.5, "nearest");
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      if (nearestHit && nearestHit.a > 0) {
        r = nearestHit.r;
        g = nearestHit.g;
        b = nearestHit.b;
        a = nearestHit.a;
      } else if (dotKey !== 0) {
        r = dotKey & 255;
        g = (dotKey >> 8) & 255;
        b = (dotKey >> 16) & 255;
        a = Math.floor(dotKey / 16777216) & 255;
      }
      if (a <= 0) continue;
      if (allowed && !allowed.has(rgbKey(r, g, b))) {
        const nearest = nearestReducedRgb({ r, g, b }, slots ?? []);
        if (nearest) {
          r = nearest.r;
          g = nearest.g;
          b = nearest.b;
        }
      }
      const at = (y * width + x) * 4;
      data[at] = r;
      data[at + 1] = g;
      data[at + 2] = b;
      data[at + 3] = a;
      written[y * width + x] = 1;
    }
  }
  return { data, selection: selectionFromMask(written, size) };
}

/**
 * Move, scale, and rotate a clip onto a copy of the canvas.
 * The source buffer is not changed. Samples that miss the mask, or land outside the canvas, are skipped.
 * `limit`, when set, also drops samples outside that selection. A selection warp passes null:
 * the clip is already a floating copy, so the old selection is not a destination fence.
 * `dot` keeps right-angle integer scales on the nearest path, so those stay exact.
 * Other angles and scales upsample with Scale2x, transform, then pick an existing color.
 */
export function warpPixels(
  base: Uint8ClampedArray,
  size: PixelSpan,
  clip: PixelClip,
  ox: number,
  oy: number,
  warp: PixelWarp,
  limit: PixelSelection | null = null,
  sample: WarpSample | null = null,
): { data: Uint8ClampedArray; selection: PixelSelection | null } {
  if (warp.filter === "dot" && !gridAlignedWarp(warp)) return warpDotPixels(base, size, clip, ox, oy, warp, limit, sample);
  const filter: PixelWarp["filter"] = warp.filter === "bilinear" ? "bilinear" : "nearest";
  const { width, height } = gridOf(size);
  const data = new Uint8ClampedArray(base);
  const written = new Uint8Array(width * height);
  for (let y = 0; y < clip.h; y += 1) {
    const dy = oy + y;
    if (dy < 0 || dy >= height) continue;
    for (let x = 0; x < clip.w; x += 1) {
      if (clip.mask[y * clip.w + x] !== 1) continue;
      const dx = ox + x;
      if (dx < 0 || dx >= width) continue;
      const at = (dy * width + dx) * 4;
      data[at] = 0;
      data[at + 1] = 0;
      data[at + 2] = 0;
      data[at + 3] = 0;
    }
  }
  const corners = warpCorners(clip, warp);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (const corner of corners) {
    minX = Math.min(minX, Math.floor(corner.x));
    minY = Math.min(minY, Math.floor(corner.y));
    maxX = Math.max(maxX, Math.ceil(corner.x));
    maxY = Math.max(maxY, Math.ceil(corner.y));
  }
  const x0 = Math.max(0, minX);
  const y0 = Math.max(0, minY);
  const x1 = Math.min(width - 1, maxX);
  const y1 = Math.min(height - 1, maxY);
  const { sin, cos } = warpSinCos(warp.degrees);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = x + 0.5 - warp.cx;
      const dy = y + 0.5 - warp.cy;
      const px = (dx * cos + dy * sin) / warp.scaleX;
      const py = (-dx * sin + dy * cos) / warp.scaleY;
      const u = px + clip.w / 2 - 0.5;
      const v = py + clip.h / 2 - 0.5;
      const sample = warpSample(clip, u, v, filter);
      if (!sample) continue;
      if (limit && !selectionHas(limit, x, y, size)) continue;
      if (limit && !selectionHas(limit, x, y, size)) continue;
      const at = (y * width + x) * 4;
      data[at] = sample.r;
      data[at + 1] = sample.g;
      data[at + 2] = sample.b;
      data[at + 3] = sample.a;
      written[y * width + x] = 1;
    }
  }
  return { data, selection: selectionFromMask(written, size) };
}

/** Cube index for an exact RGB match. Off-cube colors return null. */
export function paletteIndex(color: { r: number; g: number; b: number }): number | null {
  const key = rgbKey(color.r, color.g, color.b);
  const index = PIXEL_PALETTE.findIndex((entry) => rgbKey(entry.r, entry.g, entry.b) === key);
  return index >= 0 ? index : null;
}

function inkByte(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 255;
}

/** Palette index, a free RGB, or clear. Anything else is dropped. */
export function parseInkPick(value: unknown): InkPick | null {
  if (value === "clear") return "clear";
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < PIXEL_PALETTE.length) return value;
  if (!value || typeof value !== "object") return null;
  const row = value as { r?: unknown; g?: unknown; b?: unknown };
  if (!inkByte(row.r) || !inkByte(row.g) || !inkByte(row.b)) return null;
  return { r: row.r, g: row.g, b: row.b };
}

/** Same painted color shares one key, whether it was stored as a cube index or as RGB. */
export function inkKey(pick: InkPick): string {
  if (pick === "clear") return "clear";
  if (typeof pick === "number") {
    const color = PIXEL_PALETTE[pick];
    return color ? `${color.r},${color.g},${color.b}` : `n:${pick}`;
  }
  return `${pick.r},${pick.g},${pick.b}`;
}

/**
 * Put a freshly eyedropped color at the front.
 * A color already in the list moves there instead of being stored twice.
 * The oldest color falls off after the cap. Choosing a remembered color does not call this.
 */
export function rememberDrop(history: readonly InkPick[], pick: InkPick, cap = PIXEL_DROP_CAP): InkPick[] {
  const key = inkKey(pick);
  const rest = history.filter((item) => inkKey(item) !== key);
  return [pick, ...rest].slice(0, Math.max(1, cap));
}

/** Remember a color that was actually painted. Duplicates stay put, and the oldest color falls off after 25. */
export function rememberUsedColor(history: readonly InkPick[], pick: InkPick, cap = PAINT_HISTORY_CAP): InkPick[] {
  if (pick === "clear") return history as InkPick[];
  const key = inkKey(pick);
  if (history.some((item) => inkKey(item) === key)) return history as InkPick[];
  const next = [...history, pick];
  return next.length > cap ? next.slice(next.length - cap) : next;
}

export function encodePixelInk(color: InkPick, drops: readonly InkPick[]): string {
  return JSON.stringify({ color, drops: drops.slice(0, PAINT_HISTORY_CAP) });
}

export function parsePixelInk(raw: string): { color: InkPick | null; drops: InkPick[] } {
  if (!raw) return { color: null, drops: [] };
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object") return { color: null, drops: [] };
    const row = value as { color?: unknown; drops?: unknown };
    const drops: InkPick[] = [];
    const seen = new Set<string>();
    if (Array.isArray(row.drops)) {
      for (const item of row.drops) {
        const pick = parseInkPick(item);
        if (!pick) continue;
        const key = inkKey(pick);
        if (seen.has(key)) continue;
        seen.add(key);
        drops.push(pick);
        if (drops.length >= PAINT_HISTORY_CAP) break;
      }
    }
    return { color: parseInkPick(row.color), drops };
  } catch {
    return { color: null, drops: [] };
  }
}

/** Nearest 10–90 transparency step. Opaque and empty pixels are not a transparency sample. */
export function nearestAlphaPercent(alpha: number): AlphaPercent | null {
  if (alpha <= 0 || alpha >= 255) return null;
  let best: AlphaPercent = 50;
  let dist = Number.POSITIVE_INFINITY;
  for (const percent of ALPHA_PERCENTS) {
    const next = Math.abs(alphaByte(percent) - alpha);
    if (next < dist) {
      dist = next;
      best = percent;
    }
  }
  return best;
}

/** Smallest square canvas that can hold the slice without scaling. Null when it cannot fit in 256. */
export function fitPixelSquare(width: number, height: number): PixelSize | null {
  const need = Math.max(width, height);
  if (!Number.isFinite(need) || need < 1 || need > 256) return null;
  for (const size of PIXEL_SIZES) if (size >= need) return size;
  return null;
}

/**
 * Size for a dropped image that becomes its own canvas tab.
 * Images larger than 256 still become a 256 canvas and are scaled down by blitContain.
 * Invalid sizes return null so the current canvas can stay untouched.
 */
export function importCanvasSize(width: number, height: number): PixelSize | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null;
  return fitPixelSquare(width, height) ?? 256;
}

/** Puts a slice at the top-left. Extra cells stay clear. The slice itself is not scaled. */
export function placeSlice(slice: Uint8ClampedArray, frameW: number, frameH: number, size: number): Uint8ClampedArray {
  const out = createPixels(size);
  const copyW = Math.max(0, Math.min(frameW, size));
  const copyH = Math.max(0, Math.min(frameH, size));
  for (let y = 0; y < copyH; y += 1) {
    const from = y * frameW * 4;
    out.set(slice.subarray(from, from + copyW * 4), y * size * 4);
  }
  return out;
}

export function isPixelSize(value: number): value is PixelSize {
  return (PIXEL_SIZES as readonly number[]).includes(value);
}

export function createPixels(width: number, rows?: number): Uint8ClampedArray {
  const height = rows ?? width;
  return new Uint8ClampedArray(Math.max(0, width) * Math.max(0, height) * 4);
}

export function samePixel(a: PixelColor, b: PixelColor): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

export function colorCss(color: PixelColor): string {
  return `rgb(${color.r} ${color.g} ${color.b})`;
}

const APPROX_STEPS = 14;
const APPROX_COLUMNS = 7;

function mixChannel(from: number, to: number, t: number): number {
  return Math.max(0, Math.min(255, Math.round(from + (to - from) * t)));
}

/**
 * Even RGB steps from the current color toward white and toward black.
 * The current color is not included. The last step of each ramp is pure white or pure black.
 * White is ordered farthest-first (lightest row on top). Black is ordered nearest-first (darkest row on the bottom).
 */
export function approxColorBands(
  base: { r: number; g: number; b: number },
  steps = APPROX_STEPS,
): { white: { r: number; g: number; b: number }[]; black: { r: number; g: number; b: number }[] } {
  const count = Math.max(1, Math.trunc(steps));
  const towardWhite: { r: number; g: number; b: number }[] = [];
  const towardBlack: { r: number; g: number; b: number }[] = [];
  for (let step = 1; step <= count; step += 1) {
    const t = step / count;
    towardWhite.push({
      r: mixChannel(base.r, 255, t),
      g: mixChannel(base.g, 255, t),
      b: mixChannel(base.b, 255, t),
    });
    towardBlack.push({
      r: mixChannel(base.r, 0, t),
      g: mixChannel(base.g, 0, t),
      b: mixChannel(base.b, 0, t),
    });
  }
  const rows = Math.ceil(count / APPROX_COLUMNS);
  const white: { r: number; g: number; b: number }[] = [];
  const black: { r: number; g: number; b: number }[] = [];
  for (let row = rows - 1; row >= 0; row -= 1) white.push(...towardWhite.slice(row * APPROX_COLUMNS, (row + 1) * APPROX_COLUMNS));
  for (let row = 0; row < rows; row += 1) black.push(...towardBlack.slice(row * APPROX_COLUMNS, (row + 1) * APPROX_COLUMNS));
  return { white, black };
}

export function readPixel(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number): PixelColor {
  const { width, height } = gridOf(size);
  const i = (y * width + x) * 4;
  return { r: data[i] ?? 0, g: data[i + 1] ?? 0, b: data[i + 2] ?? 0, a: data[i + 3] ?? 0 };
}

export function writePixel(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number, color: PixelColor): void {
  const { width, height } = gridOf(size);
  if (x < 0 || y < 0 || x >= width || y >= height) return;
  const i = (y * width + x) * 4;
  data[i] = color.r;
  data[i + 1] = color.g;
  data[i + 2] = color.b;
  data[i + 3] = color.a;
}

/**
 * Paint RGB only. An existing pixel keeps its alpha byte.
 * A new pixel starts opaque. This does not rebuild or clear the alpha layer.
 */
export function writeRgb(data: Uint8ClampedArray, size: PixelSpan, x: number, y: number, color: { r: number; g: number; b: number }): void {
  const { width, height } = gridOf(size);
  if (x < 0 || y < 0 || x >= width || y >= height) return;
  const pixel = readPixel(data, size, x, y);
  writePixel(data, size, x, y, { r: color.r, g: color.g, b: color.b, a: pixel.a > 0 ? pixel.a : 255 });
}

/** Inclusive line. Consecutive cells stay neighbors, including diagonal steps, so a drag cannot skip. */
export function bresenham(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (;;) {
    points.push({ x, y });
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
  return points;
}

export type SymmetryAxis = { x0: number; y0: number; x1: number; y1: number };

/** A saved guide is two different cells. Anything else is no ruler. */
export function symmetryAxisOf(value: unknown): SymmetryAxis | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<SymmetryAxis>;
  const coords = [row.x0, row.y0, row.x1, row.y1];
  if (!coords.every((coord) => typeof coord === "number" && Number.isInteger(coord))) return null;
  const axis = { x0: row.x0 as number, y0: row.y0 as number, x1: row.x1 as number, y1: row.y1 as number };
  if (axis.x0 === axis.x1 && axis.y0 === axis.y1) return null;
  return axis;
}

/**
 * Mirror one cell across the infinite line through the two axis cells.
 * Cell centers are the geometry, then the result snaps back to a cell.
 * The same source cell always lands on the same mirror. A cell on the axis stays put.
 */
export function reflectPixel(x: number, y: number, axis: SymmetryAxis): { x: number; y: number } | null {
  const ax = axis.x0 + 0.5;
  const ay = axis.y0 + 0.5;
  const dx = axis.x1 - axis.x0;
  const dy = axis.y1 - axis.y0;
  const len2 = dx * dx + dy * dy;
  if (len2 <= 0) return null;
  const qx = x + 0.5;
  const qy = y + 0.5;
  const t = ((qx - ax) * dx + (qy - ay) * dy) / len2;
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const rx = projX * 2 - qx;
  const ry = projY * 2 - qy;
  return { x: Math.round(rx - 0.5), y: Math.round(ry - 0.5) };
}

/** The axis line clipped to the canvas square, in the same space as cell edges (0..size). */
export function clipAxisLine(axis: SymmetryAxis, size: PixelSpan): { x0: number; y0: number; x1: number; y1: number } | null {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1) return null;
  const x0 = axis.x0 + 0.5;
  const y0 = axis.y0 + 0.5;
  const dx = axis.x1 - axis.x0;
  const dy = axis.y1 - axis.y0;
  if (dx === 0 && dy === 0) return null;
  const hits: { x: number; y: number; t: number }[] = [];
  const consider = (t: number) => {
    if (!Number.isFinite(t)) return;
    const x = x0 + t * dx;
    const y = y0 + t * dy;
    const eps = 1e-4;
    if (x < -eps || y < -eps || x > width + eps || y > height + eps) return;
    hits.push({ x: Math.min(width, Math.max(0, x)), y: Math.min(height, Math.max(0, y)), t });
  };
  if (dx !== 0) {
    consider(-x0 / dx);
    consider((width - x0) / dx);
  }
  if (dy !== 0) {
    consider(-y0 / dy);
    consider((height - y0) / dy);
  }
  if (hits.length < 2) return null;
  hits.sort((a, b) => a.t - b.t);
  const start = hits[0];
  const end = hits[hits.length - 1];
  if (!start || !end || Math.hypot(start.x - end.x, start.y - end.y) < 0.5) return null;
  return { x0: start.x, y0: start.y, x1: end.x, y1: end.y };
}

/** Straight SVG segment of the same line the mirror uses. It does not paint cells. */
export function symmetryGuidePath(axis: SymmetryAxis, size: PixelSpan): string {
  const line = clipAxisLine(axis, size);
  if (!line) return "";
  return `M${line.x0} ${line.y0}L${line.x1} ${line.y1}`;
}

/**
 * Cells a freehand stroke should stamp when a symmetry ruler is active.
 * Source cells stay in order. Each one is mirrored, and a gap between
 * consecutive mirrors is filled so the opposite stroke stays connected.
 * A cell is stamped once. `contains` drops a source outside the selection
 * and also drops mirror cells outside it. A rejected source breaks the mirror line.
 */
export function symmetricStampCells(
  points: { x: number; y: number }[],
  axis: SymmetryAxis,
  size: PixelSpan,
  contains: ((x: number, y: number) => boolean) | null,
): { x: number; y: number }[] {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1) return [];
  const out: { x: number; y: number }[] = [];
  const seen = new Set<number>();
  const add = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    if (contains && !contains(x, y)) return;
    const key = y * width + x;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ x, y });
  };
  let previous: { x: number; y: number } | null = null;
  for (const point of points) {
    if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height || (contains && !contains(point.x, point.y))) {
      previous = null;
      continue;
    }
    add(point.x, point.y);
    const mirror = reflectPixel(point.x, point.y, axis);
    if (!mirror) {
      previous = null;
      continue;
    }
    if (previous) {
      for (const step of bresenham(previous.x, previous.y, mirror.x, mirror.y)) add(step.x, step.y);
    } else add(mirror.x, mirror.y);
    previous = mirror;
  }
  return out;
}

export type SymmetryMirror = { x: number; y: number };

/**
 * Cells added by one new source point.
 * `cursor.mirror` is the mirror of the previous accepted point, including a mirror that landed outside the canvas.
 * A source the selection or the canvas rejects clears that mirror so the next accepted point does not bridge the gap.
 * The same rules as one pass of `symmetricStampCells`. Cells already stamped earlier in the stroke may appear again.
 */
export function symmetryStepCells(
  point: { x: number; y: number },
  cursor: { mirror: SymmetryMirror | null },
  axis: SymmetryAxis,
  size: PixelSpan,
  contains: ((x: number, y: number) => boolean) | null,
): { x: number; y: number }[] {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1) {
    cursor.mirror = null;
    return [];
  }
  const out: { x: number; y: number }[] = [];
  const seen = new Set<number>();
  const add = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    if (contains && !contains(x, y)) return;
    const key = y * width + x;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ x, y });
  };
  if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height || (contains && !contains(point.x, point.y))) {
    cursor.mirror = null;
    return out;
  }
  add(point.x, point.y);
  const mirror = reflectPixel(point.x, point.y, axis);
  if (!mirror) {
    cursor.mirror = null;
    return out;
  }
  if (cursor.mirror) {
    for (const step of bresenham(cursor.mirror.x, cursor.mirror.y, mirror.x, mirror.y)) add(step.x, step.y);
  } else add(mirror.x, mirror.y);
  cursor.mirror = { x: mirror.x, y: mirror.y };
  return out;
}

/** Mirror left by a full stamp of `points`. Matches the cursor `symmetryStepCells` would hold after those points. */
export function symmetryCursorAfter(
  points: { x: number; y: number }[],
  axis: SymmetryAxis,
  size: PixelSpan,
  contains: ((x: number, y: number) => boolean) | null,
): SymmetryMirror | null {
  const cursor: { mirror: SymmetryMirror | null } = { mirror: null };
  for (const point of points) symmetryStepCells(point, cursor, axis, size, contains);
  return cursor.mirror;
}

/**
 * 1px ellipse outline inscribed in the inclusive box from (x0, y0) to (x1, y1).
 * There is no separate line or rectangle brush here, so this matches a pen stroke:
 * no fill, no antialiasing, and a square box is a circle. A 1px side is a straight run.
 */
export function ellipseOutline(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  const seen = new Set<number>();
  const mark = (x: number, y: number) => {
    const key = (y + 2048) * 8192 + (x + 2048);
    if (seen.has(key)) return;
    seen.add(key);
    points.push({ x, y });
  };
  if (x0 === x1 || y0 === y1) {
    const left = Math.min(x0, x1);
    const right = Math.max(x0, x1);
    const top = Math.min(y0, y1);
    const bottom = Math.max(y0, y1);
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) mark(x, y);
    }
    return points;
  }
  let a = Math.abs(x1 - x0);
  let b = Math.abs(y1 - y0);
  const boxLeft = Math.min(x0, x1);
  const boxRight = Math.max(x0, x1);
  const boxTop = Math.min(y0, y1);
  const boxBottom = Math.max(y0, y1);
  let b1 = b & 1;
  let dx = 4 * (1 - a) * b * b;
  let dy = 4 * (b1 + 1) * a * a;
  let err = dx + dy + b1 * a * a;
  if (x0 > x1) {
    x0 = x1;
    x1 += a;
  }
  if (y0 > y1) y0 = y1;
  y0 += (b + 1) >> 1;
  y1 = y0 - b1;
  a *= 8 * a;
  b1 = 8 * b * b;
  do {
    mark(x1, y0);
    mark(x0, y0);
    mark(x0, y1);
    mark(x1, y1);
    const e2 = 2 * err;
    if (e2 <= dy) {
      y0 += 1;
      y1 -= 1;
      err += dy += a;
    }
    if (e2 >= dx || 2 * err > dy) {
      x0 += 1;
      x1 -= 1;
      err += dx += b1;
    }
  } while (x0 <= x1);
  while (y0 - y1 < b) {
    mark(x0 - 1, y0);
    mark(x1 + 1, y0);
    y0 += 1;
    mark(x0 - 1, y1);
    mark(x1 + 1, y1);
    y1 -= 1;
  }
  const inside = (point: { x: number; y: number }) => point.x >= boxLeft && point.x <= boxRight && point.y >= boxTop && point.y <= boxBottom;
  const cover = (axis: "x" | "y", edge: number, inward: number) => {
    for (const point of points.slice()) {
      if (!inside(point)) continue;
      if (axis === "y" && point.y === inward) mark(point.x, edge);
      if (axis === "x" && point.x === inward) mark(edge, point.y);
    }
  };
  if (!points.some((point) => inside(point) && point.y === boxTop)) cover("y", boxTop, boxTop + 1);
  if (!points.some((point) => inside(point) && point.y === boxBottom)) cover("y", boxBottom, boxBottom - 1);
  if (!points.some((point) => inside(point) && point.x === boxLeft)) cover("x", boxLeft, boxLeft + 1);
  if (!points.some((point) => inside(point) && point.x === boxRight)) cover("x", boxRight, boxRight - 1);
  return points;
}

/** Inclusive rectangle edge. The drag ends are opposite corners. A 1px side is that side only. */
export function rectOutline(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const left = Math.min(x0, x1);
  const right = Math.max(x0, x1);
  const top = Math.min(y0, y1);
  const bottom = Math.max(y0, y1);
  const points: { x: number; y: number }[] = [];
  for (let x = left; x <= right; x += 1) points.push({ x, y: top });
  if (bottom !== top) {
    for (let y = top + 1; y < bottom; y += 1) {
      points.push({ x: left, y });
      if (right !== left) points.push({ x: right, y });
    }
    for (let x = left; x <= right; x += 1) points.push({ x, y: bottom });
  }
  return points;
}

/** Inclusive rectangle, edge and interior. Every cell from corner to corner is painted once. */
export function rectFill(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const left = Math.min(x0, x1);
  const right = Math.max(x0, x1);
  const top = Math.min(y0, y1);
  const bottom = Math.max(y0, y1);
  const points: { x: number; y: number }[] = [];
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) points.push({ x, y });
  }
  return points;
}

/**
 * The same ellipse as `ellipseOutline`, with each row filled from its leftmost rim to its rightmost.
 * A missing row keeps the span between the rows above and below, so the disk has no hole.
 */
export function ellipseFill(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const rows = new Map<number, { min: number; max: number }>();
  let top = 0;
  let bottom = 0;
  let seen = false;
  for (const point of ellipseOutline(x0, y0, x1, y1)) {
    const row = rows.get(point.y);
    if (!row) rows.set(point.y, { min: point.x, max: point.x });
    else {
      if (point.x < row.min) row.min = point.x;
      if (point.x > row.max) row.max = point.x;
    }
    if (!seen || point.y < top) top = point.y;
    if (!seen || point.y > bottom) bottom = point.y;
    seen = true;
  }
  if (!seen) return [];
  const points: { x: number; y: number }[] = [];
  for (let y = top; y <= bottom; y += 1) {
    let row = rows.get(y);
    if (!row) {
      let above = y - 1;
      while (above >= top && !rows.has(above)) above -= 1;
      let below = y + 1;
      while (below <= bottom && !rows.has(below)) below += 1;
      const up = rows.get(above);
      const down = rows.get(below);
      if (up && down && below !== above) {
        const t = (y - above) / (below - above);
        row = {
          min: Math.round(up.min + (down.min - up.min) * t),
          max: Math.round(up.max + (down.max - up.max) * t),
        };
      } else row = up ?? down;
    }
    if (!row || row.max < row.min) continue;
    for (let x = row.min; x <= row.max; x += 1) points.push({ x, y });
  }
  return points;
}

export type EllipseInk = { mode: "rgba"; color: PixelColor } | { mode: "alpha"; alpha: number };
export type ShapeStamp = "line" | "ellipse" | "ellipseFill" | "rect" | "rectFill";

export function shapeCells(kind: ShapeStamp, x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  if (kind === "line") return bresenham(x0, y0, x1, y1);
  if (kind === "ellipseFill") return ellipseFill(x0, y0, x1, y1);
  if (kind === "rect") return rectOutline(x0, y0, x1, y1);
  if (kind === "rectFill") return rectFill(x0, y0, x1, y1);
  return ellipseOutline(x0, y0, x1, y1);
}

function paintCells(
  data: Uint8ClampedArray,
  size: PixelSpan,
  points: readonly { x: number; y: number }[],
  ink: EllipseInk,
  selection: PixelSelection | null,
): number {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1) return 0;
  let changed = 0;
  for (const point of points) {
    if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height) continue;
    if (selection && !selectionHas(selection, point.x, point.y, size)) continue;
    const before = readPixel(data, size, point.x, point.y);
    if (ink.mode === "alpha") writeAlpha(data, size, point.x, point.y, ink.alpha);
    else if (ink.color.a <= 0) writePixel(data, size, point.x, point.y, PIXEL_CLEAR);
    else writeRgb(data, size, point.x, point.y, ink.color);
    if (!samePixel(before, readPixel(data, size, point.x, point.y))) changed += 1;
  }
  return changed;
}

/** Paint the ellipse rim. Selection clips. Alpha mode only retints ink that already exists. Returns how many cells changed. */
export function paintEllipse(
  data: Uint8ClampedArray,
  size: PixelSpan,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ink: EllipseInk,
  selection: PixelSelection | null,
): number {
  return paintShape(data, size, x0, y0, x1, y1, ink, selection, "ellipse");
}

/** Paint a dot shape. `line` is the inclusive Bresenham segment. `ellipse` stays the existing rim. */
export function paintShape(
  data: Uint8ClampedArray,
  size: PixelSpan,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ink: EllipseInk,
  selection: PixelSelection | null,
  kind: ShapeStamp,
): number {
  return paintCells(data, size, shapeCells(kind, x0, y0, x1, y1), ink, selection);
}

export type StrokePoint = { x: number; y: number };

/** The right-angle cell of a 1px L whose ends are diagonal neighbors. */
export function isPixelElbow(a: StrokePoint, b: StrokePoint, c: StrokePoint): boolean {
  if (Math.abs(a.x - c.x) !== 1 || Math.abs(a.y - c.y) !== 1) return false;
  if (b.x === a.x && b.y === c.y) return b.x !== c.x && b.y !== a.y;
  if (b.y === a.y && b.x === c.x) return b.y !== c.y && b.x !== a.x;
  return false;
}

/**
 * Record one cell of this stroke. Returns a jaggy to restore, or null.
 * A 1px elbow is removed only when the next step keeps going diagonally.
 * A corner that continues straight, a side hook, and the last elbow of the stroke stay.
 */
export function notePerfectStep(points: StrokePoint[], next: StrokePoint): StrokePoint | null {
  const prev = points[points.length - 1];
  if (prev && prev.x === next.x && prev.y === next.y) return null;
  points.push({ x: next.x, y: next.y });
  if (points.length < 4) return null;
  const a = points[points.length - 4];
  const b = points[points.length - 3];
  const c = points[points.length - 2];
  const d = points[points.length - 1];
  if (!a || !b || !c || !d || !isPixelElbow(a, b, c)) return null;
  const step1x = b.x - a.x;
  const step1y = b.y - a.y;
  const step2x = c.x - b.x;
  const step2y = c.y - b.y;
  const step3x = d.x - c.x;
  const step3y = d.y - c.y;
  if (step3x === step2x && step3y === step2y) return null;
  if (step3x === -step2x && step3y === -step2y) return null;
  if (step3x === -step1x && step3y === -step1y) return null;
  if (d.x === a.x && d.y === a.y) return null;
  const jaggy =
    (step3x === step1x && step3y === step1y) ||
    (step3x === step1x + step2x && step3y === step1y + step2y);
  if (!jaggy) return null;
  const elbowAt = points.length - 3;
  for (let index = 0; index < points.length; index += 1) {
    if (index === elbowAt) continue;
    const point = points[index];
    if (point && point.x === b.x && point.y === b.y) return null;
  }
  const [dropped] = points.splice(elbowAt, 1);
  return dropped ?? null;
}

/** Paint one cell, then put a detected jaggy back to its pre-stroke color. Returns that restored cell, or null. */
export function commitPerfectPixel(
  points: StrokePoint[],
  data: Uint8ClampedArray,
  before: Uint8ClampedArray,
  size: PixelSpan,
  step: StrokePoint,
  paint: (x: number, y: number) => void,
): StrokePoint | null {
  const { width, height } = gridOf(size);
  paint(step.x, step.y);
  const drop = notePerfectStep(points, step);
  if (!drop || drop.x < 0 || drop.y < 0 || drop.x >= width || drop.y >= height) return null;
  const index = (drop.y * width + drop.x) * 4;
  data[index] = before[index] ?? 0;
  data[index + 1] = before[index + 1] ?? 0;
  data[index + 2] = before[index + 2] ?? 0;
  data[index + 3] = before[index + 3] ?? 0;
  return drop;
}

/**
 * Cells between the two ends of a gradient. The ends stay as they are.
 * Cells outside `selection` are omitted. The buffers are not written.
 */
export function gradientSpanCells(
  size: PixelSpan,
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  selection: PixelSelection | null = null,
): { x: number; y: number }[] {
  const { width, height } = gridOf(size);
  if (ax < 0 || ay < 0 || cx < 0 || cy < 0 || ax >= width || ay >= height || cx >= width || cy >= height) return [];
  const line = bresenham(ax, ay, cx, cy);
  if (line.length < 3) return [];
  const cells: { x: number; y: number }[] = [];
  for (let index = 1; index < line.length - 1; index += 1) {
    const point = line[index];
    if (!point) continue;
    if (selection && !selectionHas(selection, point.x, point.y, size)) continue;
    cells.push(point);
  }
  return cells;
}

/**
 * Recolor the cells between two ends. The ends stay put.
 * RGB is mixed by how far the cell sits along the whole line.
 * A fully clear cell takes that color at full opacity when both ends already have ink.
 * A cell that already has ink keeps its alpha. Two clear ends do not invent a color.
 * A selection skips the rest.
 */
export function applyPixelGradient(
  data: Uint8ClampedArray,
  size: PixelSpan,
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  selection: PixelSelection | null = null,
): boolean {
  const line = bresenham(ax, ay, cx, cy);
  const cells = gradientSpanCells(size, ax, ay, cx, cy, selection);
  if (cells.length === 0 || line.length < 3) return false;
  const start = readPixel(data, size, ax, ay);
  const end = readPixel(data, size, cx, cy);
  const span = line.length - 1;
  const paintClear = start.a > 0 && end.a > 0;
  const mix = (from: number, to: number, t: number) => Math.max(0, Math.min(255, Math.round(from + (to - from) * t)));
  let changed = false;
  for (const point of cells) {
    const at = line.findIndex((step) => step.x === point.x && step.y === point.y);
    if (at <= 0 || at >= span) continue;
    const t = at / span;
    const rgb = { r: mix(start.r, end.r, t), g: mix(start.g, end.g, t), b: mix(start.b, end.b, t) };
    const current = readPixel(data, size, point.x, point.y);
    const alpha = current.a > 0 ? current.a : paintClear ? 255 : current.a;
    if (current.r === rgb.r && current.g === rgb.g && current.b === rgb.b && current.a === alpha) continue;
    writePixel(data, size, point.x, point.y, { ...rgb, a: alpha });
    changed = true;
  }
  return changed;
}

/**
 * Cells a fill or replace has to consider.
 * With no selection this is the whole canvas. With one, it is the selection's box clipped to the canvas.
 * The right and bottom edges are exclusive, matching `rectHas`.
 */
function editRaster(
  width: number,
  height: number,
  selection: PixelSelection | null,
): { x0: number; y0: number; x1: number; y1: number } | null {
  if (width < 1 || height < 1) return null;
  if (!selection) return { x0: 0, y0: 0, x1: width, y1: height };
  const box = selectionBox(selection);
  const x0 = Math.max(0, box.x);
  const y0 = Math.max(0, box.y);
  const x1 = Math.min(width, box.x + box.w);
  const y1 = Math.min(height, box.y + box.h);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x0, y0, x1, y1 };
}

/** How many cells the fill's seen-array, or a replace scan, covers. */
export function editScanLength(width: number, height: number, selection: PixelSelection | null = null): number {
  const raster = editRaster(width, height, selection);
  if (!raster) return 0;
  return (raster.x1 - raster.x0) * (raster.y1 - raster.y0);
}

/**
 * 4-connected flood of one RGBA, including transparent.
 * A diagonal touch does not count. Cells outside `selection` are not painted or crossed.
 * Returns how many cells changed.
 */
export function floodFill(
  data: Uint8ClampedArray,
  size: PixelSpan,
  x: number,
  y: number,
  color: PixelColor,
  selection: PixelSelection | null = null,
  log: PixelEditLog | null = null,
): number {
  const { width, height } = gridOf(size);
  if (x < 0 || y < 0 || x >= width || y >= height) return 0;
  if (selection && !selectionHas(selection, x, y, size)) return 0;
  const target = readPixel(data, size, x, y);
  if (samePixel(target, color)) return 0;
  const raster = editRaster(width, height, selection);
  if (!raster) return 0;
  const spanW = raster.x1 - raster.x0;
  const seen = new Uint8Array(spanW * (raster.y1 - raster.y0));
  const stack = [x, y];
  let painted = 0;
  while (stack.length > 0) {
    const cy = stack.pop()!;
    const cx = stack.pop()!;
    if (cx < raster.x0 || cy < raster.y0 || cx >= raster.x1 || cy >= raster.y1) continue;
    const seenAt = (cy - raster.y0) * spanW + (cx - raster.x0);
    if (seen[seenAt]) continue;
    seen[seenAt] = 1;
    if (selection && !selectionHas(selection, cx, cy, size)) continue;
    if (!samePixel(readPixel(data, size, cx, cy), target)) continue;
    const before = readPixel(data, size, cx, cy);
    writePixel(data, size, cx, cy, color);
    if (log) notePixelEdit(log, cy * width + cx, before.r, before.g, before.b, before.a, color.r, color.g, color.b, color.a);
    painted += 1;
    stack.push(cx - 1, cy, cx + 1, cy, cx, cy - 1, cx, cy + 1);
  }
  return painted;
}

/**
 * Flood a new RGB across one exact RGBA region.
 * Each cell keeps the alpha it already had. A clear color removes the pixel and its alpha.
 * Cells outside `selection` are not painted or crossed.
 */
export function floodRgb(
  data: Uint8ClampedArray,
  size: PixelSpan,
  x: number,
  y: number,
  color: PixelColor,
  selection: PixelSelection | null = null,
  log: PixelEditLog | null = null,
): number {
  const { width, height } = gridOf(size);
  if (x < 0 || y < 0 || x >= width || y >= height) return 0;
  if (selection && !selectionHas(selection, x, y, size)) return 0;
  const target = readPixel(data, size, x, y);
  if (color.a > 0 && target.r === color.r && target.g === color.g && target.b === color.b && target.a > 0) return 0;
  if (color.a <= 0 && target.a <= 0) return 0;
  const raster = editRaster(width, height, selection);
  if (!raster) return 0;
  const spanW = raster.x1 - raster.x0;
  const seen = new Uint8Array(spanW * (raster.y1 - raster.y0));
  const stack = [x, y];
  let painted = 0;
  while (stack.length > 0) {
    const cy = stack.pop()!;
    const cx = stack.pop()!;
    if (cx < raster.x0 || cy < raster.y0 || cx >= raster.x1 || cy >= raster.y1) continue;
    const seenAt = (cy - raster.y0) * spanW + (cx - raster.x0);
    if (seen[seenAt]) continue;
    seen[seenAt] = 1;
    if (selection && !selectionHas(selection, cx, cy, size)) continue;
    const pixel = readPixel(data, size, cx, cy);
    if (!samePixel(pixel, target)) continue;
    if (color.a <= 0) writePixel(data, size, cx, cy, PIXEL_CLEAR);
    else writeRgb(data, size, cx, cy, color);
    const after = readPixel(data, size, cx, cy);
    if (log) notePixelEdit(log, cy * width + cx, pixel.r, pixel.g, pixel.b, pixel.a, after.r, after.g, after.b, after.a);
    painted += 1;
    stack.push(cx - 1, cy, cx + 1, cy, cx, cy - 1, cx, cy + 1);
  }
  return painted;
}

/**
 * Replace one RGB across the canvas, or only inside `selection` when one exists.
 * Fully clear cells are skipped. Every changed cell keeps its own alpha.
 * The same destination RGB, a clear click, and a miss all change nothing.
 */
export function replaceRgb(
  data: Uint8ClampedArray,
  size: PixelSpan,
  x: number,
  y: number,
  color: { r: number; g: number; b: number },
  selection: PixelSelection | null,
  log: PixelEditLog | null = null,
): number {
  const { width, height } = gridOf(size);
  if (width < 1 || height < 1 || x < 0 || y < 0 || x >= width || y >= height) return 0;
  const origin = (y * width + x) * 4;
  const alpha = data[origin + 3] ?? 0;
  if (alpha <= 0) return 0;
  const tr = data[origin] ?? 0;
  const tg = data[origin + 1] ?? 0;
  const tb = data[origin + 2] ?? 0;
  if (tr === color.r && tg === color.g && tb === color.b) return 0;
  const raster = editRaster(width, height, selection);
  if (!raster) return 0;
  let painted = 0;
  for (let py = raster.y0; py < raster.y1; py += 1) {
    for (let px = raster.x0; px < raster.x1; px += 1) {
      const index = py * width + px;
      const at = index * 4;
      if ((data[at + 3] ?? 0) <= 0) continue;
      if ((data[at] ?? 0) !== tr || (data[at + 1] ?? 0) !== tg || (data[at + 2] ?? 0) !== tb) continue;
      if (selection && !selectionHas(selection, px, py, size)) continue;
      const beforeA = data[at + 3] ?? 0;
      data[at] = color.r;
      data[at + 1] = color.g;
      data[at + 2] = color.b;
      if (log) notePixelEdit(log, index, tr, tg, tb, beforeA, color.r, color.g, color.b, beforeA);
      painted += 1;
    }
  }
  return painted;
}

/** Move `id` to the slot currently occupied by `beforeId`. Other tabs keep their own pixels. */
export function moveTabOrder<T extends { id: string }>(tabs: readonly T[], id: string, beforeId: string): T[] | null {
  if (id === beforeId) return null;
  const from = tabs.findIndex((tab) => tab.id === id);
  const target = tabs.findIndex((tab) => tab.id === beforeId);
  if (from < 0 || target < 0) return null;
  const next = tabs.slice();
  const [moving] = next.splice(from, 1);
  if (!moving) return null;
  const dest = next.findIndex((tab) => tab.id === beforeId);
  if (dest < 0) return null;
  next.splice(dest, 0, moving);
  return next;
}

export type PixelTabFolder = { id: string; name: string; collapsed: boolean; tabIds: string[] };
export type PixelTabSlot = { kind: "tab"; id: string } | { kind: "folder"; id: string };
export type PixelTabDrop = { kind: "into"; folderId: string } | { kind: "before"; id: string } | { kind: "after"; id: string } | { kind: "end" };

/** `新しいフォルダ`, then `新しいフォルダ2`. Does not move any tab. */
export function nextPixelFolderName(names: readonly string[]): string {
  const used = new Set(names);
  if (!used.has("新しいフォルダ")) return "新しいフォルダ";
  for (let index = 2; index < 10000; index += 1) {
    const name = `新しいフォルダ${index}`.slice(0, PIXEL_TAB_NAME_MAX);
    if (!used.has(name)) return name;
  }
  return "新しいフォルダ";
}

function cloneTabFolders(folders: readonly PixelTabFolder[]): PixelTabFolder[] {
  return folders.map((folder) => ({ id: folder.id, name: folder.name, collapsed: folder.collapsed, tabIds: folder.tabIds.slice() }));
}

/**
 * Keep each tab in one place. Unknown ids are dropped.
 * Tabs that are not listed yet stay at the root, in their previous order.
 * An old save with no folders stays a flat list.
 */
export function normalizePixelTabs(
  tabIds: readonly string[],
  foldersIn: readonly PixelTabFolder[],
  orderIn: readonly PixelTabSlot[],
): { folders: PixelTabFolder[]; order: PixelTabSlot[] } {
  const known = new Set(tabIds);
  const seenTabs = new Set<string>();
  const folderById = new Map<string, PixelTabFolder>();
  const folders: PixelTabFolder[] = [];
  for (const folder of foldersIn) {
    if (!folder?.id || folderById.has(folder.id)) continue;
    const ids: string[] = [];
    for (const id of folder.tabIds) {
      if (!known.has(id) || seenTabs.has(id)) continue;
      seenTabs.add(id);
      ids.push(id);
    }
    const name = folder.name.trim().slice(0, PIXEL_TAB_NAME_MAX) || "新しいフォルダ";
    const next = { id: folder.id, name, collapsed: folder.collapsed === true, tabIds: ids };
    folderById.set(folder.id, next);
    folders.push(next);
  }
  const order: PixelTabSlot[] = [];
  const seenSlots = new Set<string>();
  for (const slot of orderIn) {
    if (!slot?.id) continue;
    if (slot.kind === "folder") {
      if (!folderById.has(slot.id) || seenSlots.has(slot.id)) continue;
      seenSlots.add(slot.id);
      order.push({ kind: "folder", id: slot.id });
    } else if (slot.kind === "tab") {
      if (!known.has(slot.id) || seenTabs.has(slot.id) || seenSlots.has(slot.id)) continue;
      seenSlots.add(slot.id);
      order.push({ kind: "tab", id: slot.id });
    }
  }
  for (const folder of folders) {
    if (seenSlots.has(folder.id)) continue;
    seenSlots.add(folder.id);
    order.push({ kind: "folder", id: folder.id });
  }
  for (const id of tabIds) {
    if (seenTabs.has(id) || seenSlots.has(id)) continue;
    order.push({ kind: "tab", id });
  }
  return { folders, order };
}

function samePixelLayout(
  leftFolders: readonly PixelTabFolder[],
  leftOrder: readonly PixelTabSlot[],
  rightFolders: readonly PixelTabFolder[],
  rightOrder: readonly PixelTabSlot[],
): boolean {
  if (leftOrder.length !== rightOrder.length || leftFolders.length !== rightFolders.length) return false;
  for (let index = 0; index < leftOrder.length; index += 1) {
    const left = leftOrder[index];
    const right = rightOrder[index];
    if (!left || !right || left.kind !== right.kind || left.id !== right.id) return false;
  }
  for (const left of leftFolders) {
    const right = rightFolders.find((folder) => folder.id === left.id);
    if (!right || right.tabIds.length !== left.tabIds.length) return false;
    for (let index = 0; index < left.tabIds.length; index += 1) {
      if (left.tabIds[index] !== right.tabIds[index]) return false;
    }
  }
  return true;
}

/**
 * Move a tab or a folder. The tab id and its pixels stay the same.
 * A folder cannot be nested. Dropping a tab on a folder header puts it at the end of that folder.
 */
export function movePixelTab(
  foldersIn: readonly PixelTabFolder[],
  orderIn: readonly PixelTabSlot[],
  movingId: string,
  drop: PixelTabDrop,
): { folders: PixelTabFolder[]; order: PixelTabSlot[] } | null {
  const known = [
    ...orderIn.filter((slot) => slot.kind === "tab").map((slot) => slot.id),
    ...foldersIn.flatMap((folder) => folder.tabIds),
  ];
  const base = normalizePixelTabs(known, foldersIn, orderIn);
  const folders = cloneTabFolders(base.folders);
  let order = base.order.map((slot) => ({ ...slot }));
  const movingFolder = folders.some((folder) => folder.id === movingId);
  const movingTab = !movingFolder && known.includes(movingId);
  if (!movingFolder && !movingTab) return null;
  if (movingFolder && drop.kind === "into") {
    const index = order.findIndex((slot) => slot.kind === "folder" && slot.id === drop.folderId);
    if (index < 0 || drop.folderId === movingId) return null;
    order = order.filter((slot) => !(slot.kind === "folder" && slot.id === movingId));
    const dest = order.findIndex((slot) => slot.kind === "folder" && slot.id === drop.folderId);
    order.splice(dest < 0 ? order.length : dest, 0, { kind: "folder", id: movingId });
  } else if (movingFolder) {
    order = order.filter((slot) => !(slot.kind === "folder" && slot.id === movingId));
    if (drop.kind === "after") {
      const parent = folders.find((folder) => folder.tabIds.includes(drop.id));
      const anchor = parent?.id ?? drop.id;
      const dest = order.findIndex((slot) => slot.id === anchor);
      order.splice(dest < 0 ? order.length : dest + 1, 0, { kind: "folder", id: movingId });
    } else {
      const beforeId = drop.kind === "before" ? (folders.find((folder) => folder.tabIds.includes(drop.id))?.id ?? drop.id) : null;
      const dest = beforeId ? order.findIndex((slot) => slot.id === beforeId) : -1;
      order.splice(dest < 0 ? order.length : dest, 0, { kind: "folder", id: movingId });
    }
  } else {
    order = order.filter((slot) => !(slot.kind === "tab" && slot.id === movingId));
    for (const folder of folders) folder.tabIds = folder.tabIds.filter((id) => id !== movingId);
    if (drop.kind === "into") {
      const folder = folders.find((entry) => entry.id === drop.folderId);
      if (!folder) return null;
      folder.tabIds.push(movingId);
    } else if (drop.kind === "end") {
      order.push({ kind: "tab", id: movingId });
    } else if (drop.kind === "after") {
      const parent = folders.find((folder) => folder.tabIds.includes(drop.id));
      if (parent) {
        const index = parent.tabIds.indexOf(drop.id);
        parent.tabIds.splice(index < 0 ? parent.tabIds.length : index + 1, 0, movingId);
      } else {
        const dest = order.findIndex((slot) => slot.kind === "tab" && slot.id === drop.id);
        order.splice(dest < 0 ? order.length : dest + 1, 0, { kind: "tab", id: movingId });
      }
    } else {
      const parent = folders.find((folder) => folder.tabIds.includes(drop.id));
      if (parent) parent.tabIds.splice(parent.tabIds.indexOf(drop.id), 0, movingId);
      else {
        const dest = order.findIndex((slot) => slot.id === drop.id);
        order.splice(dest < 0 ? order.length : dest, 0, { kind: "tab", id: movingId });
      }
    }
  }
  if (samePixelLayout(base.folders, base.order, folders, order)) return null;
  return { folders, order };
}

/** Put a new tab beside `afterId`, in the same folder when that tab is stored. */
export function placeNewPixelTab(
  foldersIn: readonly PixelTabFolder[],
  orderIn: readonly PixelTabSlot[],
  tabId: string,
  afterId: string | null,
): { folders: PixelTabFolder[]; order: PixelTabSlot[] } {
  const folders = cloneTabFolders(foldersIn);
  const order = orderIn.map((slot) => ({ ...slot }));
  if (afterId) {
    const parent = folders.find((folder) => folder.tabIds.includes(afterId));
    if (parent) {
      parent.tabIds.splice(parent.tabIds.indexOf(afterId) + 1, 0, tabId);
      return { folders, order };
    }
    const index = order.findIndex((slot) => slot.kind === "tab" && slot.id === afterId);
    if (index >= 0) {
      order.splice(index + 1, 0, { kind: "tab", id: tabId });
      return { folders, order };
    }
  }
  order.push({ kind: "tab", id: tabId });
  return { folders, order };
}

/** Root order, with each folder's tabs in their stored order. Collapsed folders are included. */
export function orderedPixelTabIds(folders: readonly PixelTabFolder[], order: readonly PixelTabSlot[]): string[] {
  const ids: string[] = [];
  for (const slot of order) {
    if (slot.kind === "tab") ids.push(slot.id);
    else folders.find((folder) => folder.id === slot.id)?.tabIds.forEach((id) => ids.push(id));
  }
  return ids;
}

/** Read a saved folder list. Missing fields become an empty layout, which keeps the old flat tabs. */
export function readPixelTabLayout(value: unknown): { folders: PixelTabFolder[]; order: PixelTabSlot[] } {
  if (!value || typeof value !== "object") return { folders: [], order: [] };
  const record = value as { folders?: unknown; order?: unknown };
  const folders: PixelTabFolder[] = [];
  if (Array.isArray(record.folders)) {
    for (const entry of record.folders) {
      if (!entry || typeof entry !== "object") continue;
      const folder = entry as { id?: unknown; name?: unknown; collapsed?: unknown; tabIds?: unknown };
      if (typeof folder.id !== "string" || !folder.id) continue;
      const tabIds = Array.isArray(folder.tabIds) ? folder.tabIds.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
      folders.push({
        id: folder.id,
        name: typeof folder.name === "string" ? folder.name : "",
        collapsed: folder.collapsed === true,
        tabIds,
      });
    }
  }
  const order: PixelTabSlot[] = [];
  if (Array.isArray(record.order)) {
    for (const entry of record.order) {
      if (!entry || typeof entry !== "object") continue;
      const slot = entry as { kind?: unknown; id?: unknown };
      if ((slot.kind !== "tab" && slot.kind !== "folder") || typeof slot.id !== "string" || !slot.id) continue;
      order.push({ kind: slot.kind, id: slot.id });
    }
  }
  return { folders, order };
}

export type ContainFit = {
  scale: number;
  dw: number;
  dh: number;
  ox: number;
  oy: number;
};

/** Fit inside the destination without scaling up. Leftover cells stay outside dw×dh. One destination edge means a square. */
export function containFit(srcW: number, srcH: number, dstW: number, dstH = dstW): ContainFit {
  if (srcW < 1 || srcH < 1 || dstW < 1 || dstH < 1) return { scale: 1, dw: 0, dh: 0, ox: 0, oy: 0 };
  const scale = Math.min(1, dstW / srcW, dstH / srcH);
  let dw = Math.min(dstW, Math.max(0, Math.round(srcW * scale)));
  let dh = Math.min(dstH, Math.max(0, Math.round(srcH * scale)));
  if (dw < 1) dw = 1;
  if (dh < 1) dh = 1;
  return {
    scale,
    dw,
    dh,
    ox: Math.floor((dstW - dw) / 2),
    oy: Math.floor((dstH - dh) / 2),
  };
}

function clampByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

function averageRect(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
): PixelColor {
  let ix0 = Math.max(0, Math.floor(sx0));
  let iy0 = Math.max(0, Math.floor(sy0));
  let ix1 = Math.min(srcW, Math.ceil(sx1 - 1e-6));
  let iy1 = Math.min(srcH, Math.ceil(sy1 - 1e-6));
  if (ix1 <= ix0) ix1 = Math.min(srcW, ix0 + 1);
  if (iy1 <= iy0) iy1 = Math.min(srcH, iy0 + 1);
  if (ix1 === ix0 + 1 && iy1 === iy0 + 1) return readPixel(src, srcW, ix0, iy0);
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  let weight = 0;
  for (let y = iy0; y < iy1; y += 1) {
    const yCover = Math.min(sy1, y + 1) - Math.max(sy0, y);
    if (yCover <= 0) continue;
    for (let x = ix0; x < ix1; x += 1) {
      const xCover = Math.min(sx1, x + 1) - Math.max(sx0, x);
      if (xCover <= 0) continue;
      const cover = xCover * yCover;
      const pixel = readPixel(src, srcW, x, y);
      const alpha = pixel.a / 255;
      r += pixel.r * alpha * cover;
      g += pixel.g * alpha * cover;
      b += pixel.b * alpha * cover;
      a += pixel.a * cover;
      weight += cover;
    }
  }
  if (weight <= 0 || a <= 0) return PIXEL_CLEAR;
  const averageAlpha = a / weight;
  const inv = averageAlpha / 255;
  if (inv <= 0) return PIXEL_CLEAR;
  return {
    r: clampByte((r / weight) / inv),
    g: clampByte((g / weight) / inv),
    b: clampByte((b / weight) / inv),
    a: clampByte(averageAlpha),
  };
}

/**
 * Draws the source into a new buffer.
 * Aspect is kept, the image is never enlarged, and unused cells stay transparent.
 * One destination edge means a square. Pass height to fit a rectangle of that canvas.
 */
export function blitContain(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH = dstW,
): Uint8ClampedArray {
  const out = createPixels(dstW, dstH);
  const fit = containFit(srcW, srcH, dstW, dstH);
  if (fit.dw < 1 || fit.dh < 1) return out;
  const span = { width: dstW, height: dstH };
  for (let y = 0; y < fit.dh; y += 1) {
    const sy0 = (y * srcH) / fit.dh;
    const sy1 = ((y + 1) * srcH) / fit.dh;
    for (let x = 0; x < fit.dw; x += 1) {
      const color = averageRect(src, srcW, srcH, (x * srcW) / fit.dw, sy0, ((x + 1) * srcW) / fit.dw, sy1);
      writePixel(out, span, fit.ox + x, fit.oy + y, color);
    }
  }
  return out;
}

/** Integer display scale. The stored grid stays `size`×`size`. */
export function fitPixelZoom(space: number, size: number): number {
  if (space < 1 || size < 1) return PIXEL_ZOOM_MIN;
  return Math.max(PIXEL_ZOOM_MIN, Math.min(PIXEL_ZOOM_MAX, Math.floor(space / size)));
}

/** Integer display scale that fits a dot image's height. The stored pixels stay as they are. */
export function fitPixelHeight(stageHeight: number, contentHeight: number): number {
  if (stageHeight < 1 || contentHeight < 1) return PIXEL_ZOOM_MIN;
  return Math.max(PIXEL_ZOOM_MIN, Math.min(PIXEL_ZOOM_MAX, Math.floor(stageHeight / contentHeight)));
}

/** Clipboard and PNG export use this buffer only. No grid, no chrome. */
export function exportFrame(data: Uint8ClampedArray, size: PixelSpan): { width: number; height: number; rgba: Uint8ClampedArray } {
  const { width, height } = gridOf(size);
  return { width, height, rgba: data };
}

/** Folder export scales. 1 keeps the canvas size. */
export const PIXEL_EXPORT_SCALES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16] as const;
export type PixelExportScale = (typeof PIXEL_EXPORT_SCALES)[number];

export function isPixelExportScale(value: number): value is PixelExportScale {
  return (PIXEL_EXPORT_SCALES as readonly number[]).includes(value);
}

/**
 * Integer nearest-neighbor scale. Each source cell becomes a scale×scale block.
 * RGB and alpha are copied as stored, including fully clear cells.
 * The source buffer is not changed.
 */
export function scalePixelsNearest(data: Uint8ClampedArray, width: number, height: number, scale: number): Uint8ClampedArray {
  const factor = scale;
  if (!Number.isInteger(factor) || factor < 1 || width < 1 || height < 1 || data.length < width * height * 4) return new Uint8ClampedArray(0);
  const outW = width * factor;
  const outH = height * factor;
  if (outW > 8192 || outH > 8192) return new Uint8ClampedArray(0);
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const from = (y * width + x) * 4;
      const r = data[from] ?? 0;
      const g = data[from + 1] ?? 0;
      const b = data[from + 2] ?? 0;
      const a = data[from + 3] ?? 0;
      const x0 = x * factor;
      const y0 = y * factor;
      for (let dy = 0; dy < factor; dy += 1) {
        const row = ((y0 + dy) * outW + x0) * 4;
        for (let dx = 0; dx < factor; dx += 1) {
          const at = row + dx * 4;
          out[at] = r;
          out[at + 1] = g;
          out[at + 2] = b;
          out[at + 3] = a;
        }
      }
    }
  }
  return out;
}

/** `character.png` at 2× → `character_2x.png`, then `character_2x_2.png` when that name is taken. */
export function pixelExportFileName(name: string, scale: number, taken: readonly string[]): string {
  const trimmed = name.trim() || "pixel";
  const dot = trimmed.lastIndexOf(".");
  const stem = dot > 0 ? trimmed.slice(0, dot) : trimmed;
  const mark = `${Math.max(1, Math.round(scale))}x`;
  const used = new Set(taken);
  const first = `${stem}_${mark}.png`;
  if (!used.has(first)) return first;
  for (let index = 2; index < 10000; index += 1) {
    const next = `${stem}_${mark}_${index}.png`;
    if (!used.has(next)) return next;
  }
  return `${stem}_${mark}_${used.size + 2}.png`;
}

function pngCrc(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc ^= bytes[index] ?? 0;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out[4] = type.charCodeAt(0);
  out[5] = type.charCodeAt(1);
  out[6] = type.charCodeAt(2);
  out[7] = type.charCodeAt(3);
  out.set(data, 8);
  view.setUint32(8 + data.length, pngCrc(out.subarray(4, 8 + data.length)));
  return out;
}

/**
 * RGBA PNG with filter-none scanlines. Clear cells keep the RGB that was stored.
 * Canvas export is not used, so a transparent pixel is not turned into black.
 */
export async function encodeRgbaPng(data: Uint8ClampedArray, width: number, height: number): Promise<Uint8Array | null> {
  if (width < 1 || height < 1 || data.length < width * height * 4) return null;
  if (typeof CompressionStream === "undefined") return null;
  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const at = y * (stride + 1);
    raw[at] = 0;
    raw.set(data.subarray(y * stride, y * stride + stride), at + 1);
  }
  const stream = new CompressionStream("deflate");
  const compressed = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(stream)).arrayBuffer());
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [signature, pngChunk("IHDR", ihdr), pngChunk("IDAT", compressed), pngChunk("IEND", new Uint8Array())];
  const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

/** One pixel layer. Index 0 in a stack is the front. The buffer is never shared with another layer. */
export type PixelLayerBuffer = {
  id: string;
  name: string;
  visible: boolean;
  pixels: Uint8ClampedArray;
};

/** `レイヤー1`, then the next free number. Names that are not that pattern are ignored. */
export function nextPixelLayerName(names: readonly string[]): string {
  let max = 0;
  for (const name of names) {
    const match = /^レイヤー(\d+)$/.exec(name.trim());
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `レイヤー${max + 1}`;
}

/** Orthogonal neighbors, then the four diagonals. Order does not change the result. */
const OUTLINE_DIRS: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

export type OutlineNeighbors = 4 | 8;

/**
 * One-pixel fringe around opaque cells. Alpha above 0 counts as painted.
 * Only a transparent cell inside the canvas is filled, and only from the source.
 * The fringe is not read back, so it cannot grow. The source buffer is not written.
 * The outline color is stored fully opaque.
 */
export function pixelOutline(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  color: { r: number; g: number; b: number },
  neighbors: OutlineNeighbors,
): Uint8ClampedArray {
  const w = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  const h = Number.isFinite(height) ? Math.max(0, Math.floor(height)) : 0;
  const out = createPixels(w, h);
  const need = w * h * 4;
  if (w < 1 || h < 1 || source.length < need) return out;
  const limit = neighbors === 8 ? 8 : 4;
  const r = color.r & 255;
  const g = color.g & 255;
  const b = color.b & 255;
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const at = (row + x) * 4;
      if ((source[at + 3] ?? 0) === 0) continue;
      for (let dir = 0; dir < limit; dir += 1) {
        const step = OUTLINE_DIRS[dir]!;
        const nx = x + step[0];
        const ny = y + step[1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const to = (ny * w + nx) * 4;
        if ((source[to + 3] ?? 0) !== 0) continue;
        out[to] = r;
        out[to + 1] = g;
        out[to + 2] = b;
        out[to + 3] = 255;
      }
    }
  }
  return out;
}

/** `アウトライン`, then `アウトライン（1）` when that name is already used. Nothing is renamed. */
export function nextOutlineLayerName(names: readonly string[]): string {
  const base = "アウトライン";
  const taken = names.map((name) => name.trim());
  if (!taken.includes(base)) return base;
  return duplicatePixelTabName(base, taken);
}

/**
 * Porter-Duff source-over. A fully clear source pixel leaves the destination alone.
 * An opaque source replaces it. Partial alpha blends and does not hide the destination's RGB outside that alpha.
 */
export function blendPixelOver(dst: Uint8ClampedArray, src: Uint8ClampedArray): void {
  const cells = Math.min(Math.floor(dst.length / 4), Math.floor(src.length / 4));
  for (let index = 0; index < cells; index += 1) {
    const at = index * 4;
    const sa = src[at + 3] ?? 0;
    if (sa <= 0) continue;
    const da = dst[at + 3] ?? 0;
    if (sa >= 255 || da <= 0) {
      dst[at] = src[at] ?? 0;
      dst[at + 1] = src[at + 1] ?? 0;
      dst[at + 2] = src[at + 2] ?? 0;
      dst[at + 3] = sa;
      continue;
    }
    const s = sa / 255;
    const d = da / 255;
    const outA = s + d * (1 - s);
    const keep = d * (1 - s);
    dst[at] = Math.round(((src[at] ?? 0) * s + (dst[at] ?? 0) * keep) / outA);
    dst[at + 1] = Math.round(((src[at + 1] ?? 0) * s + (dst[at + 1] ?? 0) * keep) / outA);
    dst[at + 2] = Math.round(((src[at + 2] ?? 0) * s + (dst[at + 2] ?? 0) * keep) / outA);
    dst[at + 3] = Math.round(outA * 255);
  }
}

/**
 * The one full-canvas pixel layer that a composite would copy unchanged, or null.
 * Hidden layers are ignored. A visible image, a second visible layer, a faded layer,
 * or a buffer that is not exactly the canvas size keeps the normal composite.
 * The returned array is the layer buffer itself and must not be written.
 */
export function singleOpaquePixelBuffer(
  layers: readonly {
    id?: string;
    visible: boolean;
    pixels: Uint8ClampedArray;
    opacity?: number;
    kind?: PixelLayerKind;
  }[],
  width: number,
  height: number,
  active?: { id: string; pixels: Uint8ClampedArray } | null,
  guides = true,
): Uint8ClampedArray | null {
  const canvasW = Math.max(0, width);
  const canvasH = Math.max(0, height);
  const need = canvasW * canvasH * 4;
  if (need < 4) return null;
  let found: Uint8ClampedArray | null = null;
  for (const layer of layers) {
    if (!layer?.visible) continue;
    const image = layer.kind === "image";
    if (image && !guides) continue;
    if (image) return null;
    if (clampLayerOpacity(layer.opacity ?? 100) < 100) return null;
    const src = active && layer.id != null && layer.id === active.id ? active.pixels : layer.pixels;
    if (src.length !== need) return null;
    if (found) return null;
    found = src;
  }
  return found;
}

/**
 * Flatten a front-to-back stack. Hidden layers are skipped and their buffers are not changed.
 * `active` replaces that pixel layer's buffer for the preview of an in-progress edit.
 * Image layers are reference planes. They are skipped when `guides` is false, so a finished picture stays free of them.
 * Opacity scales the layer for this picture only. The stored pixels are not rewritten.
 */
export function compositePixelLayers(
  layers: readonly {
    id?: string;
    visible: boolean;
    pixels: Uint8ClampedArray;
    opacity?: number;
    kind?: PixelLayerKind;
    x?: number;
    y?: number;
    imgW?: number;
    imgH?: number;
  }[],
  width: number,
  height: number,
  active?: { id: string; pixels: Uint8ClampedArray } | null,
  options?: { guides?: boolean },
): Uint8ClampedArray {
  const canvasW = Math.max(0, width);
  const canvasH = Math.max(0, height);
  const out = createPixels(canvasW, canvasH);
  const need = canvasW * canvasH * 4;
  const guides = options?.guides !== false;
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const layer = layers[index];
    if (!layer?.visible) continue;
    const image = layer.kind === "image";
    if (image && !guides) continue;
    let src: Uint8ClampedArray;
    if (image) {
      const planeW = layer.imgW ?? 0;
      const planeH = layer.imgH ?? 0;
      if (planeW < 1 || planeH < 1 || layer.pixels.length < planeW * planeH * 4) continue;
      src = projectImagePlane({ x: layer.x ?? 0, y: layer.y ?? 0, width: planeW, height: planeH, pixels: layer.pixels }, canvasW, canvasH);
    } else {
      src = active && layer.id != null && layer.id === active.id ? active.pixels : layer.pixels;
      if (src.length < need) continue;
    }
    blendPixelOverOpacity(out, src, layer.opacity ?? 100);
  }
  return out;
}

/** Logical-pixel box. `w` and `h` are the cell counts, not the exclusive edge. */
export type PixelDirtyRect = { x: number; y: number; w: number; h: number };

/**
 * Grow a clipped box by another cell span.
 * Coordinates may start outside the canvas; the result stays inside it.
 * A span that misses the canvas leaves the previous box unchanged.
 */
export function unionPixelRect(
  prev: PixelDirtyRect | null,
  x: number,
  y: number,
  w: number,
  h: number,
  canvasW: number,
  canvasH: number,
): PixelDirtyRect | null {
  if (canvasW < 1 || canvasH < 1) return prev;
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(canvasW, Math.ceil(x + w));
  const y1 = Math.min(canvasH, Math.ceil(y + h));
  if (x1 <= x0 || y1 <= y0) return prev;
  const next = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  if (!prev) return next;
  const nx0 = Math.min(prev.x, next.x);
  const ny0 = Math.min(prev.y, next.y);
  const nx1 = Math.max(prev.x + prev.w, next.x + next.w);
  const ny1 = Math.max(prev.y + prev.h, next.y + next.h);
  return { x: nx0, y: ny0, w: nx1 - nx0, h: ny1 - ny0 };
}

/** Longest side of the dot-sample canvas. The main view stays at the logical size. */
export const OVERVIEW_MAX_SIDE = 256;

export type OverviewRaster = { width: number; height: number; scale: number };

/**
 * Internal size of the overview canvas.
 * The scale never enlarges, so a canvas that already fits in 256×256 stays as it is.
 * A wider or taller canvas keeps its aspect ratio and lands on at most 256 on both sides.
 */
export function overviewRasterSize(logicalWidth: number, logicalHeight: number): OverviewRaster {
  const width = Math.max(1, Number.isFinite(logicalWidth) ? logicalWidth : 1);
  const height = Math.max(1, Number.isFinite(logicalHeight) ? logicalHeight : 1);
  const scale = Math.min(1, OVERVIEW_MAX_SIDE / width, OVERVIEW_MAX_SIDE / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale,
  };
}

/**
 * Overview pixels touched by a logical rectangle.
 * One logical cell can share an overview pixel with its neighbors, so the result is the covering pixels, clipped to the buffer.
 * Returns null when the rectangle misses the overview.
 */
export function overviewDirtyRect(
  rect: PixelDirtyRect,
  logicalWidth: number,
  logicalHeight: number,
  overviewWidth: number,
  overviewHeight: number,
): PixelDirtyRect | null {
  if (logicalWidth < 1 || logicalHeight < 1 || overviewWidth < 1 || overviewHeight < 1) return null;
  if (rect.w < 1 || rect.h < 1) return null;
  const x0 = Math.max(0, Math.floor((rect.x * overviewWidth) / logicalWidth));
  const y0 = Math.max(0, Math.floor((rect.y * overviewHeight) / logicalHeight));
  const x1 = Math.min(overviewWidth, Math.ceil(((rect.x + rect.w) * overviewWidth) / logicalWidth));
  const y1 = Math.min(overviewHeight, Math.ceil(((rect.y + rect.h) * overviewHeight) / logicalHeight));
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * Logical cells that must be reread to recompute an overview rectangle.
 * The box covers every cell that maps into those overview pixels, not only the cell that was just painted.
 */
export function overviewSourceRect(
  overviewRect: PixelDirtyRect,
  logicalWidth: number,
  logicalHeight: number,
  overviewWidth: number,
  overviewHeight: number,
): PixelDirtyRect | null {
  if (logicalWidth < 1 || logicalHeight < 1 || overviewWidth < 1 || overviewHeight < 1) return null;
  if (overviewRect.w < 1 || overviewRect.h < 1) return null;
  const x0 = Math.max(0, Math.floor((overviewRect.x * logicalWidth) / overviewWidth));
  const y0 = Math.max(0, Math.floor((overviewRect.y * logicalHeight) / overviewHeight));
  const x1 = Math.min(logicalWidth, Math.ceil(((overviewRect.x + overviewRect.w) * logicalWidth) / overviewWidth));
  const y1 = Math.min(logicalHeight, Math.ceil(((overviewRect.y + overviewRect.h) * logicalHeight) / overviewHeight));
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Logical cell copied into overview pixel `(overviewX, overviewY)`. */
export function overviewSampleCell(
  overviewX: number,
  overviewY: number,
  logicalWidth: number,
  logicalHeight: number,
  overviewWidth: number,
  overviewHeight: number,
): { x: number; y: number } | null {
  if (logicalWidth < 1 || logicalHeight < 1 || overviewWidth < 1 || overviewHeight < 1) return null;
  if (overviewX < 0 || overviewY < 0 || overviewX >= overviewWidth || overviewY >= overviewHeight) return null;
  return {
    x: Math.min(logicalWidth - 1, Math.floor(((overviewX + 0.5) * logicalWidth) / overviewWidth)),
    y: Math.min(logicalHeight - 1, Math.floor(((overviewY + 0.5) * logicalHeight) / overviewHeight)),
  };
}

/**
 * Keep a sized buffer while its width and height stay the same.
 * A different size returns a new buffer and drops the caller’s previous reference.
 * The two canvases pass separate holders, so a shared size still stays two objects.
 */
export function reuseSizedBuffer<T extends { width: number; height: number }>(
  current: T | null,
  width: number,
  height: number,
  create: (width: number, height: number) => T,
): { buffer: T; created: boolean } {
  if (current && current.width === width && current.height === height) return { buffer: current, created: false };
  return { buffer: create(width, height), created: true };
}

/**
 * Write the overview picture into `target`.
 * The target must already be the overview size. Every pixel is overwritten.
 * A matching logical size is copied straight in. A larger picture is nearest-neighbor sampled.
 * No intermediate RGBA buffer is allocated.
 */
export function writeOverviewPixels(
  src: Uint8ClampedArray,
  logicalWidth: number,
  logicalHeight: number,
  target: Uint8ClampedArray,
): boolean {
  if (logicalWidth < 1 || logicalHeight < 1 || src.length !== logicalWidth * logicalHeight * 4) return false;
  const raster = overviewRasterSize(logicalWidth, logicalHeight);
  if (target.length !== raster.width * raster.height * 4) return false;
  if (raster.width === logicalWidth && raster.height === logicalHeight) {
    target.set(src);
    return true;
  }
  for (let oy = 0; oy < raster.height; oy += 1) {
    for (let ox = 0; ox < raster.width; ox += 1) {
      const sample = overviewSampleCell(ox, oy, logicalWidth, logicalHeight, raster.width, raster.height);
      const to = (oy * raster.width + ox) * 4;
      const from = sample ? (sample.y * logicalWidth + sample.x) * 4 : -1;
      target[to] = from < 0 ? 0 : src[from] ?? 0;
      target[to + 1] = from < 0 ? 0 : src[from + 1] ?? 0;
      target[to + 2] = from < 0 ? 0 : src[from + 2] ?? 0;
      target[to + 3] = from < 0 ? 0 : src[from + 3] ?? 0;
    }
  }
  return true;
}

/**
 * Nearest overview pixels for one rectangle.
 * `block` is the logical RGBA of `blockRect` only. A sample that falls outside that block is left clear.
 * The result has `overviewRect.w * overviewRect.h * 4` bytes and does not alias `block`.
 */
export function sampleOverviewBlock(
  block: Uint8ClampedArray,
  blockRect: PixelDirtyRect,
  logicalWidth: number,
  logicalHeight: number,
  overviewRect: PixelDirtyRect,
  overviewWidth: number,
  overviewHeight: number,
): Uint8ClampedArray | null {
  if (logicalWidth < 1 || logicalHeight < 1 || overviewWidth < 1 || overviewHeight < 1) return null;
  if (blockRect.w < 1 || blockRect.h < 1 || overviewRect.w < 1 || overviewRect.h < 1) return null;
  if (block.length !== blockRect.w * blockRect.h * 4) return null;
  const out = new Uint8ClampedArray(overviewRect.w * overviewRect.h * 4);
  for (let oy = 0; oy < overviewRect.h; oy += 1) {
    for (let ox = 0; ox < overviewRect.w; ox += 1) {
      const sample = overviewSampleCell(overviewRect.x + ox, overviewRect.y + oy, logicalWidth, logicalHeight, overviewWidth, overviewHeight);
      if (!sample) continue;
      const sx = sample.x - blockRect.x;
      const sy = sample.y - blockRect.y;
      if (sx < 0 || sy < 0 || sx >= blockRect.w || sy >= blockRect.h) continue;
      const from = (sy * blockRect.w + sx) * 4;
      const to = (oy * overviewRect.w + ox) * 4;
      out[to] = block[from] ?? 0;
      out[to + 1] = block[from + 1] ?? 0;
      out[to + 2] = block[from + 2] ?? 0;
      out[to + 3] = block[from + 3] ?? 0;
    }
  }
  return out;
}

/**
 * Whole logical picture reduced to the overview buffer.
 * Returns null when `src` is not exactly the logical size.
 * A canvas that already fits is copied unchanged.
 */
export function scaleOverviewPixels(src: Uint8ClampedArray, logicalWidth: number, logicalHeight: number): Uint8ClampedArray | null {
  if (logicalWidth < 1 || logicalHeight < 1 || src.length !== logicalWidth * logicalHeight * 4) return null;
  const raster = overviewRasterSize(logicalWidth, logicalHeight);
  const out = new Uint8ClampedArray(raster.width * raster.height * 4);
  if (!writeOverviewPixels(src, logicalWidth, logicalHeight, out)) return null;
  return out;
}

function copyRectRows(src: Uint8ClampedArray, canvasW: number, x0: number, y0: number, rw: number, rh: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rw * rh * 4);
  const rowBytes = rw * 4;
  for (let row = 0; row < rh; row += 1) {
    const from = ((y0 + row) * canvasW + x0) * 4;
    out.set(src.subarray(from, from + rowBytes), row * rowBytes);
  }
  return out;
}

function blendCanvasRect(
  dst: Uint8ClampedArray,
  src: Uint8ClampedArray,
  canvasW: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  opacity: number,
): void {
  if (clampLayerOpacity(opacity) <= 0) return;
  blendPixelOverOpacity(dst, copyRectRows(src, canvasW, x0, y0, rw, rh), opacity);
}

function blendPlaneRect(
  dst: Uint8ClampedArray,
  plane: ImagePlane,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  opacity: number,
): void {
  if (clampLayerOpacity(opacity) <= 0) return;
  if (plane.width < 1 || plane.height < 1 || plane.pixels.length < plane.width * plane.height * 4) return;
  const cropped = new Uint8ClampedArray(rw * rh * 4);
  const yStart = Math.max(y0, plane.y);
  const yEnd = Math.min(y0 + rh, plane.y + plane.height);
  const xStart = Math.max(x0, plane.x);
  const xEnd = Math.min(x0 + rw, plane.x + plane.width);
  for (let cy = yStart; cy < yEnd; cy += 1) {
    const sy = cy - plane.y;
    const dy = cy - y0;
    for (let cx = xStart; cx < xEnd; cx += 1) {
      const sx = cx - plane.x;
      const dx = cx - x0;
      const from = (sy * plane.width + sx) * 4;
      const to = (dy * rw + dx) * 4;
      cropped[to] = plane.pixels[from] ?? 0;
      cropped[to + 1] = plane.pixels[from + 1] ?? 0;
      cropped[to + 2] = plane.pixels[from + 2] ?? 0;
      cropped[to + 3] = plane.pixels[from + 3] ?? 0;
    }
  }
  blendPixelOverOpacity(dst, cropped, opacity);
}

/**
 * The same picture as `compositePixelLayers`, limited to one logical rectangle.
 * A single opaque pixel layer is copied raw, including clear-cell RGB, matching `singleOpaquePixelBuffer`.
 * Every other stack is blended with `blendPixelOverOpacity` onto an empty rectangle.
 * Image planes are sampled only inside the rectangle. The layer buffers are not changed.
 * Returns null when the rectangle misses the canvas.
 */
export function compositePixelRect(
  layers: readonly {
    id?: string;
    visible: boolean;
    pixels: Uint8ClampedArray;
    opacity?: number;
    kind?: PixelLayerKind;
    x?: number;
    y?: number;
    imgW?: number;
    imgH?: number;
  }[],
  width: number,
  height: number,
  rect: PixelDirtyRect,
  active?: { id: string; pixels: Uint8ClampedArray } | null,
  options?: { guides?: boolean },
): (PixelDirtyRect & { pixels: Uint8ClampedArray }) | null {
  const canvasW = Math.max(0, width);
  const canvasH = Math.max(0, height);
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(canvasW, Math.ceil(rect.x + rect.w));
  const y1 = Math.min(canvasH, Math.ceil(rect.y + rect.h));
  const rw = x1 - x0;
  const rh = y1 - y0;
  if (rw < 1 || rh < 1) return null;
  const guides = options?.guides !== false;
  const direct = singleOpaquePixelBuffer(layers, canvasW, canvasH, active, guides);
  if (direct) return { x: x0, y: y0, w: rw, h: rh, pixels: copyRectRows(direct, canvasW, x0, y0, rw, rh) };
  const out = createPixels(rw, rh);
  const need = canvasW * canvasH * 4;
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const layer = layers[index];
    if (!layer?.visible) continue;
    const image = layer.kind === "image";
    if (image && !guides) continue;
    if (clampLayerOpacity(layer.opacity ?? 100) <= 0) continue;
    if (image) {
      const planeW = layer.imgW ?? 0;
      const planeH = layer.imgH ?? 0;
      blendPlaneRect(out, { x: layer.x ?? 0, y: layer.y ?? 0, width: planeW, height: planeH, pixels: layer.pixels }, x0, y0, rw, rh, layer.opacity ?? 100);
      continue;
    }
    const src = active && layer.id != null && layer.id === active.id ? active.pixels : layer.pixels;
    if (src.length < need) continue;
    blendCanvasRect(out, src, canvasW, x0, y0, rw, rh, layer.opacity ?? 100);
  }
  return { x: x0, y: y0, w: rw, h: rh, pixels: out };
}

/**
 * Merge the upper layer onto the lower one, then the caller deletes the upper layer.
 * A hidden layer does not contribute, so the result matches the two-layer picture.
 * When both are hidden, both buffers are still blended and the result stays hidden, so the pixels are not thrown away.
 */
export function mergeVisiblePair(
  upper: Uint8ClampedArray,
  upperVisible: boolean,
  lower: Uint8ClampedArray,
  lowerVisible: boolean,
): { pixels: Uint8ClampedArray; visible: boolean } {
  if (!upperVisible && !lowerVisible) {
    const pixels = new Uint8ClampedArray(lower);
    blendPixelOver(pixels, upper);
    return { pixels, visible: false };
  }
  const pixels = new Uint8ClampedArray(lower.length);
  if (lowerVisible) pixels.set(lower);
  if (upperVisible) blendPixelOver(pixels, upper);
  return { pixels, visible: true };
}

/** Copy the upper buffer onto the lower one. Visibility is ignored and neither input buffer is changed. */
export function stampLayerPixels(lower: Uint8ClampedArray, upper: Uint8ClampedArray): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(lower);
  blendPixelOver(pixels, upper);
  return pixels;
}

/** The tight box around every opaque pixel in any buffer. A stack of clear layers has no trim. */
export function unionOpaqueBounds(buffers: readonly Uint8ClampedArray[], span: PixelSpan): TrimBounds | null {
  const { width, height } = gridOf(span);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (const data of buffers) {
    const box = opaquePixelBounds(data, span);
    if (!box) continue;
    if (box.x < minX) minX = box.x;
    if (box.y < minY) minY = box.y;
    if (box.x + box.w - 1 > maxX) maxX = box.x + box.w - 1;
    if (box.y + box.h - 1 > maxY) maxY = box.y + box.h - 1;
  }
  if (maxX < 0 || maxY < 0) return null;
  return {
    x: minX,
    y: minY,
    w: maxX - minX + 1,
    h: maxY - minY + 1,
    left: minX,
    right: width - maxX - 1,
    top: minY,
    bottom: height - maxY - 1,
  };
}

/**
 * Move a layer to a gap in the front-to-back list.
 * `gap` is the index before removal: 0 is above the first row, `length` is below the last.
 * The same order returns null. Buffers are not copied or merged.
 */
export function moveLayerIndex<T>(layers: readonly T[], from: number, gap: number): T[] | null {
  if (from < 0 || from >= layers.length) return null;
  if (gap < 0 || gap > layers.length) return null;
  if (gap === from || gap === from + 1) return null;
  const next = layers.slice();
  const [item] = next.splice(from, 1);
  if (item === undefined) return null;
  const dest = from < gap ? gap - 1 : gap;
  next.splice(dest, 0, item);
  return next;
}

/**
 * A new layer directly under the source. Front stays index 0.
 * Pixels, the off-canvas rest, and markers are copied. The source row is not changed.
 */
export function duplicateLayerBelow<
  T extends {
    id: string;
    pixels: Uint8ClampedArray;
    rest?: { x: number; y: number; width: number; height: number; pixels: Uint8ClampedArray } | null;
    picks?: readonly object[] | undefined;
  },
>(layers: readonly T[], sourceId: string, nextId: string): { layers: T[]; id: string } | null {
  const index = layers.findIndex((layer) => layer.id === sourceId);
  const source = layers[index];
  if (!source || !nextId || layers.some((layer) => layer.id === nextId)) return null;
  const copy = {
    ...source,
    id: nextId,
    pixels: new Uint8ClampedArray(source.pixels),
    png: "",
    restPng: "",
    rest: source.rest ? { ...source.rest, pixels: new Uint8ClampedArray(source.rest.pixels) } : (source.rest ?? null),
    picks: source.picks ? source.picks.map((marker) => structuredClone(marker)) : source.picks,
  } as T;
  const next = layers.slice();
  next.splice(index + 1, 0, copy);
  return { layers: next, id: nextId };
}

/** Pixel art, or a reference image that is never part of a finished export. */
export type PixelLayerKind = "pixel" | "image";

/** Display opacity. 100 is unchanged. The value is a percent, not a pixel alpha. */
export function clampLayerOpacity(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function isImageLayer(layer: { kind?: string } | null | undefined): boolean {
  return layer?.kind === "image";
}

/**
 * Source-over with a layer opacity. The source buffer is not changed.
 * 100 uses the same blend as a layer with no opacity of its own. 0 leaves the destination.
 */
export function blendPixelOverOpacity(dst: Uint8ClampedArray, src: Uint8ClampedArray, opacity: number): void {
  const pct = clampLayerOpacity(opacity);
  if (pct <= 0) return;
  if (pct >= 100) {
    blendPixelOver(dst, src);
    return;
  }
  const scale = pct / 100;
  const cells = Math.min(Math.floor(dst.length / 4), Math.floor(src.length / 4));
  for (let index = 0; index < cells; index += 1) {
    const at = index * 4;
    const sa0 = src[at + 3] ?? 0;
    if (sa0 <= 0) continue;
    const sa = Math.round(sa0 * scale);
    if (sa <= 0) continue;
    const da = dst[at + 3] ?? 0;
    if (sa >= 255 || da <= 0) {
      dst[at] = src[at] ?? 0;
      dst[at + 1] = src[at + 1] ?? 0;
      dst[at + 2] = src[at + 2] ?? 0;
      dst[at + 3] = sa;
      continue;
    }
    const s = sa / 255;
    const d = da / 255;
    const outA = s + d * (1 - s);
    const keep = d * (1 - s);
    dst[at] = Math.round(((src[at] ?? 0) * s + (dst[at] ?? 0) * keep) / outA);
    dst[at + 1] = Math.round(((src[at + 1] ?? 0) * s + (dst[at + 1] ?? 0) * keep) / outA);
    dst[at + 2] = Math.round(((src[at + 2] ?? 0) * s + (dst[at + 2] ?? 0) * keep) / outA);
    dst[at + 3] = Math.round(outA * 255);
  }
}

/** A reference image in its own pixel grid. `x` and `y` are the canvas cell of the buffer's top-left. */
export type ImagePlane = {
  x: number;
  y: number;
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
};

/** The part of a reference image that sits on the canvas. Cells outside the plane stay clear. The plane is not changed. */
export function projectImagePlane(plane: ImagePlane, canvasW: number, canvasH: number): Uint8ClampedArray {
  const out = createPixels(Math.max(0, canvasW), Math.max(0, canvasH));
  if (plane.width < 1 || plane.height < 1 || canvasW < 1 || canvasH < 1) return out;
  if (plane.pixels.length < plane.width * plane.height * 4) return out;
  const x0 = Math.max(0, plane.x);
  const y0 = Math.max(0, plane.y);
  const x1 = Math.min(canvasW, plane.x + plane.width);
  const y1 = Math.min(canvasH, plane.y + plane.height);
  for (let y = y0; y < y1; y += 1) {
    const sy = y - plane.y;
    for (let x = x0; x < x1; x += 1) {
      const sx = x - plane.x;
      const from = (sy * plane.width + sx) * 4;
      const to = (y * canvasW + x) * 4;
      out[to] = plane.pixels[from] ?? 0;
      out[to + 1] = plane.pixels[from + 1] ?? 0;
      out[to + 2] = plane.pixels[from + 2] ?? 0;
      out[to + 3] = plane.pixels[from + 3] ?? 0;
    }
  }
  return out;
}

function coverImagePlane(plane: ImagePlane, minX: number, minY: number, maxX: number, maxY: number): ImagePlane {
  const x = Math.min(plane.x, minX);
  const y = Math.min(plane.y, minY);
  const right = Math.max(plane.x + plane.width - 1, maxX);
  const bottom = Math.max(plane.y + plane.height - 1, maxY);
  const width = right - x + 1;
  const height = bottom - y + 1;
  if (width > 8192 || height > 8192) return plane;
  if (x === plane.x && y === plane.y && width === plane.width && height === plane.height) return plane;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < plane.height; row += 1) {
    const src = row * plane.width * 4;
    const dest = ((row + (plane.y - y)) * width + (plane.x - x)) * 4;
    pixels.set(plane.pixels.subarray(src, src + plane.width * 4), dest);
  }
  return { x, y, width, height, pixels };
}

/** Square guide brush. Size 1 paints the cell. Larger sizes stay centered on it and clipped to the canvas and selection. */
export const GUIDE_PEN_SIZES = [1, 2, 3, 4, 6, 8] as const;
export type GuidePenSize = (typeof GUIDE_PEN_SIZES)[number];

export function isGuidePenSize(value: number): value is GuidePenSize {
  return (GUIDE_PEN_SIZES as readonly number[]).includes(value);
}

export function stampGuideBrush(
  plane: ImagePlane,
  canvasX: number,
  canvasY: number,
  color: PixelColor,
  size: number,
  canvasW: number,
  canvasH: number,
  selection: PixelSelection | null = null,
): ImagePlane {
  const brush = Math.max(1, Math.min(16, Math.round(size) || 1));
  const originX = canvasX - Math.floor((brush - 1) / 2);
  const originY = canvasY - Math.floor((brush - 1) / 2);
  const cells: { x: number; y: number }[] = [];
  let minX = 0;
  let minY = 0;
  let maxX = 0;
  let maxY = 0;
  for (let dy = 0; dy < brush; dy += 1) {
    for (let dx = 0; dx < brush; dx += 1) {
      const x = originX + dx;
      const y = originY + dy;
      if (x < 0 || y < 0 || x >= canvasW || y >= canvasH) continue;
      if (selection && !selectionHas(selection, x, y, { width: canvasW, height: canvasH })) continue;
      if (cells.length === 0) {
        minX = x;
        minY = y;
        maxX = x;
        maxY = y;
      } else {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
      cells.push({ x, y });
    }
  }
  if (cells.length === 0) return plane;
  const next = coverImagePlane(plane, minX, minY, maxX, maxY);
  if (next.width < 1 || next.height < 1) return plane;
  for (const cell of cells) {
    const lx = cell.x - next.x;
    const ly = cell.y - next.y;
    if (lx < 0 || ly < 0 || lx >= next.width || ly >= next.height) continue;
    const at = (ly * next.width + lx) * 4;
    next.pixels[at] = color.r;
    next.pixels[at + 1] = color.g;
    next.pixels[at + 2] = color.b;
    next.pixels[at + 3] = color.a;
  }
  return next;
}

/** Write canvas cells that changed. Pixels outside the canvas stay where they are. */
export function commitCanvasDiff(plane: ImagePlane, before: Uint8ClampedArray, after: Uint8ClampedArray, canvasW: number, canvasH: number): ImagePlane {
  if (canvasW < 1 || canvasH < 1 || before.length < canvasW * canvasH * 4 || after.length < canvasW * canvasH * 4) return plane;
  const changes: { x: number; y: number }[] = [];
  let minX = plane.x;
  let minY = plane.y;
  let maxX = plane.x + plane.width - 1;
  let maxY = plane.y + plane.height - 1;
  for (let y = 0; y < canvasH; y += 1) {
    for (let x = 0; x < canvasW; x += 1) {
      const at = (y * canvasW + x) * 4;
      if (before[at] === after[at] && before[at + 1] === after[at + 1] && before[at + 2] === after[at + 2] && before[at + 3] === after[at + 3]) continue;
      changes.push({ x, y });
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (changes.length === 0) return plane;
  const next = coverImagePlane(plane, minX, minY, maxX, maxY);
  for (const cell of changes) {
    const lx = cell.x - next.x;
    const ly = cell.y - next.y;
    if (lx < 0 || ly < 0 || lx >= next.width || ly >= next.height) continue;
    const from = (cell.y * canvasW + cell.x) * 4;
    const to = (ly * next.width + lx) * 4;
    next.pixels[to] = after[from] ?? 0;
    next.pixels[to + 1] = after[from + 1] ?? 0;
    next.pixels[to + 2] = after[from + 2] ?? 0;
    next.pixels[to + 3] = after[from + 3] ?? 0;
  }
  return next;
}

export function selectionCoversCanvas(selection: PixelSelection | null, width: number, height: number): boolean {
  if (!selection || width < 1 || height < 1) return false;
  if (selection.kind === "rect") {
    const rect = selection.rect;
    return rect.x <= 0 && rect.y <= 0 && rect.x + rect.w >= width && rect.y + rect.h >= height;
  }
  if (selection.mask.length < width * height) return false;
  for (let index = 0; index < width * height; index += 1) {
    if (selection.mask[index] !== 1) return false;
  }
  return true;
}

/**
 * Move a canvas selection inside a reference image.
 * A selection of the whole canvas slides the plane, including the part that is off the canvas.
 * A smaller selection lifts only those canvas cells. The rest of the plane stays put.
 */
export function moveImageSelection(
  plane: ImagePlane,
  selection: PixelSelection,
  dx: number,
  dy: number,
  canvasW: number,
  canvasH: number,
): { plane: ImagePlane; selection: PixelSelection | null } {
  if (dx === 0 && dy === 0) return { plane, selection };
  if (selectionCoversCanvas(selection, canvasW, canvasH)) {
    return { plane: { ...plane, x: plane.x + dx, y: plane.y + dy }, selection };
  }
  const before = projectImagePlane(plane, canvasW, canvasH);
  const after = new Uint8ClampedArray(before);
  const next = moveSelectionPixels(after, { width: canvasW, height: canvasH }, selection, dx, dy, "rgba");
  return { plane: commitCanvasDiff(plane, before, after, canvasW, canvasH), selection: next };
}

/**
 * The pixel layer's whole picture. `rest` holds pixels that sit outside the canvas.
 * A null rest means the canvas buffer is the entire layer. The inputs are not changed.
 * Canvas pixels replace the overlapping part of rest, so a later edit is kept.
 */
export function pixelLayerPlane(canvas: Uint8ClampedArray, canvasW: number, canvasH: number, rest: ImagePlane | null): ImagePlane {
  const width = Math.max(0, Math.round(canvasW));
  const height = Math.max(0, Math.round(canvasH));
  if (width < 1 || height < 1 || canvas.length < width * height * 4) {
    return { x: 0, y: 0, width, height, pixels: createPixels(width, height) };
  }
  if (!rest || rest.width < 1 || rest.height < 1 || rest.pixels.length < rest.width * rest.height * 4) {
    return { x: 0, y: 0, width, height, pixels: new Uint8ClampedArray(canvas) };
  }
  const before = projectImagePlane(rest, width, height);
  return commitCanvasDiff(
    { x: rest.x, y: rest.y, width: rest.width, height: rest.height, pixels: new Uint8ClampedArray(rest.pixels) },
    before,
    canvas,
    width,
    height,
  );
}

function planeFillsCanvas(plane: ImagePlane, canvasW: number, canvasH: number): boolean {
  return plane.x === 0 && plane.y === 0 && plane.width === canvasW && plane.height === canvasH && plane.pixels.length >= canvasW * canvasH * 4;
}

/**
 * Slide a content plane by whole pixels. Bytes are copied into place, never resampled.
 * The returned canvas is the part that lands on the grid. The rest is everything else, or null when nothing sticks out.
 */
export function shiftContentPlane(plane: ImagePlane, dx: number, dy: number, canvasW: number, canvasH: number): { pixels: Uint8ClampedArray; rest: ImagePlane | null } {
  const width = Math.max(0, Math.round(canvasW));
  const height = Math.max(0, Math.round(canvasH));
  const shifted: ImagePlane = {
    x: plane.x + Math.round(dx),
    y: plane.y + Math.round(dy),
    width: plane.width,
    height: plane.height,
    pixels: plane.pixels,
  };
  if (planeFillsCanvas(shifted, width, height)) return { pixels: new Uint8ClampedArray(shifted.pixels), rest: null };
  return { pixels: projectImagePlane(shifted, width, height), rest: shifted };
}

/** Move a pixel layer's stored picture when the canvas is resized or trimmed. `ox` and `oy` match the anchor shift used for image layers. */
export function rebasePixelRest(
  canvas: Uint8ClampedArray,
  oldW: number,
  oldH: number,
  rest: ImagePlane,
  newW: number,
  newH: number,
  ox: number,
  oy: number,
): { pixels: Uint8ClampedArray; rest: ImagePlane | null } {
  const plane = pixelLayerPlane(canvas, oldW, oldH, rest);
  return shiftContentPlane(plane, ox, oy, newW, newH);
}

function pngPaeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft;
  const leftDelta = Math.abs(estimate - left);
  const upDelta = Math.abs(estimate - up);
  const upLeftDelta = Math.abs(estimate - upLeft);
  if (leftDelta <= upDelta && leftDelta <= upLeftDelta) return left;
  if (upDelta <= upLeftDelta) return up;
  return upLeft;
}

/** Decode an 8-bit RGBA PNG, including RGB stored in clear pixels. Other PNG kinds return null. */
export async function decodeRgbaPng(bytes: Uint8Array): Promise<{ width: number; height: number; rgba: Uint8ClampedArray } | null> {
  if (bytes.length < 8 || typeof DecompressionStream === "undefined") return null;
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let index = 0; index < signature.length; index += 1) {
    if (bytes[index] !== signature[index]) return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  let depth = 0;
  let color = 0;
  const parts: Uint8Array[] = [];
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    if (offset + 12 + length > bytes.length) return null;
    const type = String.fromCharCode(bytes[offset + 4] ?? 0, bytes[offset + 5] ?? 0, bytes[offset + 6] ?? 0, bytes[offset + 7] ?? 0);
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR" && data.length >= 13) {
      const header = new DataView(data.buffer, data.byteOffset, data.byteLength);
      width = header.getUint32(0);
      height = header.getUint32(4);
      depth = data[8] ?? 0;
      color = data[9] ?? 0;
      if ((data[10] ?? 1) !== 0 || (data[11] ?? 1) !== 0 || (data[12] ?? 1) !== 0) return null;
    } else if (type === "IDAT") parts.push(data);
    else if (type === "IEND") break;
    offset += 12 + length;
  }
  if (depth !== 8 || color !== 6 || width < 1 || height < 1 || width > 8192 || height > 8192) return null;
  const idat = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let cursor = 0;
  for (const part of parts) {
    idat.set(part, cursor);
    cursor += part.length;
  }
  let raw: Uint8Array;
  try {
    const stream = new DecompressionStream("deflate");
    raw = new Uint8Array(await new Response(new Blob([idat]).stream().pipeThrough(stream)).arrayBuffer());
  } catch {
    return null;
  }
  const stride = width * 4;
  if (raw.length < (stride + 1) * height) return null;
  const rgba = new Uint8ClampedArray(stride * height);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)] ?? 255;
    const row = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const out = new Uint8Array(stride);
    if (filter === 0) out.set(row);
    else if (filter === 1) {
      for (let index = 0; index < stride; index += 1) out[index] = ((row[index] ?? 0) + (index >= 4 ? (out[index - 4] ?? 0) : 0)) & 255;
    } else if (filter === 2) {
      for (let index = 0; index < stride; index += 1) out[index] = ((row[index] ?? 0) + (prev[index] ?? 0)) & 255;
    } else if (filter === 3) {
      for (let index = 0; index < stride; index += 1) {
        const left = index >= 4 ? (out[index - 4] ?? 0) : 0;
        out[index] = ((row[index] ?? 0) + Math.floor((left + (prev[index] ?? 0)) / 2)) & 255;
      }
    } else if (filter === 4) {
      for (let index = 0; index < stride; index += 1) {
        const left = index >= 4 ? (out[index - 4] ?? 0) : 0;
        const up = prev[index] ?? 0;
        const upLeft = index >= 4 ? (prev[index - 4] ?? 0) : 0;
        out[index] = ((row[index] ?? 0) + pngPaeth(left, up, upLeft)) & 255;
      }
    } else return null;
    rgba.set(out, y * stride);
    prev = out;
  }
  return { width, height, rgba };
}
