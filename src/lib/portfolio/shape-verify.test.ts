import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shapeDistance, shapeFeatureFromRgba, shapeGrids, shapeStamp } from "./shape-match.ts";
import { fineState, layoutScores, savedShape, verifyRanks, visibleWindow } from "./shape-verify.ts";

function paint(width: number, height: number, on: (x: number, y: number) => boolean): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const dark = on(x, y);
      data[offset] = dark ? 0 : 255;
      data[offset + 1] = dark ? 0 : 255;
      data[offset + 2] = dark ? 0 : 255;
      data[offset + 3] = 255;
    }
  }
  return data;
}

describe("shape verify", () => {
  it("matches the live layout score and skips a one-sided 128px view", () => {
    const box = paint(48, 48, (x, y) => x > 10 && x < 36 && y > 10 && y < 36 && (x < 14 || x > 32 || y < 14 || y > 32));
    const other = paint(48, 48, (x, y) => y > 8 && y < 16);
    const query = shapeFeatureFromRgba(box, 48, 48);
    const candidate = shapeFeatureFromRgba(other, 48, 48);
    query.coarse = shapeGrids(query);
    candidate.coarse = shapeGrids(candidate);
    query.fine = shapeGrids(query);
    const scores = layoutScores(query, candidate);
    assert.equal(scores.mixed, 1 - shapeDistance(query, candidate).spatial);
    assert.equal(scores.fine, null);
    assert.equal(scores.standard, 1 - shapeDistance({ ...query, coarse: null, fine: null }, { ...candidate, coarse: null, fine: null }).spatial);
    assert.ok(scores.coarse != null);
  });

  it("tells a missing analysis from a thumbnail that is too small", () => {
    const meta = { byteSize: 10, width: 40, height: 40 };
    const feature = shapeFeatureFromRgba(paint(16, 16, (x) => x === 4), 16, 16);
    assert.equal(fineState(meta, null), "pending");
    assert.equal(fineState(meta, { stamp: "old", status: "ready", feature }), "pending");
    assert.equal(fineState(meta, { stamp: shapeStamp(meta), status: "failed", feature: null }), "failed");
    assert.equal(fineState(meta, { stamp: shapeStamp(meta), status: "ready", feature }), "skipped");
    feature.fine = shapeGrids(feature);
    assert.equal(fineState(meta, { stamp: shapeStamp(meta), status: "ready", feature }), "ready");
    assert.equal(savedShape(meta, { stamp: "old", status: "ready", feature }), null);
  });

  it("keeps tie order by id", () => {
    const ranked = verifyRanks([
      { id: "b", standard: 0.5, mixed: 0.4 },
      { id: "a", standard: 0.5, mixed: 0.4 },
      { id: "c", standard: 0.2, mixed: 0.9 },
    ]);
    const byId = new Map(ranked.map((row) => [row.id, row]));
    assert.equal(byId.get("a")?.standardRank, 1);
    assert.equal(byId.get("b")?.standardRank, 2);
    assert.equal(byId.get("c")?.mixedRank, 1);
    assert.equal(byId.get("c")?.delta, 2);
    const again = verifyRanks([
      { id: "c", standard: 0.2, mixed: 0.9 },
      { id: "a", standard: 0.5, mixed: 0.4 },
      { id: "b", standard: 0.5, mixed: 0.4 },
    ]);
    const key = (row: { id: string; standardRank: number; mixedRank: number; delta: number }) => [row.id, row.standardRank, row.mixedRank, row.delta];
    assert.deepEqual(again.map(key).sort(), ranked.map(key).sort());
  });

  it("draws only the visible part of a long library", () => {
    const first = visibleWindow(1000, 4, 0, 400, 100);
    assert.equal(first.start, 0);
    assert.ok(first.end < 80);
    const later = visibleWindow(1000, 4, 1000, 400, 100);
    assert.ok(later.start > first.start);
    assert.ok(later.end - later.start < 80);
    assert.equal(visibleWindow(3, 4, 0, 400, 100).end, 3);
  });
});
