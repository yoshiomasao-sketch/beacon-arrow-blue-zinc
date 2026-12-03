/**
 * 256-color GIF frames. gifenc has no dither, so Floyd–Steinberg is applied here.
 * Semi-transparent pixels are expected to already be composited onto the photo.
 * Only the uncovered margin stays transparent.
 *
 * Dot-only GIFs pass `diffuse: false`. GIF still has one transparent index and no
 * partial alpha: alpha below 8 stays clear, and any higher alpha is stored opaque.
 * Within 256 colors the original RGB is kept. Above that, colors are quantized
 * without spreading the error into neighboring dots, so one source color stays one palette color.
 */

import { GIFEncoder, quantize } from "gifenc/dist/gifenc.esm.js";
import { GIF_COLORS, GIF_DELAY_MS } from "./gif-record.ts";

const ALPHA_CUT = 8;

export type GifIndexOptions = {
  /** Default true. Dot-only GIFs turn this off so one dot color is not scattered. */
  diffuse?: boolean;
};

function packColor(r: number, g: number, b: number): number {
  return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
}

function indexCrispGifFrame(
  source: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): { index: Uint8Array; palette: number[][]; transparent: boolean } {
  const count = width * height;
  let opaque = 0;
  for (let i = 0; i < count; i += 1) if ((source[i * 4 + 3] ?? 0) >= ALPHA_CUT) opaque += 1;
  const transparent = opaque < count;
  const limit = transparent ? GIF_COLORS - 1 : GIF_COLORS;
  const index = new Uint8Array(count);
  if (opaque === 0) return { index, palette: [[0, 0, 0]], transparent };
  const order = new Map<number, number>();
  const unique: number[][] = [];
  let overflow = false;
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    if ((source[offset + 3] ?? 0) < ALPHA_CUT) continue;
    const key = packColor(source[offset] ?? 0, source[offset + 1] ?? 0, source[offset + 2] ?? 0);
    if (order.has(key)) continue;
    if (unique.length === limit) {
      overflow = true;
      break;
    }
    order.set(key, unique.length);
    unique.push([source[offset] ?? 0, source[offset + 1] ?? 0, source[offset + 2] ?? 0]);
  }
  if (!overflow) {
    const palette = transparent ? [[0, 0, 0], ...unique] : unique;
    const base = transparent ? 1 : 0;
    for (let i = 0; i < count; i += 1) {
      const offset = i * 4;
      if ((source[offset + 3] ?? 0) < ALPHA_CUT) continue;
      const key = packColor(source[offset] ?? 0, source[offset + 1] ?? 0, source[offset + 2] ?? 0);
      index[i] = base + (order.get(key) ?? 0);
    }
    return { index, palette, transparent };
  }
  const packed = new Uint8Array(opaque * 4);
  let cursor = 0;
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    if ((source[offset + 3] ?? 0) < ALPHA_CUT) continue;
    packed[cursor] = source[offset] ?? 0;
    packed[cursor + 1] = source[offset + 1] ?? 0;
    packed[cursor + 2] = source[offset + 2] ?? 0;
    packed[cursor + 3] = 255;
    cursor += 4;
  }
  const found = quantize(packed, limit, { format: "rgb565" });
  const palette: number[][] = transparent ? [[0, 0, 0], ...found] : found;
  const first = transparent ? 1 : 0;
  const cache = new Map<number, number>();
  const nearest = (r: number, g: number, b: number) => {
    const key = packColor(r, g, b);
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    let best = first;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let colorIndex = first; colorIndex < palette.length; colorIndex += 1) {
      const color = palette[colorIndex] ?? [0, 0, 0];
      const dr = r - (color[0] ?? 0);
      const dg = g - (color[1] ?? 0);
      const db = b - (color[2] ?? 0);
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = colorIndex;
      }
    }
    cache.set(key, best);
    return best;
  };
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    if ((source[offset + 3] ?? 0) < ALPHA_CUT) continue;
    index[i] = nearest(source[offset] ?? 0, source[offset + 1] ?? 0, source[offset + 2] ?? 0);
  }
  return { index, palette, transparent };
}

export function indexGifFrame(
  source: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options?: GifIndexOptions,
): { index: Uint8Array; palette: number[][]; transparent: boolean } {
  if (options?.diffuse === false) return indexCrispGifFrame(source, width, height);
  const count = width * height;
  const pixels = new Uint8Array(count * 4);
  pixels.set(source.subarray(0, count * 4));
  let opaque = 0;
  for (let i = 0; i < count; i += 1) if ((pixels[i * 4 + 3] ?? 0) >= ALPHA_CUT) opaque += 1;
  const transparent = opaque < count;
  const packed = new Uint8Array(Math.max(4, opaque * 4));
  let cursor = 0;
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    if ((pixels[offset + 3] ?? 0) < ALPHA_CUT) continue;
    packed[cursor] = pixels[offset] ?? 0;
    packed[cursor + 1] = pixels[offset + 1] ?? 0;
    packed[cursor + 2] = pixels[offset + 2] ?? 0;
    packed[cursor + 3] = 255;
    cursor += 4;
  }
  const found = opaque > 0 ? quantize(new Uint8Array(packed.subarray(0, cursor)), transparent ? GIF_COLORS - 1 : GIF_COLORS, { format: "rgb565" }) : [[0, 0, 0]];
  const palette: number[][] = transparent ? [[0, 0, 0], ...found] : found;
  const index = new Uint8Array(count);
  const cache = new Int32Array(65536);
  cache.fill(-1);
  const error = new Float32Array(count * 3);
  const first = transparent ? 1 : 0;
  const nearest = (r: number, g: number, b: number) => {
    const rr = Math.max(0, Math.min(255, Math.round(r)));
    const gg = Math.max(0, Math.min(255, Math.round(g)));
    const bb = Math.max(0, Math.min(255, Math.round(b)));
    const key = ((rr >> 3) << 11) | ((gg >> 2) << 5) | (bb >> 3);
    const cached = cache[key] ?? -1;
    if (cached >= 0) return cached;
    let best = first;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let colorIndex = first; colorIndex < palette.length; colorIndex += 1) {
      const color = palette[colorIndex] ?? [0, 0, 0];
      const dr = rr - (color[0] ?? 0);
      const dg = gg - (color[1] ?? 0);
      const db = bb - (color[2] ?? 0);
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = colorIndex;
      }
    }
    cache[key] = best;
    return best;
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x;
      const offset = pixel * 4;
      if ((pixels[offset + 3] ?? 0) < ALPHA_CUT) {
        index[pixel] = 0;
        continue;
      }
      const slot = pixel * 3;
      const red = (pixels[offset] ?? 0) + (error[slot] ?? 0);
      const green = (pixels[offset + 1] ?? 0) + (error[slot + 1] ?? 0);
      const blue = (pixels[offset + 2] ?? 0) + (error[slot + 2] ?? 0);
      const chosen = nearest(red, green, blue);
      index[pixel] = chosen;
      const color = palette[chosen] ?? [0, 0, 0];
      const errR = red - (color[0] ?? 0);
      const errG = green - (color[1] ?? 0);
      const errB = blue - (color[2] ?? 0);
      const spill = (dx: number, dy: number, weight: number) => {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) return;
        const next = ny * width + nx;
        if ((pixels[next * 4 + 3] ?? 0) < ALPHA_CUT) return;
        const at = next * 3;
        error[at] = (error[at] ?? 0) + errR * weight;
        error[at + 1] = (error[at + 1] ?? 0) + errG * weight;
        error[at + 2] = (error[at + 2] ?? 0) + errB * weight;
      };
      spill(1, 0, 7 / 16);
      spill(-1, 1, 3 / 16);
      spill(0, 1, 5 / 16);
      spill(1, 1, 1 / 16);
    }
  }
  return { index, palette, transparent };
}

export function beginGif(delayMs = GIF_DELAY_MS, options?: GifIndexOptions): {
  frame: (rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, frameDelay?: number) => void;
  finish: () => Uint8Array;
} {
  const gif = GIFEncoder();
  return {
    frame(rgba, width, height, frameDelay = delayMs) {
      const indexed = indexGifFrame(rgba, width, height, options?.diffuse === false ? { diffuse: false } : undefined);
      gif.writeFrame(indexed.index, width, height, {
        palette: indexed.palette,
        delay: frameDelay,
        repeat: 0,
        transparent: indexed.transparent,
        transparentIndex: 0,
      });
    },
    finish() {
      gif.finish();
      return gif.bytes();
    },
  };
}

export function encodeGif(frames: { rgba: Uint8Array | Uint8ClampedArray; width: number; height: number }[], delayMs = GIF_DELAY_MS): Uint8Array {
  const gif = beginGif(delayMs);
  for (const frame of frames) gif.frame(frame.rgba, frame.width, frame.height);
  return gif.finish();
}
