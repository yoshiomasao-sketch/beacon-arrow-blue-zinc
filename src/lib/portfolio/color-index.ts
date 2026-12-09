import { deleteColorMatches, deleteShapeMatches, deleteToneMatches, readColorMatches, readPixels, readShapeMatches, readToneMatches, writeColorMatch, writeShapeMatch, writeToneMatch } from "./db.ts";
import { colorFeatureFromRgba, colorIndexPlan, colorStamp, type ColorFeature, type ColorMatchRow } from "./color-match.ts";
import { SHAPE_COARSE_EDGE, SHAPE_EDGE, SHAPE_FINE_EDGE, downsampleRgba, scaledBox, shapeFeatureFromRgba, shapeGrids, shapeStamp, type ShapeFeature } from "./shape-match.ts";
import { toneField, toneStamp, type ToneField } from "./tone-match.ts";

const SAMPLE_EDGE = 32;
const STEP_MS = 40;

let token = 0;

export type ColorIndexItem = {
  id: string;
  byteSize: number;
  width: number;
  height: number;
  mime: string;
};

/** One image at a time. A newer call cancels the previous queue. */
export function syncColorIndex(items: readonly ColorIndexItem[]): void {
  const run = ++token;
  void pump(run, items);
}

async function sampleRgba(blob: Blob, edge: number): Promise<{ data: Uint8ClampedArray; width: number; height: number } | null> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return null;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, edge / Math.max(1, bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, width, height);
    return { data: ctx.getImageData(0, 0, width, height).data, width, height };
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
}

async function sampleBlob(blob: Blob): Promise<ColorFeature | null> {
  const sample = await sampleRgba(blob, SAMPLE_EDGE);
  return sample ? colorFeatureFromRgba(sample.data, sample.width, sample.height) : null;
}

async function sampleShape(blob: Blob): Promise<ShapeFeature | null> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return null;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(blob);
    const long = Math.max(1, bitmap.width, bitmap.height);
    const standard = long >= SHAPE_EDGE ? await paintBitmap(bitmap, SHAPE_EDGE) : await paintBitmap(bitmap, long);
    if (!standard) return null;
    const feature = shapeFeatureFromRgba(standard.data, standard.width, standard.height);
    const coarseBox = scaledBox(standard.width, standard.height, SHAPE_COARSE_EDGE);
    if (coarseBox) {
      const small = downsampleRgba(standard.data, standard.width, standard.height, coarseBox.width, coarseBox.height);
      feature.coarse = shapeGrids(shapeFeatureFromRgba(small, coarseBox.width, coarseBox.height));
    }
    const fineBox = scaledBox(bitmap.width, bitmap.height, SHAPE_FINE_EDGE);
    if (fineBox) {
      const fine = await paintBitmap(bitmap, SHAPE_FINE_EDGE);
      if (fine) feature.fine = shapeGrids(shapeFeatureFromRgba(fine.data, fine.width, fine.height));
    }
    return feature;
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
}

async function sampleTone(blob: Blob): Promise<ToneField | null> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return null;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0);
    const view = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    return toneField(view.data, bitmap.width, bitmap.height);
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
}

async function paintBitmap(bitmap: ImageBitmap, edge: number): Promise<{ data: Uint8ClampedArray; width: number; height: number } | null> {
  const long = Math.max(1, bitmap.width, bitmap.height);
  if (long < edge) return null;
  const scale = edge / long;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, width, height);
  return { data: ctx.getImageData(0, 0, width, height).data, width, height };
}

async function pump(run: number, items: readonly ColorIndexItem[]): Promise<void> {
  let rows: ColorMatchRow[] = [];
  let shapes: { id: string; stamp: string; status: "ready" | "failed" }[] = [];
  let tones: { id: string; stamp: string; status: "ready" | "failed" }[] = [];
  try {
    rows = await readColorMatches();
    shapes = await readShapeMatches();
    tones = await readToneMatches();
  } catch {
    return;
  }
  if (run !== token) return;
  const images = items.filter((item) => item.mime.startsWith("image/"));
  const stamped = images.map((item) => ({ id: item.id, stamp: colorStamp(item) }));
  const shapeStamped = images.map((item) => ({ id: item.id, stamp: shapeStamp(item) }));
  const toneStamped = images.map((item) => ({ id: item.id, stamp: toneStamp(item) }));
  const colorPlan = colorIndexPlan(stamped, rows);
  const shapePlan = colorIndexPlan(shapeStamped, shapes);
  const tonePlan = colorIndexPlan(toneStamped, tones);
  try {
    await deleteColorMatches(colorPlan.drop);
    await deleteShapeMatches(shapePlan.drop);
    await deleteToneMatches(tonePlan.drop);
  } catch {
    /* the next library change tries again */
  }
  const colorNeed = new Set(colorPlan.analyze);
  const shapeNeed = new Set(shapePlan.analyze);
  const toneNeed = new Set(tonePlan.analyze);
  const todo = [...new Set([...colorPlan.analyze, ...shapePlan.analyze, ...tonePlan.analyze])];
  for (const id of todo) {
    if (run !== token) return;
    const item = images.find((entry) => entry.id === id);
    if (!item) continue;
    const stamp = colorStamp(item);
    const outlineStamp = shapeStamp(item);
    const lightStamp = toneStamp(item);
    let blob: Blob | null = null;
    try {
      blob = await readPixels(id, "thumb");
    } catch {
      blob = null;
    }
    if (run !== token) return;
    if (colorNeed.has(id)) {
      let feature: ColorFeature | null = null;
      try {
        if (blob) feature = await sampleBlob(blob);
      } catch {
        feature = null;
      }
      try {
        await writeColorMatch(feature ? { id, stamp, status: "ready", feature } : { id, stamp, status: "failed", feature: null });
      } catch {
        return;
      }
    }
    if (shapeNeed.has(id)) {
      let feature: ShapeFeature | null = null;
      try {
        if (blob) feature = await sampleShape(blob);
      } catch {
        feature = null;
      }
      if (run !== token) return;
      try {
        await writeShapeMatch(feature ? { id, stamp: outlineStamp, status: "ready", feature } : { id, stamp: outlineStamp, status: "failed", feature: null });
      } catch {
        return;
      }
    }
    if (toneNeed.has(id)) {
      let feature: ToneField | null = null;
      try {
        if (blob) feature = await sampleTone(blob);
      } catch {
        feature = null;
      }
      if (run !== token) return;
      try {
        await writeToneMatch(feature ? { id, stamp: lightStamp, status: "ready", feature } : { id, stamp: lightStamp, status: "failed", feature: null });
      } catch {
        return;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, STEP_MS));
  }
}
