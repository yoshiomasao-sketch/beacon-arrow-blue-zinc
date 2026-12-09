export const RESTORE_DIRECTORY = "dropbox-restore";
export const RESTORE_FILE_NAME = "incoming.kmb";

function restoreFileName(id: number): string {
  return `incoming-${id}.kmb`;
}

export type RestoreWritable = {
  write: (data: Uint8Array) => Promise<void>;
  close: () => Promise<void>;
  abort?: () => Promise<void>;
};

export type RestoreFileHandle = {
  createWritable: () => Promise<RestoreWritable>;
  getFile: () => Promise<File>;
};

export type RestoreDirectory = {
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<RestoreFileHandle>;
  removeEntry: (name: string) => Promise<void>;
  entries?: () => AsyncIterable<string | [string, unknown]>;
};

export type RestoreRoot = {
  getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<RestoreDirectory>;
};

export class RestoreStorageError extends Error {
  readonly kind: "unsupported" | "quota" | "write";

  constructor(kind: "unsupported" | "quota" | "write") {
    super(kind);
    this.name = "RestoreStorageError";
    this.kind = kind;
  }
}

type RootSource = () => Promise<RestoreRoot>;

let rootSource: RootSource | null = null;
let generation = 0;
let held = false;

export function setRestoreStorageForTests(next: RootSource | null): void {
  rootSource = next;
}

export function resetRestoreHoldForTests(): void {
  generation = 0;
  held = false;
}

export function restoreHoldActive(): boolean {
  return held;
}

/** Marks the temp file as in use before any await, so a startup sweep cannot delete it. */
export function claimRestoreHold(): number {
  held = true;
  generation += 1;
  return generation;
}

async function rootHandle(): Promise<RestoreRoot> {
  if (rootSource) return rootSource();
  const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
  const open = storage && "getDirectory" in storage ? (storage as { getDirectory?: () => Promise<RestoreRoot> }).getDirectory : undefined;
  if (!open) throw new RestoreStorageError("unsupported");
  return open.call(storage);
}

export async function estimateRestoreRoom(bytes: number | null): Promise<void> {
  if (bytes == null || bytes <= 0) return;
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return;
  try {
    const estimate = await navigator.storage.estimate();
    const quota = estimate.quota;
    const usage = estimate.usage;
    if (typeof quota === "number" && typeof usage === "number" && usage + bytes > quota) throw new RestoreStorageError("quota");
  } catch (error) {
    if (error instanceof RestoreStorageError) throw error;
  }
}

async function restoreDirectory(create: boolean): Promise<RestoreDirectory> {
  const root = await rootHandle();
  return root.getDirectoryHandle(RESTORE_DIRECTORY, { create });
}

/** Drops one restore file. A newer restore uses another name, so this does not touch it. */
export async function removeRestoreFile(id?: number): Promise<void> {
  if (id == null) return;
  try {
    const dir = await restoreDirectory(false);
    await dir.removeEntry(restoreFileName(id));
  } catch {
    /* already gone, or storage is unavailable */
  }
}

/** Drops the temp file and allows another restore. A newer restore is left untouched. */
export async function releaseRestoreFile(id?: number): Promise<void> {
  const target = id ?? generation;
  if (target === generation) held = false;
  await removeRestoreFile(target);
}

/** Removes leftovers from a killed page. Does nothing while a restore is using a file. */
export async function sweepIdleRestoreFile(): Promise<void> {
  if (held) return;
  const seen = generation;
  try {
    const dir = await restoreDirectory(false);
    if (held || seen !== generation) return;
    const names: string[] = [];
    if (dir.entries) {
      for await (const item of dir.entries()) names.push(typeof item === "string" ? item : String(item[0]));
    } else names.push(RESTORE_FILE_NAME);
    if (held || seen !== generation) return;
    for (const name of names) {
      if (name !== RESTORE_FILE_NAME && !/^incoming-\d+\.kmb$/.test(name)) continue;
      await dir.removeEntry(name);
    }
  } catch {
    /* nothing to clean */
  }
}

const TEMP_NAME = /^(?:incoming\.kmb|incoming-\d+\.kmb)$/;

export type RestoreTempFile = {
  name: string;
  bytes: number;
  active: boolean;
};

export type RestoreTempReport = {
  listed: boolean;
  files: RestoreTempFile[];
};

export function summarizeRestoreTemps(files: RestoreTempFile[]): { count: number; bytes: number; idleCount: number; idleBytes: number } {
  let bytes = 0;
  let idleCount = 0;
  let idleBytes = 0;
  for (const file of files) {
    bytes += file.bytes;
    if (!file.active) {
      idleCount += 1;
      idleBytes += file.bytes;
    }
  }
  return { count: files.length, bytes, idleCount, idleBytes };
}

function entryName(item: string | [string, unknown]): string {
  return typeof item === "string" ? item : String(item[0]);
}

function missingDirectory(error: unknown): boolean {
  return !!error && typeof error === "object" && (error as { name?: unknown }).name === "NotFoundError";
}

/** Sizes come from File.size. The file body is not read. */
export async function listRestoreTemps(): Promise<RestoreTempReport> {
  let dir: RestoreDirectory;
  try {
    dir = await restoreDirectory(false);
  } catch (error) {
    if (missingDirectory(error)) return { listed: true, files: [] };
    return { listed: false, files: [] };
  }
  if (!dir.entries) return { listed: false, files: [] };
  try {
    const names: string[] = [];
    for await (const item of dir.entries()) names.push(entryName(item));
    const files: RestoreTempFile[] = [];
    for (const name of names) {
      if (!TEMP_NAME.test(name)) continue;
      const handle = await dir.getFileHandle(name);
      const file = await handle.getFile();
      files.push({ name, bytes: file.size, active: held && name === restoreFileName(generation) });
    }
    return { listed: true, files };
  } catch {
    return { listed: false, files: [] };
  }
}

/** Deletes only idle restore temps, one at a time. Stops on the first failure and never touches another directory. */
export async function deleteIdleRestoreTemps(names: readonly string[]): Promise<{ deleted: number; bytes: number; stopped: boolean }> {
  if (held) return { deleted: 0, bytes: 0, stopped: true };
  let deleted = 0;
  let bytes = 0;
  for (const name of names) {
    if (held) return { deleted, bytes, stopped: true };
    if (!TEMP_NAME.test(name) || name === restoreFileName(generation)) continue;
    try {
      const dir = await restoreDirectory(false);
      if (held) return { deleted, bytes, stopped: true };
      const handle = await dir.getFileHandle(name);
      const file = await handle.getFile();
      const size = file.size;
      if (held || name === restoreFileName(generation)) return { deleted, bytes, stopped: true };
      await dir.removeEntry(name);
      deleted += 1;
      bytes += size;
    } catch {
      return { deleted, bytes, stopped: true };
    }
  }
  return { deleted, bytes, stopped: false };
}

export async function createRestoreWriter(id: number): Promise<{ writable: RestoreWritable; handle: RestoreFileHandle }> {
  if (id !== generation) throw new RestoreStorageError("write");
  const dir = await restoreDirectory(true);
  try {
    await dir.removeEntry(restoreFileName(id));
  } catch {
    /* a new file is created next */
  }
  try {
    await dir.removeEntry(RESTORE_FILE_NAME);
  } catch {
    /* older builds used one fixed name */
  }
  if (id !== generation) throw new RestoreStorageError("write");
  const handle = await dir.getFileHandle(restoreFileName(id), { create: true });
  const writable = await handle.createWritable();
  return { writable, handle };
}
