import { layoutPdfSelection, type PdfLayoutOptions, type PortfolioLayout } from "./logic.ts";
import type { ImageMeta } from "./types.ts";

/** Same starting choices as the PDF preview: fit, A4 portrait, 10mm margin, 2mm gap. */
export const PDF_SHEET_DEFAULTS = {
  orientation: "portrait",
  mode: "fit",
  marginMm: 10,
  gapMm: 2,
} as const satisfies Omit<PdfLayoutOptions, "columns">;

const PDF_SHEET_DPI = 150;
const PDF_SHEET_MAX_EDGE = 8192;

/** Pixel scale for a PDF layout drawn as one image, with later pages stacked underneath. */
export function sheetPixelScale(layout: Pick<PortfolioLayout, "pageWidth" | "pageHeight" | "pageCount">, maxEdge = PDF_SHEET_MAX_EDGE): number {
  const pages = Math.max(1, layout.pageCount);
  const longMm = Math.max(layout.pageWidth, layout.pageHeight * pages);
  if (!(longMm > 0)) return 1;
  return Math.min(PDF_SHEET_DPI / 25.4, maxEdge / longMm);
}

/**
 * Canvas height whose bottom margin matches the gap above the first image.
 * Placements stay put. Width is not involved. The height is rounded up so the
 * last row is not clipped by a fractional pixel.
 */
export function trimmedSheetHeight(
  placements: readonly { page: number; y: number; h: number }[],
  pageHeight: number,
  scale: number,
): number {
  if (placements.length === 0 || !(scale > 0) || !(pageHeight > 0)) return 1;
  let contentTop = Infinity;
  let contentBottom = -Infinity;
  for (const place of placements) {
    const top = (place.page * pageHeight + place.y) * scale;
    const bottom = top + place.h * scale;
    if (top < contentTop) contentTop = top;
    if (bottom > contentBottom) contentBottom = bottom;
  }
  if (!Number.isFinite(contentTop) || !Number.isFinite(contentBottom)) return 1;
  const margin = Math.max(0, contentTop);
  return Math.max(1, Math.ceil(contentBottom + margin));
}

/** One PNG of every placement. Pages keep the PDF coordinates and stack from top to bottom. */
export async function renderPdfLayoutPng(items: readonly ImageMeta[], options: PdfLayoutOptions): Promise<Blob> {
  const { readPixels } = await import("./db.ts");
  const layout = layoutPdfSelection([...items], options);
  if (layout.placements.length === 0) throw new Error("empty");
  const scale = sheetPixelScale(layout);
  const pageH = layout.pageHeight;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(layout.pageWidth * scale));
  canvas.height = trimmedSheetHeight(layout.placements, pageH, scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const bitmaps = new Map<string, ImageBitmap>();
  try {
    for (const place of layout.placements) {
      if (bitmaps.has(place.id)) continue;
      const item = items.find((entry) => entry.id === place.id);
      if (!item) throw new Error("missing");
      const blob = await readPixels(item.id, "original");
      if (!blob) throw new Error("missing");
      bitmaps.set(place.id, await createImageBitmap(blob, { imageOrientation: "from-image" }));
    }
    for (const place of layout.placements) {
      const bitmap = bitmaps.get(place.id);
      if (!bitmap) throw new Error("missing");
      context.drawImage(bitmap, place.x * scale, (place.page * pageH + place.y) * scale, place.w * scale, place.h * scale);
    }
  } finally {
    for (const bitmap of bitmaps.values()) bitmap.close();
  }
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob((value) => resolve(value), "image/png"));
  if (!png) throw new Error("png");
  return png;
}

let sheetCopying = false;

/** Copies the PDF layout of these images. Does not change the images or the selection. */
export async function copyPdfLayoutSheet(items: readonly ImageMeta[], columns: number): Promise<void> {
  const { notify } = await import("./store.ts");
  if (items.length < 2) {
    notify("コピーできる画像が2枚ありません。選択は変えていません。");
    return;
  }
  if (sheetCopying) return;
  const clip = navigator.clipboard;
  if (!clip || typeof clip.write !== "function" || typeof ClipboardItem === "undefined") {
    notify("この環境では画像をクリップボードにコピーできません。");
    return;
  }
  sheetCopying = true;
  try {
    const png = await renderPdfLayoutPng(items, { ...PDF_SHEET_DEFAULTS, columns });
    await clip.write([new ClipboardItem({ "image/png": png })]);
    notify("選択した画像を1枚の画像としてコピーしました。");
  } catch {
    notify("クリップボードへのコピーに失敗しました。選択は変えていません。");
  } finally {
    sheetCopying = false;
  }
}
