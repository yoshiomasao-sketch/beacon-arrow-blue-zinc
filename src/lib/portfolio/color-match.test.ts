import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COLOR_WEIGHT_DEFAULT,
  colorDistance,
  colorFeatureFromRgba,
  colorIndexPlan,
  colorSimilarity,
  colorSnapDrift,
  colorStamp,
  acceptColorPreview,
  colorPreviewSlice,
  galleryFromColorRanks,
  normalizeColorWeights,
  rankColorMatches,
} from "./color-match.ts";

function fill(width: number, height: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    data[index * 4] = r;
    data[index * 4 + 1] = g;
    data[index * 4 + 2] = b;
    data[index * 4 + 3] = a;
  }
  return data;
}

function split(width: number, height: number, flip: boolean): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const left = x < width / 2;
      const red = flip ? !left : left;
      const offset = (y * width + x) * 4;
      data[offset] = red ? 220 : 30;
      data[offset + 1] = 20;
      data[offset + 2] = red ? 30 : 220;
      data[offset + 3] = 255;
    }
  }
  return data;
}

describe("color match", () => {
  it("ignores clear pixels and ranks hue, then limits the list", () => {
    const red = colorFeatureFromRgba(fill(8, 8, 220, 20, 20), 8, 8);
    const blue = colorFeatureFromRgba(fill(8, 8, 20, 20, 220), 8, 8);
    const mixed = new Uint8ClampedArray(8 * 8 * 4);
    mixed.set(fill(8, 4, 220, 20, 20, 0));
    const lower = fill(8, 4, 20, 20, 220);
    for (let index = 0; index < lower.length; index += 1) mixed[8 * 4 * 4 + index] = lower[index]!;
    const clearBlue = colorFeatureFromRgba(mixed, 8, 8);
    assert.equal(colorSimilarity(red, red, COLOR_WEIGHT_DEFAULT), 1);
    assert.ok(colorSimilarity(clearBlue, blue, COLOR_WEIGHT_DEFAULT) > colorSimilarity(clearBlue, red, COLOR_WEIGHT_DEFAULT));
    assert.ok(colorDistance(red, blue, COLOR_WEIGHT_DEFAULT) > 0.2);
    const same = colorFeatureFromRgba(split(9, 9, false), 9, 9);
    const flipped = colorFeatureFromRgba(split(9, 9, true), 9, 9);
    assert.ok(colorSimilarity(same, same, COLOR_WEIGHT_DEFAULT) > colorSimilarity(same, flipped, COLOR_WEIGHT_DEFAULT));
    const ranked = rankColorMatches("q", red, [
      { id: "q", feature: red },
      { id: "near", feature: clearBlue },
      { id: "far", feature: blue },
      { id: "mid", feature: flipped },
    ], COLOR_WEIGHT_DEFAULT, 2);
    assert.equal(ranked.length, 2);
    assert.equal(ranked.some((item) => item.id === "q"), false);
    assert.ok(ranked[0]!.score >= ranked[1]!.score);
    assert.deepEqual(normalizeColorWeights({ hue: 0, sat: 0, val: 0, layout: 0 }), { hue: 0.25, sat: 0.25, val: 0.25, layout: 0.25 });
  });

  it("plans new, changed, failed, and deleted color rows", () => {
    const items = [
      { id: "new", stamp: colorStamp({ byteSize: 10, width: 4, height: 4 }) },
      { id: "kept", stamp: "8:2:2" },
      { id: "edit", stamp: "9:2:2" },
      { id: "bad", stamp: "3:1:1" },
    ];
    const plan = colorIndexPlan(items, [
      { id: "kept", stamp: "8:2:2", status: "ready" },
      { id: "edit", stamp: "8:2:2", status: "ready" },
      { id: "bad", stamp: "3:1:1", status: "failed" },
      { id: "gone", stamp: "1:1:1", status: "ready" },
    ]);
    assert.deepEqual(plan.analyze, ["new", "edit"]);
    assert.deepEqual(plan.drop, ["gone"]);
  });

  it("ranks a few hundred features from stored numbers only", () => {
    const query = colorFeatureFromRgba(fill(16, 16, 200, 40, 40), 16, 16);
    const pool = Array.from({ length: 300 }, (_, index) => ({
      id: `p${index}`,
      feature: colorFeatureFromRgba(fill(16, 16, index % 255, 40, (index * 3) % 255), 16, 16),
    }));
    const started = performance.now();
    const ranked = rankColorMatches("query", query, pool, COLOR_WEIGHT_DEFAULT, 20);
    const elapsed = performance.now() - started;
    assert.equal(ranked.length, 20);
    assert.ok(elapsed < 1000);
    const bytes = JSON.stringify(query).length;
    assert.ok(bytes < 2000);
  });

  it("shows the gallery in rank order and remembers the list settings to restore", () => {
    const items = [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
      { id: "q", name: "Q" },
      { id: "c", name: "C" },
    ];
    const shown = galleryFromColorRanks(items, [
      { id: "c", score: 0.9 },
      { id: "gone", score: 0.8 },
      { id: "a", score: 0.2 },
      { id: "q", score: 1 },
    ]);
    assert.deepEqual(shown.map((item) => item.id), ["c", "a", "q"]);
    assert.deepEqual(galleryFromColorRanks(items, shown.map((item) => ({ id: item.id, score: 1 })), "q").map((item) => item.id), ["q", "c", "a"]);
    assert.equal(galleryFromColorRanks(items, [
      { id: "q", score: 1 },
      { id: "c", score: 0.9 },
      { id: "a", score: 0.2 },
    ], "q").filter((item) => item.id === "q").length, 1);
    const snap = {
      folderId: "work",
      direction: "asc" as const,
      favoritesOnly: false,
      activeTagIds: ["red"],
      hiddenTagIds: [],
      tagMatch: "all" as const,
      hiddenFolderIds: ["old"],
    };
    assert.deepEqual(colorSnapDrift(snap, snap), []);
    assert.deepEqual(
      colorSnapDrift({ ...snap, folderId: "other", direction: "desc", favoritesOnly: true }, snap),
      ["folder", "direction", "favorites"],
    );
  });

  it("keeps the dialog preview at 12 and ignores a late result", () => {
    const query = colorFeatureFromRgba(fill(8, 8, 220, 20, 20), 8, 8);
    const pool = Array.from({ length: 20 }, (_, index) => ({
      id: `p${index}`,
      feature: colorFeatureFromRgba(fill(8, 8, 20 + index, 30, 200 - index), 8, 8),
    }));
    const all = rankColorMatches("q", query, pool, COLOR_WEIGHT_DEFAULT, 0);
    const listed = rankColorMatches("q", query, pool, COLOR_WEIGHT_DEFAULT, 50);
    const preview = colorPreviewSlice(all);
    assert.equal(all.length, 20);
    assert.equal(listed.length, 20);
    assert.equal(preview.length, 12);
    assert.deepEqual(preview.map((item) => item.id), all.slice(0, 12).map((item) => item.id));
    assert.equal(acceptColorPreview(1, 2), false);
    assert.equal(acceptColorPreview(3, 3), true);
    const hueOnly = { hue: 100, sat: 0, val: 0, layout: 0 };
    const layoutOnly = { hue: 0, sat: 0, val: 0, layout: 100 };
    const left = colorFeatureFromRgba(split(9, 9, false), 9, 9);
    const right = colorFeatureFromRgba(split(9, 9, true), 9, 9);
    const byHue = rankColorMatches("q", left, [
      { id: "same", feature: left },
      { id: "flip", feature: right },
    ], hueOnly, 0);
    const byLayout = rankColorMatches("q", left, [
      { id: "same", feature: left },
      { id: "flip", feature: right },
    ], layoutOnly, 0);
    assert.ok(byLayout[0]!.score - byLayout[1]!.score >= byHue[0]!.score - byHue[1]!.score);
  });
});
