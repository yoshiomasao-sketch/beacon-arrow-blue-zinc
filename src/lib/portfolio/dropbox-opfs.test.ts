import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  claimRestoreHold,
  deleteIdleRestoreTemps,
  listRestoreTemps,
  resetRestoreHoldForTests,
  setRestoreStorageForTests,
  summarizeRestoreTemps,
  type RestoreDirectory,
  type RestoreRoot,
} from "./dropbox-opfs.ts";

function memoryRoot(files: Map<string, number>, options?: { failOn?: string; entries?: boolean }): RestoreRoot {
  const dir: RestoreDirectory = {
    async getFileHandle(name, createOptions) {
      if (!files.has(name)) {
        if (!createOptions?.create) throw new DOMException("missing", "NotFoundError");
        files.set(name, 0);
      }
      return {
        async createWritable() {
          return { async write() {}, async close() {} };
        },
        async getFile() {
          return new File([new Uint8Array(files.get(name) ?? 0)], name);
        },
      };
    },
    async removeEntry(name) {
      if (options?.failOn === name) throw new Error("remove failed");
      files.delete(name);
    },
    entries: options?.entries === false ? undefined : async function* entries() {
      for (const name of files.keys()) yield name;
    },
  };
  return {
    async getDirectoryHandle() {
      return dir;
    },
  };
}

describe("restore temp listing", () => {
  afterEach(() => {
    setRestoreStorageForTests(null);
    resetRestoreHoldForTests();
  });

  it("reports no files when the restore directory is missing", async () => {
    setRestoreStorageForTests(async () => {
      throw new DOMException("missing", "NotFoundError");
    });
    const report = await listRestoreTemps();
    assert.equal(report.listed, true);
    assert.deepEqual(report.files, []);
    assert.deepEqual(summarizeRestoreTemps(report.files), { count: 0, bytes: 0, idleCount: 0, idleBytes: 0 });
  });

  it("counts only restore temps and keeps the active file", async () => {
    const files = new Map<string, number>([
      ["incoming-1.kmb", 10],
      ["incoming-2.kmb", 25],
      ["notes.txt", 99],
    ]);
    setRestoreStorageForTests(async () => memoryRoot(files));
    const hold = claimRestoreHold();
    assert.equal(hold, 1);
    const report = await listRestoreTemps();
    assert.equal(report.listed, true);
    assert.equal(summarizeRestoreTemps(report.files).count, 2);
    assert.equal(summarizeRestoreTemps(report.files).bytes, 35);
    assert.equal(summarizeRestoreTemps(report.files).idleCount, 1);
    assert.equal(summarizeRestoreTemps(report.files).idleBytes, 25);
    const removed = await deleteIdleRestoreTemps(report.files.map((file) => file.name));
    assert.equal(removed.deleted, 0);
    assert.equal(removed.stopped, true);
    assert.equal(files.has("incoming-1.kmb"), true);
    assert.equal(files.has("incoming-2.kmb"), true);
    assert.equal(files.has("notes.txt"), true);
  });

  it("deletes idle temps one by one and stops when a delete fails", async () => {
    const files = new Map<string, number>([
      ["incoming-1.kmb", 4],
      ["incoming-2.kmb", 8],
      ["other.bin", 100],
    ]);
    setRestoreStorageForTests(async () => memoryRoot(files, { failOn: "incoming-2.kmb" }));
    const report = await listRestoreTemps();
    const removed = await deleteIdleRestoreTemps(["incoming-1.kmb", "incoming-2.kmb", "other.bin"]);
    assert.equal(removed.deleted, 1);
    assert.equal(removed.bytes, 4);
    assert.equal(removed.stopped, true);
    assert.equal(files.has("incoming-1.kmb"), false);
    assert.equal(files.has("incoming-2.kmb"), true);
    assert.equal(files.has("other.bin"), true);
    const again = await listRestoreTemps();
    assert.equal(summarizeRestoreTemps(again.files).count, 1);
    assert.equal(summarizeRestoreTemps(again.files).bytes, 8);
  });

  it("does not offer a delete list when names cannot be listed", async () => {
    const files = new Map<string, number>([["incoming-1.kmb", 4]]);
    setRestoreStorageForTests(async () => memoryRoot(files, { entries: false }));
    const report = await listRestoreTemps();
    assert.equal(report.listed, false);
    assert.deepEqual(report.files, []);
  });
});
