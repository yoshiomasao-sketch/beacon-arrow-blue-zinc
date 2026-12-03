import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPickMarker } from "./dot-pick.ts";
import { scalePickCell, syncPixelPicks, readLayerPicks, readPickBasis, type PixelPickLayerRef } from "./pixel-picks.ts";

function markerAt(cells: { x: number; y: number }[]) {
  return { ...createPickMarker(1), angle: Math.PI / 2, span: 0.3, cells, arrows: [{ id: 1, u: 0.25, v: 0.5, angle: 0, span: 0.3 }] };
}

describe("pixel pick canvas sync", () => {
  it("does not move markers when the canvas size is unchanged", () => {
    const layers: PixelPickLayerRef[] = [{ id: "head", kind: "pixel", picks: [markerAt([{ x: 2, y: 4 }])] }];
    const synced = syncPixelPicks({ width: 32, height: 32, basis: { width: 32, height: 32 }, layers });
    assert.equal(synced.ok, true);
    if (!synced.ok) return;
    assert.equal(synced.changed, false);
    assert.deepEqual(synced.layers[0]?.picks?.[0]?.cells, [{ x: 2, y: 4 }]);
    assert.equal(synced.layers[0]?.picks?.[0]?.span, 0.3);
  });

  it("scales a layer's own cells when the canvas changes and does not repeat", () => {
    const head = markerAt([{ x: 2, y: 4 }, { x: 3, y: 4 }]);
    const body = markerAt([{ x: 1, y: 1 }]);
    body.id = 2;
    const layers: PixelPickLayerRef[] = [
      { id: "head", kind: "pixel", picks: [head] },
      { id: "body", kind: "pixel", picks: [body] },
      { id: "guide", kind: "image", picks: [markerAt([{ x: 1, y: 1 }])] },
    ];
    const first = syncPixelPicks({ width: 64, height: 48, basis: { width: 32, height: 24 }, layers });
    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.equal(first.changed, true);
    assert.deepEqual(first.layers.find((layer) => layer.id === "head")?.picks?.[0]?.cells, [
      { x: 4, y: 8 },
      { x: 6, y: 8 },
    ]);
    assert.deepEqual(first.layers.find((layer) => layer.id === "body")?.picks?.[0]?.cells, [{ x: 2, y: 2 }]);
    assert.deepEqual(first.layers.find((layer) => layer.id === "guide")?.picks?.[0]?.cells, [{ x: 1, y: 1 }]);
    assert.equal(first.layers[0]?.picks?.[0]?.angle, Math.PI / 2);
    assert.equal(first.layers[0]?.picks?.[0]?.arrows?.[0]?.u, 0.25);
    assert.deepEqual(head.cells, [{ x: 2, y: 4 }, { x: 3, y: 4 }]);
    const again = syncPixelPicks({
      width: 64,
      height: 48,
      basis: first.basis,
      layers: first.layers.map((layer) => ({ ...layer, kind: layer.id === "guide" ? "image" : "pixel" })),
    });
    assert.equal(again.ok, true);
    if (!again.ok) return;
    assert.equal(again.changed, false);
    assert.deepEqual(again.layers[0]?.picks?.[0]?.cells, [{ x: 4, y: 8 }, { x: 6, y: 8 }]);
  });

  it("keeps the old markers when the canvas size is unusable", () => {
    const layers: PixelPickLayerRef[] = [{ id: "head", kind: "pixel", picks: [markerAt([{ x: 2, y: 2 }])] }];
    const synced = syncPixelPicks({ width: 0, height: 32, basis: { width: 32, height: 32 }, layers });
    assert.equal(synced.ok, false);
    if (synced.ok) return;
    assert.deepEqual(synced.basis, { width: 32, height: 32 });
    assert.deepEqual(synced.layers[0]?.picks?.[0]?.cells, [{ x: 2, y: 2 }]);
    assert.equal(scalePickCell(1, 2, 3), 2);
  });

  it("records a missing basis without moving cells", () => {
    const layers: PixelPickLayerRef[] = [{ id: "head", kind: "pixel", picks: [markerAt([{ x: 5, y: 6 }])] }];
    const synced = syncPixelPicks({ width: 40, height: 40, basis: null, layers });
    assert.equal(synced.ok, true);
    if (!synced.ok) return;
    assert.deepEqual(synced.basis, { width: 40, height: 40 });
    assert.deepEqual(synced.layers[0]?.picks?.[0]?.cells, [{ x: 5, y: 6 }]);
  });

  it("collapses cells that land on one dot and does not copy another layer", () => {
    const head = markerAt([{ x: 1, y: 1 }, { x: 2, y: 1 }]);
    const body = markerAt([{ x: 4, y: 6 }]);
    body.id = 9;
    const layers: PixelPickLayerRef[] = [
      { id: "head", kind: "pixel", picks: [head] },
      { id: "body", kind: "pixel", picks: [body] },
    ];
    const synced = syncPixelPicks({ width: 16, height: 16, basis: { width: 32, height: 32 }, layers });
    assert.equal(synced.ok, true);
    if (!synced.ok) return;
    assert.deepEqual(synced.layers[0]?.picks?.[0]?.cells, [{ x: 1, y: 1 }]);
    assert.deepEqual(synced.layers[1]?.picks?.[0]?.cells, [{ x: 2, y: 3 }]);
    assert.notEqual(synced.layers[0]?.picks?.[0], synced.layers[1]?.picks?.[0]);
    assert.deepEqual(head.cells, [{ x: 1, y: 1 }, { x: 2, y: 1 }]);
    assert.equal(readLayerPicks([head])?.[0]?.cells[0]?.x, 1);
    assert.equal(readLayerPicks({ nope: true }), undefined);
    assert.deepEqual(readPickBasis({ width: 32, height: 24 }), { width: 32, height: 24 });
    assert.equal(readPickBasis({ width: 0, height: 24 }), null);
  });
});
