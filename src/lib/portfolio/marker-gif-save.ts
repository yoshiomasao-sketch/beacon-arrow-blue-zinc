/**
 * Where a marker GIF file is written.
 * The picture itself is made elsewhere. This module only chooses a free name and writes bytes.
 */

import { desktopFileExists, desktopJoin, desktopWriteBytes, isDesktopShell, pickDesktopDirectory } from "./desktop-drop.ts";
import { gifSavePicker, isSaveCancel, type GifSaveHandle } from "./gif-save.ts";
import { markerGifFileName } from "./pixel-marker-play.ts";

export type GifDirectoryHandle = {
  getFileHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<{
    createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void>; abort?: () => Promise<void> }>;
  }>;
};

type DirectoryPicker = (options?: { mode?: "read" | "readwrite" }) => Promise<GifDirectoryHandle>;

export function markerDirectoryPicker(): DirectoryPicker | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & { showDirectoryPicker?: DirectoryPicker };
  return typeof host.showDirectoryPicker === "function" ? host.showDirectoryPicker.bind(window) : null;
}

export function markerSaveCancel(error: unknown): boolean {
  return isSaveCancel(error);
}

/** First file name in this folder that is not already there. Existing files are not opened for writing. */
export async function unusedMarkerGifName(
  baseName: string,
  scale: number,
  layerName: string | undefined,
  exists: (name: string) => Promise<boolean>,
): Promise<string> {
  const taken: string[] = [];
  for (let guard = 0; guard < 10000; guard += 1) {
    const name = markerGifFileName(baseName, scale, taken, layerName);
    if (!(await exists(name))) return name;
    if (taken.includes(name)) break;
    taken.push(name);
  }
  throw new Error("gif name");
}

export async function writeGifIntoDirectory(
  dir: GifDirectoryHandle,
  bytes: Uint8Array,
  baseName: string,
  scale: number,
  layerName?: string,
): Promise<string> {
  const name = await unusedMarkerGifName(baseName, scale, layerName, async (fileName) => {
    try {
      await dir.getFileHandle(fileName);
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotFoundError") return false;
      throw error;
    }
  });
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  try {
    await writable.write(new Blob([copy], { type: "image/gif" }));
    await writable.close();
  } catch (error) {
    try {
      await writable.abort?.();
    } catch {
      /* keep the original write error */
    }
    throw error;
  }
  return name;
}

export async function writeGifOnDesktop(
  dir: string,
  bytes: Uint8Array,
  baseName: string,
  scale: number,
  layerName?: string,
): Promise<string> {
  const name = await unusedMarkerGifName(baseName, scale, layerName, (fileName) => desktopFileExists(desktopJoin(dir, fileName)));
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  await desktopWriteBytes(desktopJoin(dir, name), copy);
  return name;
}

export async function writeGifToHandle(handle: GifSaveHandle, bytes: Uint8Array): Promise<void> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const writable = await handle.createWritable();
  try {
    await writable.write(new Blob([copy], { type: "image/gif" }));
    await writable.close();
  } catch (error) {
    try {
      await writable.abort?.();
    } catch {
      /* keep the original write error */
    }
    throw error;
  }
}

export type MarkerGifDestination =
  | { kind: "directory"; ready: Promise<GifDirectoryHandle> }
  | { kind: "desktop"; ready: Promise<string> }
  | { kind: "file"; ready: Promise<GifSaveHandle & { name?: string }>; suggested: string };

/**
 * Start the folder dialog in the same click that asked to export.
 * Encoding waits until this promise settles, so a cancel never writes a file.
 * A normal browser page uses the folder picker, then the desktop shell's dialog,
 * then a file-save dialog when a folder cannot be chosen directly.
 */
export function openMarkerGifDestination(suggestedName: string): MarkerGifDestination | null {
  const directory = markerDirectoryPicker();
  if (directory) return { kind: "directory", ready: directory({ mode: "readwrite" }) };
  if (isDesktopShell()) {
    return {
      kind: "desktop",
      ready: pickDesktopDirectory().then((path) => {
        if (!path) throw new DOMException("The user aborted a request.", "AbortError");
        return path;
      }),
    };
  }
  const file = gifSavePicker();
  if (!file) return null;
  return {
    kind: "file",
    suggested: suggestedName,
    ready: file({
      suggestedName,
      excludeAcceptAllOption: false,
      types: [{ description: "GIF", accept: { "image/gif": [".gif"] } }],
    }),
  };
}
