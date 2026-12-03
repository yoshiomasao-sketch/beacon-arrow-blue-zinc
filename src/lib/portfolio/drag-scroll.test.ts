import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DRAG_SCROLL_MARGIN, EDGE_SCROLL_MAX, dragScrollSpeed, dragScrollStep, dragScrollZone, edgeScrollStep } from "./drag-scroll.ts";

describe("gallery drag edge scroll", () => {
  it("shrinks the band on a short list", () => {
    assert.equal(dragScrollZone(800), 80);
    assert.equal(dragScrollZone(100), 25);
    assert.equal(dragScrollZone(0), 0);
  });

  it("is still at the inner edge and fastest at the screen edge", () => {
    assert.equal(dragScrollSpeed(200, 0, 600), 0);
    const inner = dragScrollSpeed(70, 0, 600);
    const edge = dragScrollSpeed(0, 0, 600);
    assert.ok(inner < 0 && inner > -840);
    assert.ok(Math.abs(edge) > Math.abs(inner));
    assert.equal(edge, -840);
    assert.equal(dragScrollSpeed(600, 0, 600), 840);
    assert.equal(dragScrollSpeed(-20, 0, 600), 0);
  });

  it("moves by elapsed time and stops at the ends", () => {
    assert.equal(dragScrollStep(0, 400, -840, 100), 0);
    assert.equal(dragScrollStep(380, 400, 840, 100), 400);
    const once = dragScrollStep(0, 5000, 840, 48);
    const split = [16, 16, 16].reduce((top, dt) => dragScrollStep(top, 5000, 840, dt), 0);
    assert.ok(Math.abs(once - split) < 0.01);
    assert.ok(once > 40 && once < 41);
    assert.equal(dragScrollStep(0, 5000, 840, 200), dragScrollStep(0, 5000, 840, 50));
  });
});

const box = { left: 0, top: 0, right: 200, bottom: 400 };

describe("edge scroll", () => {
  it("does not scroll a pointer sitting in the middle of the list", () => {
    assert.deepEqual(edgeScrollStep(box, { x: 100, y: 200 }, { x: true, y: true }), { x: 0, y: 0 });
  });

  it("scrolls faster as the pointer reaches the edge and keeps going just past it", () => {
    const inner = edgeScrollStep(box, { x: 100, y: DRAG_SCROLL_MARGIN - 8 }, { x: false, y: true });
    const edge = edgeScrollStep(box, { x: 100, y: 0 }, { x: false, y: true });
    const past = edgeScrollStep(box, { x: 100, y: -6 }, { x: false, y: true });
    assert.ok(inner.y < 0 && edge.y < inner.y);
    assert.equal(edge.y, -EDGE_SCROLL_MAX);
    assert.equal(past.y, -EDGE_SCROLL_MAX);
    assert.equal(inner.x, 0);
  });

  it("scrolls only the axis that actually overflows", () => {
    assert.deepEqual(edgeScrollStep(box, { x: 1, y: 200 }, { x: false, y: true }), { x: 0, y: 0 });
    const right = edgeScrollStep(box, { x: 200, y: 200 }, { x: true, y: false });
    assert.equal(right.x, EDGE_SCROLL_MAX);
    assert.equal(right.y, 0);
  });

  it("ignores a pointer far from the list", () => {
    assert.deepEqual(edgeScrollStep(box, { x: 100, y: 900 }, { x: true, y: true }), { x: 0, y: 0 });
    assert.deepEqual(edgeScrollStep(box, { x: 100, y: -900 }, { x: true, y: true }), { x: 0, y: 0 });
  });
});
