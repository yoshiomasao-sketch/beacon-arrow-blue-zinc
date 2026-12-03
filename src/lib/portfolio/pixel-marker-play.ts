import { beginGif } from "./gif-encode.ts";
import { gifDelaysMs, gifFramePlan } from "./gif-record.ts";
import { paintDotDeform } from "./dot-deform.ts";
import { pickMarkersMove, pickShiftOverride, type DotPickMarker } from "./dot-pick.ts";
import { compositePixelLayers, isPixelExportScale, PIXEL_EXPORT_SCALES, scalePixelsNearest, type PixelLayerKind } from "./pixel-board.ts";
import { PURU_GRID } from "./purupuru.ts";

/** One layer as playback sees it. The pixel buffer is only read. */
export type MarkerPlayLayer = {
  id?: string;
  visible: boolean;
  opacity?: number;
  kind?: PixelLayerKind;
  x?: number;
  y?: number;
  imgW?: number;
  imgH?: number;
  pixels: Uint8ClampedArray;
  picks?: readonly DotPickMarker[];
};

/** Marker GIFs keep every 8th frame of the shared 128-frame record, so each sample matches that GIF clock. */
export const MARKER_GIF_FRAMES = 16;

const MARKER_GIF_MAX_EDGE = 8192;
const MARKER_GIF_MAX_PIXELS = 16_777_216;

/**
 * Flatten every visible pixel layer after its own markers move.
 * Image guides are left out. The returned picture is new. Layer buffers stay as they were.
 */
export function compositeMarkerFrame(layers: readonly MarkerPlayLayer[], width: number, height: number, elapsedMs: number): Uint8ClampedArray {
  const shown = layers.map((layer) => {
    if (layer.kind === "image" || !layer.visible) return layer;
    const picks = layer.picks ?? [];
    if (!pickMarkersMove(picks)) return layer;
    const override = pickShiftOverride(picks, elapsedMs, width, height, width, height);
    if (!override) return layer;
    const painted = paintDotDeform(layer.pixels, width, height, width, height, new Float32Array(PURU_GRID * PURU_GRID * 2), PURU_GRID, PURU_GRID, override);
    if (painted.width !== width || painted.height !== height || painted.rgba.length !== width * height * 4) return layer;
    return { ...layer, pixels: painted.rgba };
  });
  return compositePixelLayers(shown, width, height, null, { guides: false });
}

/** Sample times shared with the normal GIF record. Sixteen frames divide that record evenly. */
export function markerGifPlan(): { times: number[]; delays: number[]; recordMs: number } {
  const full = gifFramePlan();
  if (full.count % MARKER_GIF_FRAMES !== 0) throw new Error("marker gif frames do not divide the record");
  const stride = full.count / MARKER_GIF_FRAMES;
  const times = full.times.filter((_, index) => index % stride === 0);
  return { times, delays: gifDelaysMs(times, full.recordMs), recordMs: full.recordMs };
}

/** True when a whole-number export scale stays inside the nearest-neighbor GIF limit. */
export function markerGifScaleFits(width: number, height: number, scale: number): boolean {
  if (!isPixelExportScale(scale) || width < 1 || height < 1) return false;
  const outW = width * scale;
  const outH = height * scale;
  return outW <= MARKER_GIF_MAX_EDGE && outH <= MARKER_GIF_MAX_EDGE && outW * outH <= MARKER_GIF_MAX_PIXELS;
}

/** Largest export scale whose long side stays near the canvas, or the largest scale that still fits. */
export function defaultMarkerGifScale(width: number, height: number): number {
  const fitting = PIXEL_EXPORT_SCALES.filter((scale) => markerGifScaleFits(width, height, scale));
  const modest = fitting.filter((scale) => Math.max(width, height) * scale <= 512);
  return modest[modest.length - 1] ?? fitting[fitting.length - 1] ?? 1;
}

function paintMarkerGifFrame(layers: readonly MarkerPlayLayer[], width: number, height: number, elapsedMs: number, solo: boolean): Uint8ClampedArray {
  const shown = solo ? layers.map((layer) => ({ ...layer, visible: true })) : layers;
  if (solo && shown.length > 0 && shown.every((layer) => layer.kind === "image")) {
    return compositePixelLayers(shown, width, height, null, { guides: true });
  }
  return compositeMarkerFrame(shown, width, height, elapsedMs);
}

/**
 * Sixteen pictures on the shared GIF clock.
 * `solo` writes the given layers even when they are hidden, and does not pull in any layer that was not passed.
 * The grid is not drawn. Layer buffers are not written.
 */
export function markerGifFrames(
  layers: readonly MarkerPlayLayer[],
  width: number,
  height: number,
  solo = false,
): { rgba: Uint8ClampedArray; delay: number; time: number }[] {
  const plan = markerGifPlan();
  return plan.times.map((time, index) => ({
    rgba: paintMarkerGifFrame(layers, width, height, time, solo),
    delay: plan.delays[index] ?? 40,
    time,
  }));
}

/**
 * Nearest-neighbor GIF. Colors are not dithered, so a source dot stays one color.
 * Returns null when the scale cannot be stored. The input layers are not changed.
 */
export async function encodeMarkerGif(input: {
  layers: readonly MarkerPlayLayer[];
  width: number;
  height: number;
  scale: number;
  solo?: boolean;
  onFrame?: (done: number, total: number) => void;
}): Promise<Uint8Array | null> {
  const { width, height, scale } = input;
  if (!markerGifScaleFits(width, height, scale)) return null;
  const plan = markerGifPlan();
  const gif = beginGif(plan.delays[0] ?? 40, { diffuse: false });
  const outW = width * scale;
  const outH = height * scale;
  for (let index = 0; index < plan.times.length; index += 1) {
    input.onFrame?.(index + 1, plan.times.length);
    const rgba = paintMarkerGifFrame(input.layers, width, height, plan.times[index] ?? 0, input.solo === true);
    const scaled = scale === 1 ? rgba : scalePixelsNearest(rgba, width, height, scale);
    if (scaled.length !== outW * outH * 4) return null;
    gif.frame(scaled, outW, outH, plan.delays[index] ?? 40);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return gif.finish();
}

/** `キャンバス_マーカー_2x.gif`, or with a layer name. A taken name gets a trailing number. */
export function markerGifFileName(name: string, scale: number, taken: readonly string[], layerName?: string): string {
  const trimmed = name.trim() || "pixel";
  const dot = trimmed.lastIndexOf(".");
  const stem = (dot > 0 ? trimmed.slice(0, dot) : trimmed).replace(/[\\/:*?"<>|]/g, "").trim() || "pixel";
  const layer = layerName?.trim().replace(/[\\/:*?"<>|]/g, "").trim();
  const mark = `${Math.max(1, Math.round(scale))}x`;
  const label = layer ? `${stem}_${layer}_${mark}` : `${stem}_マーカー_${mark}`;
  const used = new Set(taken);
  const first = `${label}.gif`;
  if (!used.has(first)) return first;
  for (let index = 2; index < 10000; index += 1) {
    const next = `${label}_${index}.gif`;
    if (!used.has(next)) return next;
  }
  return `${label}_${used.size + 2}.gif`;
}
