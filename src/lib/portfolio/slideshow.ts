import { justifiedHeight } from "./logic.ts";
import { integerPixelFit } from "./sprite-sheet.ts";

export type SlideshowOrder = "sequence" | "random";

export type SlideshowCursor = {
  deck: number[];
  at: number;
};

/** Still images only, in the gallery order already applied to `items`. */
export function slideshowCandidates<T extends { mime: string }>(items: readonly T[]): T[] {
  return items.filter((item) => item.mime.startsWith("image/"));
}

/** Integer seconds from 1 through 60. Anything else falls back to 5. */
export function clampSlideSeconds(value: number): number {
  if (!Number.isFinite(value)) return 5;
  return Math.min(60, Math.max(1, Math.round(value)));
}

export type PickCount = 1 | 2 | 3 | 4 | 5;

/** Whole counts from 1 through 5. Anything else falls back to 3. */
export function clampPickCount(value: number): PickCount {
  if (!Number.isFinite(value)) return 3;
  const rounded = Math.round(value);
  if (rounded <= 1) return 1;
  if (rounded === 2 || rounded === 3 || rounded === 4 || rounded === 5) return rounded;
  return 3;
}

/**
 * A random sample, in random order, with no repeats.
 * Fewer images than `take` returns every image once.
 */
export function pickRandomIndexes(count: number, take: number, random: () => number = Math.random): number[] {
  const total = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const want = Math.max(0, Math.min(Math.floor(take), total));
  if (want === 0) return [];
  const deck = indexes(total);
  for (let index = total - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = deck[index] ?? index;
    deck[index] = deck[swap] ?? current;
    deck[swap] = current;
  }
  return deck.slice(0, want);
}

export type PickFrame = { x: number; y: number; width: number; height: number };

/**
 * One justified row, the same fit the gallery uses for a full-width row.
 * If that row is taller than the viewport, the whole row shrinks and stays centered.
 */
export function layoutRandomPick(
  aspects: readonly number[],
  viewport: { width: number; height: number },
  gap = 4,
): PickFrame[] {
  const ratios = aspects.map((aspect) => (Number.isFinite(aspect) && aspect > 0 ? aspect : 1));
  const width = Number.isFinite(viewport.width) ? viewport.width : 0;
  const height = Number.isFinite(viewport.height) ? viewport.height : 0;
  const space = Number.isFinite(gap) ? Math.max(0, gap) : 0;
  if (ratios.length === 0 || width <= 0 || height <= 0) return [];
  const full = justifiedHeight(
    ratios.map((aspect) => ({ width: aspect, height: 1 })),
    width,
    space,
  );
  if (!(full > 0)) return [];
  const scale = full > height ? height / full : 1;
  const rowHeight = full * scale;
  const rowGap = space * scale;
  const rowWidth = width * scale;
  let x = (width - rowWidth) / 2;
  const y = (height - rowHeight) / 2;
  return ratios.map((aspect) => {
    const frame = { x, y, width: rowHeight * aspect, height: rowHeight };
    x += frame.width + rowGap;
    return frame;
  });
}

/** Where one random-pick image sits inside its frame. Pixel art stays on a whole-pixel scale. */
export function pickImagePlacement(
  frame: { width: number; height: number },
  imageW: number,
  imageH: number,
  pixel: boolean,
): { x: number; y: number; width: number; height: number } {
  if (!pixel) return { x: 0, y: 0, width: frame.width, height: frame.height };
  const fit = integerPixelFit(frame.width, frame.height, imageW, imageH);
  return { x: fit.x, y: fit.y, width: fit.width, height: fit.height };
}

export function startDeck(count: number, order: SlideshowOrder, random: () => number = Math.random): SlideshowCursor {
  if (count <= 0) return { deck: [], at: 0 };
  if (count === 1 || order === "sequence") return { deck: indexes(count), at: 0 };
  return { deck: shuffleDeck(count, -1, random), at: 0 };
}

/** Next slide. Sequence wraps. Random finishes the deck, then shuffles again without repeating the last image. */
export function advanceDeck(
  cursor: SlideshowCursor,
  count: number,
  order: SlideshowOrder,
  random: () => number = Math.random,
): SlideshowCursor {
  if (count <= 1) return startDeck(count, order, random);
  if (cursor.at + 1 < cursor.deck.length) return { deck: cursor.deck, at: cursor.at + 1 };
  if (order === "sequence") return { deck: cursor.deck.length === count ? cursor.deck : indexes(count), at: 0 };
  const last = cursor.deck[cursor.deck.length - 1] ?? -1;
  return { deck: shuffleDeck(count, last, random), at: 0 };
}

function indexes(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

function shuffleDeck(count: number, avoidFirst: number, random: () => number): number[] {
  const deck = indexes(count);
  for (let index = count - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = deck[index] ?? index;
    deck[index] = deck[swap] ?? current;
    deck[swap] = current;
  }
  if (avoidFirst >= 0 && deck[0] === avoidFirst) {
    const swap = 1 + Math.floor(random() * (count - 1));
    const current = deck[0] ?? 0;
    deck[0] = deck[swap] ?? current;
    deck[swap] = current;
  }
  return deck;
}
