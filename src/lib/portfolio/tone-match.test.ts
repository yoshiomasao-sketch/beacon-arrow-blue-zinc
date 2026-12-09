import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shapeToneScore, toneDistance, toneField, toneScores, toneStamp } from "./tone-match.ts";

function paint(width: number, height: number, pixel: (x: number, y: number) => [number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = pixel(x, y);
      const offset = (y * width + x) * 4;
      data[offset] = r;
      data[offset + 1] = g;
      data[offset + 2] = b;
      data[offset + 3] = 255;
    }
  }
  return data;
}

describe("tone match", () => {
  it("keeps direction when the whole picture gets brighter", () => {
    const dark = paint(64, 64, (x) => (x < 32 ? [20, 20, 20] : [180, 180, 180]));
    const light = paint(64, 64, (x) => (x < 32 ? [60, 60, 60] : [220, 220, 220]));
    const scores = toneScores(toneField(dark, 64, 64), toneField(light, 64, 64));
    assert.ok(scores.coarse != null && scores.coarse < 100);
    assert.equal(scores.direction, 100);
    assert.ok(scores.mixed != null && scores.mixed > scores.coarse!);
  });

  it("drops when light and dark trade places, and ignores hue", () => {
    const left = paint(64, 64, (x) => (x < 32 ? [240, 240, 240] : [10, 10, 10]));
    const right = paint(64, 64, (x) => (x < 32 ? [10, 10, 10] : [240, 240, 240]));
    const swapped = toneScores(toneField(left, 64, 64), toneField(right, 64, 64));
    assert.ok(swapped.coarse != null && swapped.coarse < 20);
    assert.ok(swapped.direction != null && swapped.direction < 20);
    const red = paint(32, 32, () => [200, 0, 0]);
    const green = paint(32, 32, () => [0, 102, 0]);
    const hue = toneScores(toneField(red, 32, 32), toneField(green, 32, 32));
    assert.ok(hue.mixed != null && hue.mixed > 99);
  });

  it("keeps a broad layout when only a thin line changes, and separates the two grids", () => {
    const plain = paint(64, 64, () => [180, 180, 180]);
    const lined = paint(64, 64, (x, y) => (x === 4 || y === 4 ? [0, 0, 0] : [180, 180, 180]));
    const thin = toneScores(toneField(plain, 64, 64), toneField(lined, 64, 64));
    assert.ok(thin.mixed != null && thin.mixed > 95);
    const stripes = paint(64, 64, (x) => (Math.floor(x / 4) % 2 === 0 ? [0, 0, 0] : [255, 255, 255]));
    const gray = paint(64, 64, () => [128, 128, 128]);
    const grids = toneScores(toneField(stripes, 64, 64), toneField(gray, 64, 64));
    assert.ok(grids.coarse != null && grids.fine != null && grids.coarse > grids.fine + 30);
  });

  it("skips flat neighbors and rescales the remaining weights", () => {
    const low = paint(32, 32, (x) => (x < 16 ? [100, 100, 100] : [105, 105, 105]));
    const high = paint(32, 32, (x) => (x < 16 ? [105, 105, 105] : [100, 100, 100]));
    const flat = toneScores(toneField(low, 32, 32), toneField(high, 32, 32));
    assert.equal(flat.direction, null);
    assert.ok(flat.coarse != null && flat.mixed != null);
    assert.ok(Math.abs(flat.mixed - flat.coarse) < 0.001);
    const split = toneField(paint(64, 64, (x) => (x < 32 ? [0, 0, 0] : [255, 255, 255])), 64, 64);
    const other = toneField(paint(64, 64, (x) => (x < 32 ? [0, 0, 0] : [200, 200, 200])), 64, 64);
    other.fine = other.fine.map(() => Number.NaN);
    const partial = toneScores(split, other);
    assert.equal(partial.fine, null);
    assert.ok(partial.coarse != null && partial.mixed != null);
    assert.ok(Math.abs(partial.mixed - (partial.coarse * 0.7 + 100 * 0.3)) < 0.001);
    assert.equal(shapeToneScore(80, 40), 60);
    assert.equal(toneStamp({ byteSize: 4, width: 8, height: 9 }), "4:8:9:t1");
    const same = toneField(low, 32, 32);
    assert.equal(toneDistance(same, same), 0);
    assert.equal(toneDistance(null, same), null);
    const empty = { coarse: same.coarse.map(() => Number.NaN), fine: same.fine.map(() => Number.NaN) };
    assert.equal(toneDistance(same, empty), null);
  });
});
