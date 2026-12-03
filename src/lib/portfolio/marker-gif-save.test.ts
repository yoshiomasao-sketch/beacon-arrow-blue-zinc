import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openMarkerGifDestination, unusedMarkerGifName, writeGifIntoDirectory, type GifDirectoryHandle } from "./marker-gif-save.ts";

function memoryDir(seed: Record<string, string> = {}): { dir: GifDirectoryHandle; files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>(Object.entries(seed).map(([name, text]) => [name, new TextEncoder().encode(text)]));
  const dir: GifDirectoryHandle = {
    async getFileHandle(name, options) {
      if (!files.has(name)) {
        if (!options?.create) throw new DOMException("missing", "NotFoundError");
        files.set(name, new Uint8Array());
      }
      return {
        async createWritable() {
          let next = files.get(name) ?? new Uint8Array();
          return {
            async write(data: Blob) {
              next = new Uint8Array(await data.arrayBuffer());
            },
            async close() {
              files.set(name, next);
            },
          };
        },
      };
    },
  };
  return { dir, files };
}

describe("marker gif destination", () => {
  it("keeps an existing file and writes the next name", async () => {
    const { dir, files } = memoryDir({ "キャンバス1_マーカー_2x.gif": "old" });
    const name = await writeGifIntoDirectory(dir, new Uint8Array([71, 73, 70]), "キャンバス1", 2);
    assert.equal(name, "キャンバス1_マーカー_2x_2.gif");
    assert.equal(new TextDecoder().decode(files.get("キャンバス1_マーカー_2x.gif")), "old");
    assert.deepEqual(files.get(name), new Uint8Array([71, 73, 70]));
  });

  it("does not invent a file when the folder cannot be read", async () => {
    const dir: GifDirectoryHandle = {
      async getFileHandle() {
        throw new DOMException("denied", "NotAllowedError");
      },
    };
    await assert.rejects(() => unusedMarkerGifName("pixel", 1, undefined, async () => dir.getFileHandle("x").then(() => true)), /NotAllowedError|denied/);
  });

  it("has no save dialog in this runtime", () => {
    assert.equal(openMarkerGifDestination("pixel_マーカー_1x.gif"), null);
  });
});
