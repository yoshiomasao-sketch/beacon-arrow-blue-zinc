import { readPixels } from "./db.ts";
import { exportFileName } from "./logic.ts";
import type { ImageMeta } from "./types.ts";

const ready = new Map<string, File>();
const pending = new Map<string, Promise<File | null>>();
const order: string[] = [];
const MAX_READY = 8;
let activeReads = 0;
const waiters: (() => void)[] = [];

function schedule<T>(job: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = () => {
      activeReads += 1;
      job().then(resolve, reject).finally(() => {
        activeReads -= 1;
        waiters.shift()?.();
      });
    };
    if (activeReads < 2) run();
    else waiters.push(run);
  });
}

export const OWN_FILE_DRAG = "application/x-komacho-file";
/** Gallery thumbnail dragged out of the app. The payload is the original file, not the thumb or pen layer. */
export const SHOT_DRAG = "application/x-komacho-shot";

/** A File around the stored original bytes. Does not re-encode or write anything back. */
export function fileFromOriginal(meta: { name: string; mime: string; addedAt: number }, blob: Blob): File {
  return new File([blob], exportFileName(meta.name, meta.mime), {
    type: meta.mime,
    lastModified: meta.addedAt || Date.now(),
  });
}

export type OriginalDragSink = {
  effectAllowed: string;
  setData: (type: string, value: string) => void;
  clearData?: (type?: string) => void;
  items: { add: (file: File) => unknown; clear?: () => void };
  files?: ArrayLike<File>;
};

const NAV_TYPES = ["text/uri-list", "text/html", "URL", "text/x-moz-url"];
const externalUrls = new WeakMap<File, string>();
/** Large data URLs stall the drag. Bigger originals still travel as the image file itself. */
const MAX_EXTERNAL_URL_BYTES = 1_500_000;

/** A self-contained URL another window can open. Blob URLs are not — they become about:blank#blocked. */
export function cachedExternalUrl(file: File): string | null {
  return externalUrls.get(file) ?? null;
}

export async function rememberExternalUrl(file: File): Promise<string | null> {
  const hit = externalUrls.get(file);
  if (hit) return hit;
  if (!file.type.startsWith("image/") || file.size <= 0 || file.size > MAX_EXTERNAL_URL_BYTES) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const size = 0x8000;
  for (let index = 0; index < bytes.length; index += size) {
    binary += String.fromCharCode(...bytes.subarray(index, index + size));
  }
  const url = `data:${file.type};base64,${btoa(binary)}`;
  externalUrls.set(file, url);
  return url;
}

/**
 * Offer the original file to another app.
 * Blob and data addresses are not placed in `text/uri-list`: the other window
 * would navigate, and a blob address becomes about:blank#blocked.
 * DownloadURL still carries a data or http address so a desktop drop can save
 * the original bytes. An image element keeps the bitmap it already has.
 */
export function writeOriginalDrag(sink: OriginalDragSink, id: string, file: File, url?: string): void {
  // clearData can dispatch dragend before this dragstart returns. Callers must
  // ignore that nested end; the epoch moves once the payload is in place.
  ownDragArming += 1;
  try {
    for (const type of NAV_TYPES) {
      try {
        sink.clearData?.(type);
      } catch {
        /* this browser rejects clearing a type that was not set */
      }
    }
    sink.effectAllowed = "all";
    sink.setData(SHOT_DRAG, id);
    sink.setData(OWN_FILE_DRAG, id);
    sink.setData("text/plain", file.name);
    if (url && /^(https?:|data:)/.test(url)) {
      const mime = file.type || "application/octet-stream";
      const name = file.name.replace(/:/g, "_");
      sink.setData("DownloadURL", `${mime}:${name}:${url}`);
    }
    const existing = Array.from(sink.files ?? []);
    const hasBitmap = existing.some((item) => item.size > 0 && item.type.startsWith("image/"));
    if (hasBitmap) return;
    try {
      sink.items.add(file);
    } catch {
      /* the image element is already carrying the bitmap */
    }
  } finally {
    ownDragArming -= 1;
    ownDragEpoch += 1;
  }
}

/** In-app drop of a gallery image before its bytes are cached. No blob address, so the browser does not open about:blank. */
export function writeLibraryDrag(sink: OriginalDragSink, id: string, name: string): void {
  ownDragArming += 1;
  try {
    for (const type of NAV_TYPES) {
      try {
        sink.clearData?.(type);
      } catch {
        /* this browser rejects clearing a type that was not set */
      }
    }
    sink.effectAllowed = "all";
    sink.setData(SHOT_DRAG, id);
    sink.setData(OWN_FILE_DRAG, id);
    sink.setData("text/plain", name);
  } finally {
    ownDragArming -= 1;
    ownDragEpoch += 1;
  }
}

function remember(id: string, file: File): void {
  ready.set(id, file);
  const at = order.indexOf(id);
  if (at >= 0) order.splice(at, 1);
  order.push(id);
  while (order.length > MAX_READY) {
    const stale = order.shift();
    if (stale) ready.delete(stale);
  }
  void rememberExternalUrl(file);
}

export function releaseOriginal(id: string): void {
  ready.delete(id);
  pending.delete(id);
  const at = order.indexOf(id);
  if (at >= 0) order.splice(at, 1);
}

export function releaseAllOriginals(): void {
  ready.clear();
  pending.clear();
  order.length = 0;
}

export function cachedOriginal(id: string): File | null {
  return ready.get(id) ?? null;
}

/** Keep a File for a blob the viewer already loaded, so a drag does not read it again. */
export function offerOriginal(meta: { id: string; name: string; mime: string; addedAt: number }, blob: Blob): File {
  const hit = ready.get(meta.id);
  if (hit) return hit;
  const file = fileFromOriginal(meta, blob);
  remember(meta.id, file);
  pending.delete(meta.id);
  return file;
}

let blankDrag: HTMLCanvasElement | null = null;

/**
 * Native drags report 0,0 once the pointer leaves the window.
 * A release inside the window can still reorder. A release outside only copies the file.
 */
export function dragEndedInside(clientX: number, clientY: number, width: number, height: number): boolean {
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY) || width < 1 || height < 1) return false;
  if (clientX === 0 && clientY === 0) return false;
  return clientX >= 0 && clientY >= 0 && clientX <= width && clientY <= height;
}

/** Hide the browser's default drag ghost so it does not sit on top of the in-page pull. */
export function hideNativeDragImage(transfer: DataTransfer): void {
  if (typeof document === "undefined") return;
  if (!blankDrag) {
    blankDrag = document.createElement("canvas");
    blankDrag.width = 1;
    blankDrag.height = 1;
  }
  try {
    transfer.setDragImage(blankDrag, 0, 0);
  } catch {
    /* the file payload still leaves with the drag */
  }
}

let ownDragDepth = 0;
let ownDragEpoch = 0;
let ownDragArming = 0;
let ownDragOpenEpoch = 0;
let ownDragLiveEpoch = 0;

export function beginOwnFileDrag(): void {
  ownDragDepth += 1;
  ownDragOpenEpoch += 1;
  const epoch = ownDragOpenEpoch;
  // dragstart's clearData can emit dragend on a later microtask, before the
  // pointer has moved. That one must not count as the release.
  setTimeout(() => {
    if (ownDragOpenEpoch === epoch) ownDragLiveEpoch = epoch;
  }, 0);
}

export function endOwnFileDrag(): void {
  ownDragDepth = Math.max(0, ownDragDepth - 1);
}

/** Drops a flag that stayed up after a drag left the window without dragend. */
export function resetOwnFileDrag(): void {
  ownDragDepth = 0;
}

export function ownFileDragActive(): boolean {
  return ownDragDepth > 0;
}

/** False until the dragstart turn has finished. A dragend before that is not the user letting go. */
export function ownFileDragLive(): boolean {
  return ownDragOpenEpoch !== 0 && ownDragLiveEpoch === ownDragOpenEpoch;
}

/** True while dragstart is still writing the payload. A dragend in this window is not the release. */
export function ownFileDragArming(): boolean {
  return ownDragArming > 0;
}

/** Changes after the payload is written, so a dragend from that write cannot reset the live gesture. */
export function ownFileDragEpoch(): number {
  return ownDragEpoch;
}

/** Covers payload setup and listener registration. A dragend in this span is the browser reacting to clearData, not the user letting go. */
export function holdOwnFileDrag<T>(run: () => T): T {
  ownDragArming += 1;
  try {
    return run();
  } finally {
    ownDragArming -= 1;
    ownDragEpoch += 1;
  }
}

/** Builds a File from the stored original. Does not write anything back.
 * Background calls give up when the read queue is already long, so importing stays ahead of thumbnail prefetches.
 */
export function primeOriginal(meta: ImageMeta, urgent = false): Promise<File | null> {
  const hit = ready.get(meta.id);
  if (hit) return Promise.resolve(hit);
  const current = pending.get(meta.id);
  if (current) return current;
  if (!urgent && waiters.length >= 2) return Promise.resolve(null);
  const task = schedule(() => readPixels(meta.id, "original"))
    .then((blob) => {
      pending.delete(meta.id);
      if (!blob) return null;
      const file = fileFromOriginal(meta, blob);
      remember(meta.id, file);
      return file;
    })
    .catch((error: unknown) => {
      pending.delete(meta.id);
      throw error;
    });
  pending.set(meta.id, task);
  return task;
}

export async function downloadOriginal(meta: ImageMeta): Promise<boolean> {
  const file = await primeOriginal(meta);
  if (!file) return false;
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}
