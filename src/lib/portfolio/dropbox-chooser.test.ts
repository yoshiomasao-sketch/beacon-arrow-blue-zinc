import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { buildBackup, readBackup, type LibraryDump } from "./backup.ts";
import type { ImageMeta } from "./types.ts";
import {
  DROPBOX_CHOOSER_OPTIONS,
  DROPBOX_CHOOSER_SRC,
  DROPBOX_SCRIPT_ID,
  DropboxChooserError,
  describeChooserFiles,
  downloadChooserFile,
  downloadPercent,
  dropboxUserMessage,
  isDropboxScriptLoading,
  loadDropboxChooserScript,
  readDropboxChooserApi,
  resetDropboxChooserForTests,
  type DropboxChooserApi,
} from "./dropbox-chooser.ts";
import { formatBytes } from "./storage-usage.ts";
import { claimRestoreHold, createRestoreWriter, releaseRestoreFile, resetRestoreHoldForTests, setRestoreStorageForTests, sweepIdleRestoreFile, type RestoreDirectory, type RestoreRoot } from "./dropbox-opfs.ts";
import {
  DROPBOX_DOWNLOAD_LEAVE_NOTE,
  cancelDropboxTransfer,
  describeDropboxProgress,
  dismissDropboxTransfer,
  dropboxRestoreBlocked,
  finishDropboxTransfer,
  getDropboxTransfer,
  resetDropboxTransferForTests,
  startDropboxTransfer,
  subscribeDropboxTransfer,
} from "./dropbox-download.ts";

type FakeScript = {
  id: string;
  src: string;
  async: boolean;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  attrs: Record<string, string>;
  setAttribute: (name: string, value: string) => void;
  remove: () => void;
};

function fakeDocument() {
  const scripts: FakeScript[] = [];
  return {
    scripts,
    doc: {
      getElementById(id: string) {
        return scripts.find((script) => script.id === id) ?? null;
      },
      createElement(): FakeScript {
        const script: FakeScript = {
          id: "",
          src: "",
          async: false,
          onload: null,
          onerror: null,
          attrs: {},
          setAttribute(name: string, value: string) {
            script.attrs[name] = value;
          },
          remove() {
            const index = scripts.indexOf(script);
            if (index >= 0) scripts.splice(index, 1);
          },
        };
        return script;
      },
      head: {
        appendChild(node: unknown) {
          scripts.push(node as FakeScript);
        },
      },
    },
  };
}

describe("dropbox chooser selection", () => {
  it("asks the official chooser for one direct kmb link", () => {
    assert.deepEqual(DROPBOX_CHOOSER_OPTIONS, {
      linkType: "direct",
      multiselect: false,
      folderselect: false,
      extensions: [".kmb"],
    });
  });

  it("accepts one https kmb file and keeps a reported size", () => {
    const picked = describeChooserFiles([
      { name: " tab.KMB ", link: "https://dl.dropboxusercontent.com/1/view", bytes: 42, isDir: false },
    ]);
    assert.equal(picked.ok, true);
    if (!picked.ok) return;
    assert.equal(picked.file.name, "tab.KMB");
    assert.equal(picked.file.bytes, 42);
    assert.equal(picked.file.link.startsWith("https://"), true);
  });

  it("refuses a cancel-shaped empty result, extra files, folders, and non-kmb names", () => {
    assert.equal(describeChooserFiles([]).ok, false);
    assert.equal(describeChooserFiles(null).ok, false);
    assert.deepEqual(describeChooserFiles([{ name: "a.kmb" }, { name: "b.kmb" }]), { ok: false, code: "many" });
    assert.deepEqual(describeChooserFiles([{ name: "folder", isDir: true }]), { ok: false, code: "folder" });
    assert.deepEqual(describeChooserFiles([{ name: "photo.png", link: "https://example.com/a", isDir: false }]), { ok: false, code: "extension" });
    assert.deepEqual(describeChooserFiles([{ name: "a.kmb", link: "http://example.com/a.kmb" }]), { ok: false, code: "link" });
  });

  it("does not treat a refused file as a reason to change saved data", () => {
    for (const code of ["extension", "many", "folder", "link", "network", "http", "abort"] as const) {
      assert.match(dropboxUserMessage(code), /保存データは変更していません/);
      assert.doesNotMatch(dropboxUserMessage(code), /復元しました/);
    }
  });
});

function memoryRestoreRoot(): RestoreRoot {
  const files = new Map<string, Uint8Array[]>();
  const dir: RestoreDirectory = {
    async getFileHandle(name, options) {
      if (!files.has(name)) {
        if (!options?.create) throw new DOMException("missing", "NotFoundError");
        files.set(name, []);
      }
      return {
        async createWritable() {
          const parts: Uint8Array[] = [];
          files.set(name, parts);
          return {
            async write(data: Uint8Array) {
              parts.push(data.slice());
            },
            async close() {},
            async abort() {
              files.delete(name);
            },
          };
        },
        async getFile() {
          const parts = files.get(name) ?? [];
          return new File([new Blob(parts as BlobPart[])], name);
        },
      };
    },
    async removeEntry(name) {
      files.delete(name);
    },
  };
  return { async getDirectoryHandle() { return dir; } };
}

function useMemoryRestoreStorage(): void {
  resetRestoreHoldForTests();
  const root = memoryRestoreRoot();
  setRestoreStorageForTests(() => Promise.resolve(root));
}

describe("dropbox chooser download", () => {
  beforeEach(() => {
    useMemoryRestoreStorage();
  });
  afterEach(() => {
    setRestoreStorageForTests(null);
    resetRestoreHoldForTests();
  });

  it("turns the direct response into the file the existing restore already accepts", async () => {
    let requested = "";
    const file = await downloadChooserFile(
      { name: "save.kmb", link: "https://dl.dropboxusercontent.com/temp", bytes: 4 },
      async (input) => {
        requested = String(input);
        return new Response(new Uint8Array([9, 8, 7, 6]), { status: 200 });
      },
    );
    assert.equal(requested, "https://dl.dropboxusercontent.com/temp");
    assert.equal(file.size, 4);
    assert.equal(file instanceof File, true);
    assert.equal("link" in file, false);
  });

  it("does not fetch when the link is not https", async () => {
    await assert.rejects(
      () => downloadChooserFile({ name: "save.kmb", link: "http://example.com/save.kmb", bytes: 1 }, async () => {
        throw new Error("fetched");
      }),
      (error: unknown) => error instanceof DropboxChooserError && error.code === "link",
    );
  });

  it("reports a failed download without a file", async () => {
    await assert.rejects(
      () => downloadChooserFile({ name: "save.kmb", link: "https://dl.dropboxusercontent.com/missing", bytes: 1 }, async () => new Response("", { status: 404 })),
      (error: unknown) => error instanceof DropboxChooserError && error.code === "http",
    );
    await assert.rejects(
      () => downloadChooserFile({ name: "save.kmb", link: "https://dl.dropboxusercontent.com/down", bytes: 1 }, async () => {
        throw new Error("offline");
      }),
      (error: unknown) => error instanceof DropboxChooserError && error.code === "network",
    );
  });

  it("passes the downloaded bytes to the existing backup reader", async () => {
    const meta: ImageMeta = {
      id: "a",
      name: "a.png",
      mime: "image/png",
      width: 10,
      height: 20,
      byteSize: 4,
      addedAt: 1,
      order: 1,
      scale: 1,
      source: "file",
      folderId: "folder",
      favorite: true,
      tagIds: ["tag"],
      animated: false,
      memo: "",
    };
    const dump: LibraryDump = {
      metas: [meta],
      blobs: new Map([["a", { original: new Blob(["data"], { type: "image/png" }), thumb: null }]]),
      folders: [{ id: "folder", name: "作品", order: 0, createdAt: 1, parentId: null, isParent: false, color: "#e07a5f" }],
      views: [{ id: "folder", columns: 3, direction: "desc" }],
      tags: [{ id: "tag", name: "人物", color: "#e07a5f", order: 0, createdAt: 1, folderId: null }],
      tagFolders: [],
      settings: [],
    };
    const packed = buildBackup(dump).file;
    const bytes = new Uint8Array(await packed.arrayBuffer());
    const file = await downloadChooserFile({ name: "save.kmb", link: "https://dl.dropboxusercontent.com/save.kmb", bytes: bytes.byteLength }, async () => new Response(bytes, { status: 200 }));
    const parsed = await readBackup(file);
    assert.equal(parsed.summary.images, 1);
    assert.equal(parsed.images[0]?.meta.favorite, true);
    assert.equal(parsed.images[0]?.meta.name, "a.png");
  });
});

describe("dropbox chooser script", () => {
  afterEach(() => {
    resetDropboxChooserForTests();
  });

  it("loads the official script once and refuses a second tag", async () => {
    const { doc, scripts } = fakeDocument();
    const host: { Dropbox?: DropboxChooserApi } = {};
    const first = loadDropboxChooserScript("public-key", doc, host);
    const second = loadDropboxChooserScript("public-key", doc, host);
    assert.equal(first, second);
    assert.equal(scripts.length, 1);
    assert.equal(scripts[0]?.id, DROPBOX_SCRIPT_ID);
    assert.equal(scripts[0]?.src, DROPBOX_CHOOSER_SRC);
    assert.equal(scripts[0]?.attrs["data-app-key"], "public-key");
    assert.equal(isDropboxScriptLoading(), true);
    host.Dropbox = { choose() {} };
    scripts[0]?.onload?.();
    await first;
    assert.equal(isDropboxScriptLoading(), false);
    assert.equal(readDropboxChooserApi(host)?.choose, host.Dropbox.choose);
    const again = loadDropboxChooserScript("public-key", doc, host);
    await again;
    assert.equal(scripts.length, 1);
  });

  it("removes a failed script so a later attempt can reload it", async () => {
    const { doc, scripts } = fakeDocument();
    const pending = loadDropboxChooserScript("public-key", doc, {});
    const failed = assert.rejects(pending, (error: unknown) => error instanceof DropboxChooserError && error.code === "load");
    scripts[0]?.onerror?.();
    await failed;
    assert.equal(scripts.length, 0);
    assert.equal(isDropboxScriptLoading(), false);
  });

  it("does not insert a script when the app key is missing", async () => {
    const { doc, scripts } = fakeDocument();
    await assert.rejects(loadDropboxChooserScript("  ", doc, {}), (error: unknown) => error instanceof DropboxChooserError && error.code === "missing-key");
    assert.equal(scripts.length, 0);
    assert.match(dropboxUserMessage("missing-key"), /App Keyが未設定/);
  });
});

function bytes(size: number, fill = 1): Uint8Array {
  return new Uint8Array(size).fill(fill);
}

function streamResponse(parts: Uint8Array[], length: number | null, failAt: number | null = null): Response {
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (failAt != null && index === failAt) {
        controller.error(new Error("cut"));
        return;
      }
      const next = parts[index];
      index += 1;
      if (!next) {
        controller.close();
        return;
      }
      controller.enqueue(next);
    },
  });
  const headers = new Headers();
  if (length != null) headers.set("content-length", String(length));
  return new Response(stream, { status: 200, headers });
}

describe("dropbox download progress", () => {
  beforeEach(() => {
    useMemoryRestoreStorage();
  });
  afterEach(() => {
    resetDropboxTransferForTests();
    setRestoreStorageForTests(null);
  });

  it("reports the real size of a small file", async () => {
    const seen: Array<{ received: number; total: number | null }> = [];
    const file = await downloadChooserFile({ name: "small.kmb", link: "https://dl.dropboxusercontent.com/small.kmb", bytes: 32 }, async () => streamResponse([bytes(32)], 32), (progress) => {
      seen.push({ ...progress });
    });
    assert.equal(file.size, 32);
    assert.deepEqual(seen.map((entry) => entry.received), [0, 32]);
    assert.equal(seen.at(-1)?.total, 32);
    assert.equal(downloadPercent(32, 32), 100);
    const shown = describeDropboxProgress(32, 32);
    assert.equal(shown.percent, 100);
    assert.equal(shown.amount, `${formatBytes(32)} / ${formatBytes(32)}`);
  });

  it("updates as a larger file arrives and the shown amount matches the bytes read", async () => {
    const parts = [bytes(8192, 2), bytes(8192, 3), bytes(8192, 4), bytes(8192, 5)];
    const seen: number[] = [];
    const file = await downloadChooserFile({ name: "large.kmb", link: "https://dl.dropboxusercontent.com/large.kmb", bytes: 32768 }, async () => streamResponse(parts, 32768), (progress) => {
      seen.push(progress.received);
      assert.equal(describeDropboxProgress(progress.received, progress.total).amount.includes(formatBytes(progress.received)), true);
    });
    assert.equal(file.size, 32768);
    assert.deepEqual(seen, [0, 8192, 16384, 24576, 32768]);
    assert.equal(downloadPercent(8192, 32768), 25);
    assert.equal(downloadPercent(24576, 32768), 75);
  });

  it("does not invent a percent when the total size is unknown", async () => {
    const seen: Array<number | null> = [];
    const file = await downloadChooserFile({ name: "open.kmb", link: "https://dl.dropboxusercontent.com/open.kmb", bytes: null }, async () => streamResponse([bytes(1500)], null), (progress) => {
      seen.push(progress.total);
      assert.equal(downloadPercent(progress.received, progress.total), null);
    });
    assert.equal(file.size, 1500);
    assert.deepEqual(seen, [null, null]);
    const shown = describeDropboxProgress(1500, null);
    assert.equal(shown.percent, null);
    assert.equal(shown.amount.includes("%"), false);
    assert.equal(shown.amount.includes("/"), false);
    assert.equal(shown.amount.includes(formatBytes(1500)), true);
  });

  it("uses the Chooser size when the response has no length", async () => {
    const seen: Array<number | null> = [];
    await downloadChooserFile({ name: "hint.kmb", link: "https://dl.dropboxusercontent.com/hint.kmb", bytes: 4 }, async () => streamResponse([new Uint8Array([1, 2, 3, 4])], null), (progress) => {
      seen.push(progress.total);
    });
    assert.deepEqual(seen, [4, 4]);
    assert.equal(downloadPercent(2, 4), 50);
  });

  it("prefers content-length over the Chooser size", async () => {
    const seen: Array<number | null> = [];
    await downloadChooserFile({ name: "exact.kmb", link: "https://dl.dropboxusercontent.com/exact.kmb", bytes: 999 }, async () => streamResponse([new Uint8Array([1, 2, 3, 4])], 4), (progress) => {
      seen.push(progress.total);
    });
    assert.deepEqual(seen, [4, 4]);
  });

  it("does not hand a short body to restore", async () => {
    await assert.rejects(
      () => downloadChooserFile({ name: "short.kmb", link: "https://dl.dropboxusercontent.com/short.kmb", bytes: 10 }, async () => streamResponse([bytes(3)], 10)),
      (error: unknown) => error instanceof DropboxChooserError && error.code === "network",
    );
    await assert.rejects(
      () => downloadChooserFile({ name: "short-hint.kmb", link: "https://dl.dropboxusercontent.com/short-hint.kmb", bytes: 10 }, async () => streamResponse([bytes(3)], null)),
      (error: unknown) => error instanceof DropboxChooserError && error.code === "network",
    );
  });

  it("keeps downloading after the view unsubscribes and still reaches readBackup", async () => {
    let release: () => void = () => {};
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        if (sent === 0) {
          controller.enqueue(bytes(1000, 7));
          sent = 1;
          await hold;
          return;
        }
        if (sent === 1) {
          controller.enqueue(bytes(1000, 8));
          sent = 2;
          return;
        }
        controller.close();
      },
    });
    const stop = subscribeDropboxTransfer(() => {});
    const task = startDropboxTransfer({ name: "kept.kmb", link: "https://dl.dropboxusercontent.com/kept.kmb", bytes: 2000 }, async () => new Response(stream, { status: 200, headers: { "content-length": "2000" } }));
    assert.ok(task);
    try {
      for (let i = 0; i < 50; i += 1) {
        const current = getDropboxTransfer();
        if (current.phase === "downloading" && current.received === 1000) break;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      const mid = getDropboxTransfer();
      assert.equal(mid.phase, "downloading");
      if (mid.phase === "downloading") assert.equal(mid.received, 1000);
      assert.equal(dropboxRestoreBlocked(), true);
      assert.equal(startDropboxTransfer({ name: "other.kmb", link: "https://dl.dropboxusercontent.com/other.kmb", bytes: 1 }, async () => {
        throw new Error("second fetch");
      }), null);
      stop();
      assert.equal(getDropboxTransfer().phase, "downloading");
    } finally {
      release();
    }
    await task;
    const done = getDropboxTransfer();
    assert.equal(done.phase, "downloaded");
    if (done.phase !== "downloaded") return;
    assert.equal(done.file.size, 2000);
    assert.equal(done.received, 2000);
    const parsed = await readBackup(done.file).catch(() => null);
    assert.equal(parsed, null);
    const packed = buildBackup({
      metas: [],
      blobs: new Map(),
      folders: [],
      views: [],
      tags: [],
      tagFolders: [],
      settings: [],
    }).file;
    const body = new Uint8Array(await packed.arrayBuffer());
    resetDropboxTransferForTests();
    const round = startDropboxTransfer({ name: "real.kmb", link: "https://dl.dropboxusercontent.com/real.kmb", bytes: body.byteLength }, async () => new Response(body, { status: 200 }));
    assert.ok(round);
    await round;
    const ready = getDropboxTransfer();
    assert.equal(ready.phase, "downloaded");
    if (ready.phase !== "downloaded") return;
    const restored = await readBackup(ready.file);
    assert.equal(restored.summary.images, 0);
    finishDropboxTransfer();
    assert.equal(getDropboxTransfer().phase, "idle");
    assert.equal(dropboxRestoreBlocked(), false);
  });

  it("drops a failed transfer without a file and lets the user start again", async () => {
    const task = startDropboxTransfer({ name: "cut.kmb", link: "https://dl.dropboxusercontent.com/cut.kmb", bytes: null }, async () => streamResponse([bytes(40)], null, 1));
    assert.ok(task);
    await task;
    const failed = getDropboxTransfer();
    assert.equal(failed.phase, "failed");
    if (failed.phase !== "failed") return;
    assert.equal("file" in failed, false);
    assert.match(failed.message, /保存データは変更していません/);
    dismissDropboxTransfer();
    assert.equal(getDropboxTransfer().phase, "idle");
    const again = startDropboxTransfer({ name: "retry.kmb", link: "https://dl.dropboxusercontent.com/retry.kmb", bytes: 4 }, async () => streamResponse([new Uint8Array([1, 2, 3, 4])], 4));
    assert.ok(again);
    await again;
    assert.equal(getDropboxTransfer().phase, "downloaded");
  });

  it("drops a cancelled transfer without a file and lets the user start again", async () => {
    let release: () => void = () => {};
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        controller.enqueue(bytes(20));
        await hold;
        controller.close();
      },
    });
    const task = startDropboxTransfer({ name: "stop.kmb", link: "https://dl.dropboxusercontent.com/stop.kmb", bytes: 200 }, async (_input, init) => {
      const signal = init?.signal;
      if (signal?.aborted) throw new DOMException("aborted", "AbortError");
      return new Response(stream, { status: 200, headers: { "content-length": "200" } });
    });
    assert.ok(task);
    for (let i = 0; i < 50; i += 1) {
      const current = getDropboxTransfer();
      if (current.phase === "downloading" && current.received === 20) break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    cancelDropboxTransfer();
    release();
    await task;
    const stopped = getDropboxTransfer();
    assert.equal(stopped.phase, "failed");
    if (stopped.phase !== "failed") return;
    assert.equal("file" in stopped, false);
    assert.match(stopped.message, /中断しました/);
    assert.match(stopped.message, /保存データは変更していません/);
    dismissDropboxTransfer();
    const again = startDropboxTransfer({ name: "retry.kmb", link: "https://dl.dropboxusercontent.com/retry.kmb", bytes: 4 }, async () => streamResponse([new Uint8Array([1, 2, 3, 4])], 4));
    assert.ok(again);
    await again;
    assert.equal(getDropboxTransfer().phase, "downloaded");
  });

  it("does not claim the download continues in the background", () => {
    assert.match(DROPBOX_DOWNLOAD_LEAVE_NOTE, /止まる/);
    assert.match(DROPBOX_DOWNLOAD_LEAVE_NOTE, /バックグラウンドで続きからは取得しません/);
    assert.doesNotMatch(DROPBOX_DOWNLOAD_LEAVE_NOTE, /継続します|対応済み/);
  });
});

describe("restore temp file", () => {
  afterEach(() => {
    setRestoreStorageForTests(null);
    resetRestoreHoldForTests();
  });

  it("does not let a late cleanup delete the next restore file", async () => {
    resetRestoreHoldForTests();
    const files = new Map<string, Uint8Array[]>();
    let delayNext = false;
    let openGate: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      openGate = resolve;
    });
    const dir: RestoreDirectory = {
      async getFileHandle(name, options) {
        if (!files.has(name)) {
          if (!options?.create) throw new DOMException("missing", "NotFoundError");
          files.set(name, []);
        }
        return {
          async createWritable() {
            const parts: Uint8Array[] = [];
            files.set(name, parts);
            return {
              async write(data: Uint8Array) {
                parts.push(data.slice());
              },
              async close() {},
            };
          },
          async getFile() {
            const parts = files.get(name) ?? [];
            return new File([new Blob(parts as BlobPart[])], name);
          },
        };
      },
      async removeEntry(name) {
        if (delayNext) {
          delayNext = false;
          await gate;
        }
        files.delete(name);
      },
    };
    setRestoreStorageForTests(async () => ({ async getDirectoryHandle() { return dir; } }));
    const first = claimRestoreHold();
    const opened = await createRestoreWriter(first);
    await opened.writable.write(new Uint8Array([1]));
    await opened.writable.close();
    delayNext = true;
    const releasing = releaseRestoreFile(first);
    await Promise.resolve();
    await Promise.resolve();
    const next = claimRestoreHold();
    const replaced = await createRestoreWriter(next);
    await replaced.writable.write(new Uint8Array([2, 3]));
    await replaced.writable.close();
    openGate();
    await releasing;
    const saved = await replaced.handle.getFile();
    assert.equal(saved.size, 2);
    assert.equal(files.has(`incoming-${next}.kmb`), true);
    await sweepIdleRestoreFile();
    assert.equal(files.has(`incoming-${next}.kmb`), true);
  });
});
