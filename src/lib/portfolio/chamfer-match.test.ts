import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chamferMask, chamferScore, experimentShapeScore, placedBox } from "./chamfer-match.ts";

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

function frame(size: number, x0: number, y0: number, x1: number, y1: number): Uint8ClampedArray {
  return paint(size, size, (x, y) => {
    const inside = x >= x0 && x <= x1 && y >= y0 && y <= y1;
    return inside && (x <= x0 + 1 || x >= x1 - 1 || y <= y0 + 1 || y >= y1 - 1);
  });
}

describe("chamfer match", () => {
  it("scores the same outline at the top and a shifted one lower", () => {
    const box = frame(64, 16, 16, 48, 48);
    const same = chamferScore(chamferMask(box, 64, 64), chamferMask(box, 64, 64));
    const shifted = chamferScore(chamferMask(box, 64, 64), chamferMask(frame(64, 24, 20, 56, 52), 64, 64));
    const smaller = chamferScore(chamferMask(box, 64, 64), chamferMask(frame(64, 22, 22, 42, 42), 64, 64));
    assert.ok(same != null && same > 99);
    assert.ok(shifted != null && shifted < same && shifted > 40);
    assert.ok(smaller != null && smaller < same && smaller > 40);
  });

  it("does not treat a one-sided overlap as a full match", () => {
    const left = frame(64, 8, 16, 28, 48);
    const both = paint(64, 64, (x, y) => {
      const a = x >= 8 && x <= 28 && y >= 16 && y <= 48 && (x <= 9 || x >= 27 || y <= 17 || y >= 47);
      const b = x >= 40 && x <= 58 && y >= 16 && y <= 48 && (x <= 41 || x >= 57 || y <= 17 || y >= 47);
      return a || b;
    });
    const score = chamferScore(chamferMask(left, 64, 64), chamferMask(both, 64, 64));
    const moved = chamferScore(chamferMask(left, 64, 64), chamferMask(frame(64, 40, 16, 58, 48), 64, 64));
    assert.ok(score != null && score < 90);
    assert.ok(moved != null && moved < score);
  });

  it("refuses a blank image and keeps the aspect ratio", () => {
    const blank = paint(32, 32, () => false);
    const box = frame(32, 6, 6, 26, 26);
    assert.equal(chamferScore(chamferMask(blank, 32, 32), chamferMask(box, 32, 32)), null);
    assert.deepEqual(placedBox(256, 128), { x: 0, y: 32, w: 128, h: 64 });
    assert.deepEqual(placedBox(100, 200), { x: 32, y: 0, w: 64, h: 128 });
    assert.equal(experimentShapeScore(80, 40), 60);
  });
});
