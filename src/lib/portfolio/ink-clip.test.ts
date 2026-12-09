import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pointInSelection } from "./ink-select.ts";
import { clipLassoToSheet, clipSegment, sheetLassoSelection, sheetRectSelection } from "./ink-clip.ts";

describe("sheet clipping keeps the real outside origin", () => {
  it("cuts a segment at the boundary instead of the first inside sample", () => {
    const hit = clipSegment({ x: -80, y: 40 }, { x: 50, y: 40 }, 200, 120);
    assert.ok(hit);
    assert.ok(Math.abs(hit.from.x) < 1e-6);
    assert.equal(hit.from.y, 40);
    assert.equal(hit.to.x, 50);
    assert.equal(hit.to.y, 40);
  });

  it("drops a segment that never touches the sheet", () => {
    assert.equal(clipSegment({ x: -40, y: -20 }, { x: -5, y: 10 }, 200, 120), null);
  });

  it("keeps an exit on the boundary", () => {
    const hit = clipSegment({ x: 20, y: 15 }, { x: 20, y: -30 }, 200, 120);
    assert.ok(hit);
    assert.equal(hit.from.x, 20);
    assert.equal(hit.from.y, 15);
    assert.equal(hit.to.x, 20);
    assert.ok(Math.abs(hit.to.y) < 1e-6);
  });

  it("selects the sheet overlap of a rectangle, not the entry point", () => {
    const rect = sheetRectSelection(-180, -90, 70, 40, 300, 200);
    assert.deepEqual(rect, { kind: "rect", x: 0, y: 0, w: 70, h: 40 });
    assert.equal(sheetRectSelection(-40, -30, -5, -2, 300, 200), null);
  });

  it("keeps the lasso overlap, including the sheet corner the pointer never entered through", () => {
    const raw = [
      { x: -40, y: -30 },
      { x: 80, y: -30 },
      { x: 80, y: 50 },
      { x: -40, y: 50 },
    ];
    const clipped = clipLassoToSheet(raw, 200, 160);
    assert.ok(clipped.every((point) => point.x >= -1e-6 && point.y >= -1e-6));
    const selection = sheetLassoSelection(raw, 200, 160);
    assert.equal(selection?.kind, "lasso");
    assert.equal(pointInSelection(selection!, 4, 4), true);
    assert.equal(pointInSelection(selection!, 70, 40), true);
    assert.equal(pointInSelection(selection!, 90, 40), false);
  });
});
