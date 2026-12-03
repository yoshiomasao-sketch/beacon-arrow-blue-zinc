/** Files from a drop. Directory listings are read in full — one `readEntries` call stops at 100. */

export type EntryReader = {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file: (success: (file: File) => void, error?: () => void) => void;
  createReader: () => {
    readEntries: (success: (entries: EntryReader[]) => void, error?: () => void) => void;
  };
};

type ItemLike = {
  kind: string;
  webkitGetAsEntry?: () => unknown;
};

export type DropRead = {
  /** Names are valid immediately. Bytes may still be the drag's own File. */
  files: File[];
  /** Independent copies, so a later import does not read a File the browser already released. */
  ready: Promise<File[]>;
};

const COPY_MS = 20_000;

function entryFromItem(item: ItemLike): EntryReader | null {
  if (item.kind !== "file" || typeof item.webkitGetAsEntry !== "function") return null;
  try {
    const entry = item.webkitGetAsEntry() as EntryReader | null;
    if (!entry || (entry.isFile !== true && entry.isDirectory !== true)) return null;
    return entry;
  } catch {
    return null;
  }
}

function readBatch(reader: { readEntries: (success: (entries: EntryReader[]) => void, error?: () => void) => void }): Promise<EntryReader[]> {
  return new Promise((resolve) => {
    try {
      reader.readEntries(
        (entries) => resolve(Array.from(entries ?? [])),
        () => resolve([]),
      );
    } catch {
      resolve([]);
    }
  });
}

/** Walks a file or a directory. Keeps calling `readEntries` until a batch is empty. */
export async function filesFromEntry(entry: EntryReader): Promise<File[]> {
  if (entry.isFile) {
    const file = await new Promise<File | null>((resolve) => {
      try {
        entry.file(
          (next) => resolve(next),
          () => resolve(null),
        );
      } catch {
        resolve(null);
      }
    });
    return file && file.size > 0 ? [file] : [];
  }
  if (!entry.isDirectory) return [];
  const reader = entry.createReader();
  const children: EntryReader[] = [];
  for (;;) {
    const batch = await readBatch(reader);
    if (batch.length === 0) break;
    children.push(...batch);
  }
  const nested = await Promise.all(children.map((child) => filesFromEntry(child)));
  return nested.flat();
}

/** Copies bytes now. One unreadable file does not drop the rest. */
export async function snapshotFiles(files: readonly File[]): Promise<File[]> {
  const copies = await Promise.all(
    files.map(async (file) => {
      if (!file || file.size <= 0) return null;
      const copy = new Promise<File | null>((resolve) => {
        const timer = setTimeout(() => resolve(null), COPY_MS);
        file.arrayBuffer().then(
          (bytes) => {
            clearTimeout(timer);
            if (bytes.byteLength <= 0) {
              resolve(null);
              return;
            }
            resolve(new File([bytes], file.name || "dropped", { type: file.type, lastModified: file.lastModified || Date.now() }));
          },
          () => {
            clearTimeout(timer);
            resolve(null);
          },
        );
      });
      return copy;
    }),
  );
  return copies.filter((file): file is File => file !== null && file.size > 0);
}

/**
 * Collects every file in the drop.
 * `webkitGetAsEntry` runs before `files`. Reading `files` or `getAsFile` first
 * makes Chrome keep only the first 100 entries. Directory listings are walked
 * until `readEntries` returns an empty batch, which is the other 100-item cap.
 */
export function beginDropRead(transfer: DataTransfer): DropRead {
  const items = transfer.items ? Array.from(transfer.items) : [];
  const entries: EntryReader[] = [];
  for (const item of items) {
    const entry = entryFromItem(item);
    if (entry) entries.push(entry);
  }
  const loose = Array.from(transfer.files ?? []);
  if (entries.length === 0) return { files: loose, ready: snapshotFiles(loose) };
  const ready = Promise.all(entries.map((entry) => filesFromEntry(entry))).then((groups) => {
    const walked = groups.flat();
    return snapshotFiles(walked.length > 0 ? walked : loose);
  });
  return { files: loose, ready };
}
