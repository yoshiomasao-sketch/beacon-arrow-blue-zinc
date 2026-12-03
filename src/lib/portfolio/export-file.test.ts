import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileFromOriginal, dragEndedInside, offerOriginal, OWN_FILE_DRAG, SHOT_DRAG, writeLibraryDrag, writeOriginalDrag, beginOwnFileDrag, endOwnFileDrag, ownFileDragActive, ownFileDragArming, ownFileDragEpoch, type OriginalDragSink } from "./export-file.ts";

describe("original drag payload", () => {
  it("passes the original bytes and mime through unchanged", async () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 9]);
    const blob = new Blob([bytes], { type: "image/png" });
    const file = fileFromOriginal({ name: "夕景.png", mime: "image/png", addedAt: 1_700_000_000_000 }, blob);
    assert.equal(file.type, "image/png");
    assert.equal(file.name, "夕景.png");
    assert.equal(file.size, bytes.byteLength);
    assert.equal(file.lastModified, 1_700_000_000_000);
    assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
    const cleared: string[] = [];
    const sink: OriginalDragSink & { data: Map<string, string>; added: File | null; cleared: boolean } = {
      effectAllowed: "",
      data: new Map(),
      added: null,
      cleared: false,
      clearData(type) {
        if (type) {
          cleared.push(type);
          this.data.delete(type);
        }
      },
      setData(type, value) {
        this.data.set(type, value);
      },
      items: {
        clear() {
          sink.cleared = true;
        },
        add(next) {
          sink.added = next;
        },
      },
    };
    writeOriginalDrag(sink, "shot-1", file, "blob:http://local/original");
    assert.equal(sink.effectAllowed, "all");
    assert.equal(sink.cleared, false);
    assert.equal(sink.data.get(SHOT_DRAG), "shot-1");
    assert.equal(sink.data.get(OWN_FILE_DRAG), "shot-1");
    assert.equal(sink.data.get("text/plain"), "夕景.png");
    assert.equal(sink.data.has("DownloadURL"), false);
    assert.equal(sink.data.has("text/uri-list"), false);
    assert.ok(cleared.includes("text/uri-list"));
    assert.equal(sink.added, file);
    writeOriginalDrag(sink, "shot-1", file, "data:image/png;base64,aaaa");
    assert.equal(sink.data.has("text/uri-list"), false);
    assert.equal(sink.data.get("DownloadURL"), "image/png:夕景.png:data:image/png;base64,aaaa");
  });

  it("offers a gallery id without a blob address", () => {
    const sink: OriginalDragSink & { data: Map<string, string> } = {
      effectAllowed: "",
      data: new Map([["text/uri-list", "blob:http://local/preview"]]),
      setData(type, value) {
        this.data.set(type, value);
      },
      clearData(type) {
        if (type) this.data.delete(type);
      },
      items: { add() {} },
    };
    writeLibraryDrag(sink, "shot-9", "元画像.png");
    assert.equal(sink.effectAllowed, "all");
    assert.equal(sink.data.get(SHOT_DRAG), "shot-9");
    assert.equal(sink.data.get(OWN_FILE_DRAG), "shot-9");
    assert.equal(sink.data.get("text/plain"), "元画像.png");
    assert.equal(sink.data.has("text/uri-list"), false);
    assert.equal(sink.data.has("text/html"), false);
  });

  it("treats a dragend fired while writing the payload as not the end of the gesture", () => {
    beginOwnFileDrag();
    const before = ownFileDragEpoch();
    let armingDuringClear = false;
    const file = fileFromOriginal({ name: "夕景.png", mime: "image/png", addedAt: 1 }, new Blob([new Uint8Array([1])], { type: "image/png" }));
    const sink: OriginalDragSink = {
      effectAllowed: "",
      setData() {},
      clearData() {
        armingDuringClear = ownFileDragArming();
      },
      items: { add() {} },
    };
    writeOriginalDrag(sink, "shot-1", file);
    assert.equal(armingDuringClear, true);
    assert.equal(ownFileDragArming(), false);
    assert.notEqual(ownFileDragEpoch(), before);
    assert.equal(ownFileDragActive(), true);
    endOwnFileDrag();
    assert.equal(ownFileDragActive(), false);
  });

  it("keeps a jpeg name and does not invent a png", () => {
    const file = fileFromOriginal({ name: "scan", mime: "image/jpeg", addedAt: 0 }, new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }));
    assert.equal(file.name, "scan.jpg");
    assert.equal(file.type, "image/jpeg");
    assert.equal(file.size, 3);
  });

  it("reuses a file already built from the same stored image", async () => {
    const bytes = new Uint8Array([9, 8, 7, 6]);
    const first = offerOriginal(
      { id: "same-shot", name: "花", mime: "image/png", addedAt: 20 },
      new Blob([bytes], { type: "image/png" }),
    );
    const second = offerOriginal(
      { id: "same-shot", name: "花", mime: "image/png", addedAt: 20 },
      new Blob([bytes], { type: "image/png" }),
    );
    assert.equal(second, first);
    assert.equal(first.name, "花.png");
    assert.equal(first.type, "image/png");
    assert.deepEqual(new Uint8Array(await first.arrayBuffer()), bytes);
  });

  it("treats a 0,0 native drag end as outside the window", () => {
    assert.equal(dragEndedInside(0, 0, 800, 600), false);
    assert.equal(dragEndedInside(-4, 20, 800, 600), false);
    assert.equal(dragEndedInside(820, 20, 800, 600), false);
    assert.equal(dragEndedInside(12, 40, 800, 600), true);
    assert.equal(dragEndedInside(800, 600, 800, 600), true);
  });
});
