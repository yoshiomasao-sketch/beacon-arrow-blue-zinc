import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filesFromEntry, snapshotFiles, type EntryReader } from "./drop-files.ts";

function fileEntry(name: string, bytes: number[]): EntryReader {
  return {
    isFile: true,
    isDirectory: false,
    name,
    file(success) {
      success(new File([new Uint8Array(bytes)], name, { type: "image/png" }));
    },
    createReader() {
      throw new Error("file");
    },
  };
}

describe("drop files", () => {
  it("keeps reading a directory after the first 100 entries", async () => {
    const first = Array.from({ length: 100 }, (_, index) => fileEntry(`a-${index}.png`, [1, index]));
    const second = Array.from({ length: 20 }, (_, index) => fileEntry(`b-${index}.png`, [2, index]));
    const batches = [first, second, [] as EntryReader[]];
    const directory: EntryReader = {
      isFile: false,
      isDirectory: true,
      name: "pics",
      file() {},
      createReader() {
        return {
          readEntries(success) {
            success(batches.shift() ?? []);
          },
        };
      },
    };
    const files = await filesFromEntry(directory);
    assert.equal(files.length, 120);
    assert.equal(files[0]?.name, "a-0.png");
    assert.equal(files[100]?.name, "b-0.png");
    assert.equal(files[119]?.name, "b-19.png");
  });

  it("skips one unreadable file and keeps the next", async () => {
    const good = new File([new Uint8Array([1, 2, 3])], "ok.png", { type: "image/png" });
    const bad = new File([new Uint8Array([4])], "bad.png", { type: "image/png" });
    const original = bad.arrayBuffer.bind(bad);
    bad.arrayBuffer = () => Promise.reject(new Error("gone"));
    const files = await snapshotFiles([bad, good]);
    bad.arrayBuffer = original;
    assert.equal(files.length, 1);
    assert.equal(files[0]?.name, "ok.png");
    assert.equal(files[0]?.size, 3);
  });
});
