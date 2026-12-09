import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { COLOR_WEIGHT_DEFAULT, colorDistance, colorFeatureFromRgba } from "./color-match.ts";
import { aspectScore, blendTag, downsampleRgba, emptyShapeFeature, rankVisualMatches, scaledBox, scaleSpatial, searchMix, shapeDistance, shapeFeatureFromRgba, shapeGrids, shapeScore, tagJaccard, visualDistance } from "./shape-match.ts";
import { toneField } from "./tone-match.ts";

function paint(width: number, height: number, pixel: (x: number, y: number) => [number, number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = pixel(x, y);
      const offset = (y * width + x) * 4;
      data[offset] = r;
      data[offset + 1] = g;
      data[offset + 2] = b;
      data[offset + 3] = a;
    }
  }
  return data;
}

function lines(width: number, height: number, vertical: boolean, band: "all" | "top" | "bottom" | "center", rgb: [number, number, number] = [20, 20, 20]): Uint8ClampedArray {
  return paint(width, height, (x, y) => {
    const inBand =
      band === "all" ||
      (band === "top" && y < height / 2) ||
      (band === "bottom" && y >= height / 2) ||
      (band === "center" && x > width * 0.3 && x < width * 0.7 && y > height * 0.3 && y < height * 0.7);
    const on = inBand && (vertical ? x % 6 === 0 : y % 6 === 0);
    return on ? [rgb[0], rgb[1], rgb[2], 255] : [245, 245, 245, 255];
  });
}

describe("shape match", () => {
  it("mixes the total as 35% color, 50% shape, and 15% tone", () => {
    const parts = { direction: 1, spatial: 0, density: 0, region: 1, continuity: 0 };
    const color = colorDistance(
      colorFeatureFromRgba(paint(8, 8, () => [210, 30, 30, 255]), 8, 8),
      colorFeatureFromRgba(paint(8, 8, () => [30, 40, 210, 255]), 8, 8),
      COLOR_WEIGHT_DEFAULT,
    );
    assert.equal(visualDistance(color, null), color);
    const shapeOnly = shapeScore(parts);
    assert.equal(shapeOnly, 0.3 + 0.15);
    const withTone = visualDistance(color, parts, 0.4);
    assert.ok(Math.abs(withTone - (0.35 * color + 0.5 * shapeOnly + 0.15 * 0.4)) < 1e-12);
    const noTone = visualDistance(color, parts, null);
    assert.ok(Math.abs(noTone - (0.35 * color + 0.5 * shapeOnly) / 0.85) < 1e-12);
    const noShape = visualDistance(color, null, 0.4);
    assert.ok(Math.abs(noShape - (0.35 * color + 0.15 * 0.4) / 0.5) < 1e-12);
    const bins = (cells: number, bin: number) => {
      const data = Array.from({ length: cells * 8 }, () => 0);
      for (let cell = 0; cell < cells; cell += 1) data[cell * 8 + bin] = 1;
      return data;
    };
    const left = emptyShapeFeature();
    const right = emptyShapeFeature();
    left.grid2 = bins(4, 0);
    left.grid4 = bins(16, 0);
    right.grid2 = bins(4, 0);
    right.grid4 = bins(16, 0);
    left.coarse = { grid2: bins(4, 0), grid4: bins(16, 0) };
    right.coarse = { grid2: bins(4, 1), grid4: bins(16, 1) };
    left.fine = { grid2: bins(4, 0), grid4: bins(16, 0) };
    right.fine = { grid2: bins(4, 0), grid4: bins(16, 0) };
    assert.equal(scaleSpatial(left, right), 0.55);
    const colorMode = searchMix("color");
    assert.ok(Math.abs(colorMode.color - 0.5225) < 1e-12);
    assert.ok(Math.abs(colorMode.shape - 0.285) < 1e-12);
    assert.ok(Math.abs(colorMode.tone - 0.1425) < 1e-12);
    assert.equal(colorMode.aspect, 0.05);
    const layout = searchMix("layout");
    assert.ok(Math.abs(layout.color - 0.3325) < 1e-12);
    assert.ok(Math.abs(layout.shape - 0.475) < 1e-12);
    assert.ok(Math.abs(layout.tone - 0.1425) < 1e-12);
    const visual = visualDistance(color, parts, 0.4, colorMode);
    assert.ok(Math.abs(visual - (0.55 * color + 0.3 * shapeOnly + 0.15 * 0.4)) < 1e-12);
    const tagged = blendTag(visual, true, 0.5);
    assert.ok(Math.abs(tagged - (0.9 * visual + 0.1 * 0.5)) < 1e-12);
    assert.equal(blendTag(visual, false, 0.5), visual);
    assert.equal(blendTag(visual, true, null), visual);
    const missingTone = visualDistance(color, parts, null, searchMix("layout"));
    assert.ok(Math.abs(blendTag(missingTone, true, 1) - missingTone * 0.9) < 1e-12);
  });

  it("scores shared tags with Jaccard and skips a side that has none", () => {
    assert.equal(tagJaccard(["a", "b", "a"], ["b", "a"]), 1);
    assert.equal(tagJaccard(["person", "woman", "uniform"], ["person", "woman", "swim"]), 0.5);
    assert.equal(tagJaccard(["person"], ["building"]), 0);
    assert.equal(tagJaccard([], ["person"]), null);
    assert.equal(tagJaccard(["person"], []), null);
    assert.equal(tagJaccard([], []), null);
  });

  it("scores frame shape by log ratio and leaves a missing size out", () => {
    assert.equal(aspectScore(100, 200, 1000, 2000), 100);
    assert.equal(aspectScore(2, 1, 1, 2), aspectScore(1, 2, 2, 1));
    assert.ok(Math.abs((aspectScore(2, 1, 1, 2) ?? 0) - 25) < 1e-9);
    assert.ok(Math.abs((aspectScore(1, 1, 2, 1) ?? 0) - 50) < 1e-9);
    const wide = aspectScore(4, 1, 1, 1) ?? 0;
    const mild = aspectScore(2, 1, 1, 1) ?? 0;
    assert.ok(wide < mild && mild < 100);
    assert.equal(aspectScore(0, 10, 1, 1), null);
    assert.equal(aspectScore(10, 0, 1, 1), null);
    const parts = { direction: 0, spatial: 0, density: 0, region: null, continuity: null };
    const shares = searchMix("layout");
    const withFrame = visualDistance(0.2, parts, 0.4, shares, 0);
    assert.ok(Math.abs(withFrame - (0.3325 * 0.2 + 0.475 * shapeScore(parts) + 0.1425 * 0.4)) < 1e-12);
    const colorMode = searchMix("color");
    const colorFrame = visualDistance(0.2, parts, 0.4, colorMode, 0.5);
    const colorVisual = 0.5225 * 0.2 + 0.285 * shapeScore(parts) + 0.1425 * 0.4 + 0.05 * 0.5;
    assert.ok(Math.abs(colorFrame - colorVisual) < 1e-12);
    assert.ok(Math.abs(blendTag(colorFrame, true, 0) - (0.9 * colorVisual + 0.1)) < 1e-12);
    assert.equal(blendTag(colorFrame, false, 0), colorFrame);
    const dropped = visualDistance(0.2, parts, null, shares, null);
    assert.ok(Math.abs(dropped - (0.3325 * 0.2 + 0.475 * shapeScore(parts)) / (0.3325 + 0.475)) < 1e-12);
    const color = colorFeatureFromRgba(paint(8, 8, () => [40, 40, 40, 255]), 8, 8);
    const shape = shapeFeatureFromRgba(paint(8, 8, () => [40, 40, 40, 255]), 8, 8);
    const pool = [
      { id: "same", color, shape, width: 200, height: 100 },
      { id: "other", color, shape, width: 100, height: 200 },
      { id: "blank", color, shape },
    ];
    const ranked = rankVisualMatches("q", color, shape, pool, COLOR_WEIGHT_DEFAULT, 0, null, "layout", false, [], { width: 1000, height: 500 });
    assert.deepEqual(ranked.map((item) => item.id), ["same", "blank", "other"]);
    assert.ok(ranked[0]!.score > ranked[1]!.score && ranked[1]!.score > ranked[2]!.score);
    const blind = rankVisualMatches("q", color, shape, pool, COLOR_WEIGHT_DEFAULT, 0);
    assert.deepEqual(blind.map((item) => item.id), ["blank", "other", "same"]);
  });

  it("matches line direction and layout without using color", () => {
    const wide = 48;
    const high = 48;
    const horizontal = shapeFeatureFromRgba(lines(wide, high, false, "all"), wide, high);
    const vertical = shapeFeatureFromRgba(lines(wide, high, true, "all"), wide, high);
    const horizontalBlue = shapeFeatureFromRgba(lines(wide, high, false, "all", [30, 40, 210]), wide, high);
    const top = shapeFeatureFromRgba(lines(wide, high, false, "top"), wide, high);
    const bottom = shapeFeatureFromRgba(lines(wide, high, false, "bottom"), wide, high);
    const center = shapeFeatureFromRgba(lines(wide, high, true, "center"), wide, high);
    const spread = shapeFeatureFromRgba(lines(wide, high, true, "all"), wide, high);
    const same = shapeDistance(horizontal, horizontalBlue);
    const turned = shapeDistance(horizontal, vertical);
    const moved = shapeDistance(top, bottom);
    assert.ok(same.direction < 0.08);
    assert.ok(turned.direction > 0.45);
    assert.ok(moved.direction < turned.direction);
    assert.ok(moved.spatial > moved.direction);
    assert.ok(shapeDistance(center, spread).density > shapeDistance(horizontal, horizontalBlue).density);
    const bytes = JSON.stringify(horizontal).length;
    assert.ok(bytes < 4000);
  });

  it("ranks a matching outline above a matching color when both features exist", () => {
    const wide = 48;
    const high = 48;
    const redVertical = {
      color: colorFeatureFromRgba(lines(wide, high, true, "all", [210, 30, 30]), wide, high),
      shape: shapeFeatureFromRgba(lines(wide, high, true, "all", [210, 30, 30]), wide, high),
    };
    const blueVertical = {
      color: colorFeatureFromRgba(lines(wide, high, true, "all", [30, 40, 210]), wide, high),
      shape: shapeFeatureFromRgba(lines(wide, high, true, "all", [30, 40, 210]), wide, high),
    };
    const redHorizontal = {
      color: colorFeatureFromRgba(lines(wide, high, false, "all", [210, 30, 30]), wide, high),
      shape: shapeFeatureFromRgba(lines(wide, high, false, "all", [210, 30, 30]), wide, high),
    };
    const colorOnly = colorDistance(redVertical.color, blueVertical.color, COLOR_WEIGHT_DEFAULT);
    const colorSameShape = colorDistance(redVertical.color, redHorizontal.color, COLOR_WEIGHT_DEFAULT);
    assert.ok(colorOnly > colorSameShape);
    const combinedOutline = visualDistance(colorOnly, shapeDistance(redVertical.shape, blueVertical.shape));
    const combinedColor = visualDistance(colorSameShape, shapeDistance(redVertical.shape, redHorizontal.shape));
    assert.ok(combinedOutline < combinedColor);
    const ranked = rankVisualMatches("q", redVertical.color, redVertical.shape, [
      { id: "q", ...redVertical },
      { id: "outline", ...blueVertical },
      { id: "color", ...redHorizontal },
      { id: "plain", color: redHorizontal.color, shape: null },
    ], COLOR_WEIGHT_DEFAULT, 0);
    assert.deepEqual(ranked.map((item) => item.id), ["plain", "outline", "color"]);
    const outline = ranked.find((item) => item.id === "outline");
    const color = ranked.find((item) => item.id === "color");
    assert.ok(outline && color && outline.score > color.score);
  });

  it("ranks a saved light layout without rereading pixels", () => {
    const color = colorFeatureFromRgba(paint(8, 8, () => [40, 40, 40, 255]), 8, 8);
    const shape = shapeFeatureFromRgba(paint(8, 8, () => [40, 40, 40, 255]), 8, 8);
    const dark = toneField(paint(32, 32, (x) => (x < 16 ? [10, 10, 10, 255] : [220, 220, 220, 255])), 32, 32);
    const flipped = toneField(paint(32, 32, (x) => (x < 16 ? [220, 220, 220, 255] : [10, 10, 10, 255])), 32, 32);
    const ranked = rankVisualMatches("q", color, shape, [
      { id: "q", color, shape, tone: dark },
      { id: "near", color, shape, tone: dark },
      { id: "far", color, shape, tone: flipped },
      { id: "wait", color, shape, tone: null },
    ], COLOR_WEIGHT_DEFAULT, 0, dark);
    assert.deepEqual(ranked.map((item) => item.id), ["near", "wait", "far"]);
    assert.ok(ranked[0]!.score > ranked[2]!.score);
  });

  it("separates where a shape sits and how large it is", () => {
    const size = 64;
    const frame = (x0: number, y0: number, x1: number, y1: number) =>
      paint(size, size, (x, y) => {
        const inside = x >= x0 && x <= x1 && y >= y0 && y <= y1;
        const edge = inside && (x <= x0 + 1 || x >= x1 - 1 || y <= y0 + 1 || y >= y1 - 1);
        return edge ? [0, 0, 0, 255] : [255, 255, 255, 255];
      });
    const center = shapeFeatureFromRgba(frame(18, 18, 46, 46), size, size);
    const again = shapeFeatureFromRgba(frame(18, 18, 46, 46), size, size);
    const left = shapeFeatureFromRgba(frame(4, 22, 24, 42), size, size);
    const right = shapeFeatureFromRgba(frame(40, 22, 60, 42), size, size);
    const upper = shapeFeatureFromRgba(frame(22, 4, 42, 24), size, size);
    const lower = shapeFeatureFromRgba(frame(22, 40, 42, 60), size, size);
    const small = shapeFeatureFromRgba(frame(28, 28, 36, 36), size, size);
    const wide = shapeFeatureFromRgba(frame(6, 26, 58, 38), size, size);
    const tall = shapeFeatureFromRgba(frame(26, 6, 38, 58), size, size);
    const pair = paint(size, size, (x, y) => {
      const box = (x0: number, y0: number, x1: number, y1: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && (x <= x0 + 1 || x >= x1 - 1 || y <= y0 + 1 || y >= y1 - 1);
      return box(6, 24, 22, 40) || box(42, 24, 58, 40) ? [0, 0, 0, 255] : [255, 255, 255, 255];
    });
    const split = shapeFeatureFromRgba(pair, size, size);
    const blank = shapeFeatureFromRgba(paint(size, size, () => [255, 255, 255, 255]), size, size);
    const noisy = paint(size, size, (x, y) => {
      const inside = x >= 18 && x <= 46 && y >= 18 && y <= 46;
      const edge = inside && (x <= 19 || x >= 45 || y <= 19 || y >= 45);
      return edge || (x === 1 && y === 1) ? [0, 0, 0, 255] : [255, 255, 255, 255];
    });
    const speck = shapeFeatureFromRgba(noisy, size, size);
    assert.ok(center.region);
    assert.ok(Math.abs(center.region.cx - 0.5) < 0.08);
    assert.ok(Math.abs(center.region.cy - 0.5) < 0.08);
    assert.ok((shapeDistance(center, again).region ?? 1) < 0.05);
    assert.ok((left.region?.cx ?? 1) < (right.region?.cx ?? 0));
    assert.ok((upper.region?.cy ?? 1) < (lower.region?.cy ?? 0));
    assert.ok((small.region?.area ?? 1) < (center.region?.area ?? 0));
    assert.ok((wide.region?.spanX ?? 0) > (wide.region?.spanY ?? 1));
    assert.ok((tall.region?.spanY ?? 0) > (tall.region?.spanX ?? 1));
    assert.ok((split.region?.spanX ?? 0) > (center.region?.spanX ?? 1));
    assert.equal(blank.region, null);
    assert.equal(shapeDistance(center, blank).region, null);
    const kept = shapeScore(shapeDistance(center, left));
    const without = shapeScore({ ...shapeDistance(center, left), region: null });
    assert.notEqual(kept, without);
    assert.ok(speck.region);
    assert.ok(Math.abs((speck.region?.spanX ?? 0) - (center.region?.spanX ?? 1)) < 0.12);
  });

  it("separates one long outline from many short pieces", () => {
    const size = 64;
    const closed = shapeFeatureFromRgba(
      paint(size, size, (x, y) => {
        const edge = (x >= 16 && x <= 48 && y >= 16 && y <= 48 && (x <= 18 || x >= 46 || y <= 18 || y >= 46));
        return edge ? [0, 0, 0, 255] : [255, 255, 255, 255];
      }),
      size,
      size,
    );
    const many = shapeFeatureFromRgba(
      paint(size, size, (x, y) => {
        const boxes = [
          [6, 6, 16, 16],
          [24, 6, 34, 16],
          [42, 6, 52, 16],
          [6, 26, 16, 36],
          [42, 26, 52, 36],
          [6, 46, 16, 56],
          [24, 46, 34, 56],
          [42, 46, 52, 56],
        ];
        const on = boxes.some(([x0, y0, x1, y1]) => x >= x0! && x <= x1! && y >= y0! && y <= y1! && (x <= x0! + 1 || x >= x1! - 1 || y <= y0! + 1 || y >= y1! - 1));
        return on ? [0, 0, 0, 255] : [255, 255, 255, 255];
      }),
      size,
      size,
    );
    const longLine = shapeFeatureFromRgba(
      paint(size, size, (x, y) => (y >= 30 && y <= 32 && x >= 4 && x <= 60 ? [0, 0, 0, 255] : [255, 255, 255, 255])),
      size,
      size,
    );
    const dashes = shapeFeatureFromRgba(
      paint(size, size, (x, y) => {
        const on = y >= 30 && y <= 32 && x >= 4 && x <= 60 && Math.floor((x - 4) / 8) % 2 === 0;
        return on ? [0, 0, 0, 255] : [255, 255, 255, 255];
      }),
      size,
      size,
    );
    const specks = shapeFeatureFromRgba(
      paint(size, size, (x, y) => (x % 11 === 2 && y % 11 === 2 ? [0, 0, 0, 255] : [255, 255, 255, 255])),
      size,
      size,
    );
    assert.ok(closed.continuity);
    assert.ok(many.continuity);
    assert.ok(longLine.continuity);
    assert.ok(dashes.continuity);
    assert.ok(specks.continuity);
    assert.ok(closed.continuity.largest > 0.4);
    assert.ok(many.continuity.count > closed.continuity.count + 0.4);
    assert.ok(many.continuity.largest < closed.continuity.largest);
    assert.ok(many.continuity.groups > closed.continuity.groups);
    assert.ok(longLine.continuity.chain > dashes.continuity.chain + 0.2);
    const sameInk = shapeDistance(longLine, dashes);
    assert.ok((sameInk.continuity ?? 0) > (sameInk.direction ?? 1));
    assert.ok((specks.continuity?.smallShare ?? 0) > 0.8);
    assert.ok((specks.continuity?.largest ?? 1) < 0.08);
    const blank = shapeFeatureFromRgba(paint(size, size, () => [255, 255, 255, 255]), size, size);
    assert.equal(blank.continuity, null);
    assert.equal(shapeDistance(closed, blank).continuity, null);
    const full = shapeScore(shapeDistance(closed, many));
    const dropped = shapeScore({ ...shapeDistance(closed, many), continuity: null });
    assert.notEqual(full, dropped);
  });

  it("keeps the big shape at 32px and the small marks at 128px", () => {
    const size = 128;
    const square = (extra: boolean, box: [number, number, number, number]) =>
      paint(size, size, (x, y) => {
        const [x0, y0, x1, y1] = box;
        const frame = x >= x0 && x <= x1 && y >= y0 && y <= y1 && (x <= x0 + 3 || x >= x1 - 3 || y <= y0 + 3 || y >= y1 - 3);
        const hair = extra && y > y0 + 16 && y < y1 - 16 && x > x0 + 16 && x < x1 - 16 && y % 9 === 0 && x % 2 === 0;
        return frame || hair ? [0, 0, 0, 255] : [255, 255, 255, 255];
      });
    const view = (data: Uint8ClampedArray) => {
      const standardBox = scaledBox(size, size, 64);
      assert.ok(standardBox);
      const standard = downsampleRgba(data, size, size, standardBox.width, standardBox.height);
      const feature = shapeFeatureFromRgba(standard, standardBox.width, standardBox.height);
      const coarseBox = scaledBox(standardBox.width, standardBox.height, 32);
      assert.ok(coarseBox);
      const small = downsampleRgba(standard, standardBox.width, standardBox.height, coarseBox.width, coarseBox.height);
      feature.coarse = shapeGrids(shapeFeatureFromRgba(small, coarseBox.width, coarseBox.height));
      feature.fine = shapeGrids(shapeFeatureFromRgba(data, size, size));
      return feature;
    };
    const plain = view(square(false, [24, 24, 104, 104]));
    const detailed = view(square(true, [24, 24, 104, 104]));
    const top = view(paint(size, size, (x, y) => (y < 64 && y % 6 === 0 ? [0, 0, 0, 255] : [255, 255, 255, 255])));
    const bottom = view(paint(size, size, (x, y) => (y >= 64 && y % 6 === 0 ? [0, 0, 0, 255] : [255, 255, 255, 255])));
    const smallShape = view(square(false, [48, 48, 80, 80]));
    const only = (feature: typeof plain, grids: { grid2: number[]; grid4: number[] }) => ({ ...feature, grid2: grids.grid2, grid4: grids.grid4, coarse: null, fine: null });
    const coarseGap = scaleSpatial(only(plain, plain.coarse!), only(detailed, detailed.coarse!));
    const fineGap = scaleSpatial(only(plain, plain.fine!), only(detailed, detailed.fine!));
    const mixed = scaleSpatial(plain, detailed);
    assert.ok(coarseGap < fineGap);
    assert.ok(mixed < fineGap);
    assert.ok(mixed - coarseGap < fineGap - mixed);
    const layout = scaleSpatial(only(top, top.coarse!), only(bottom, bottom.coarse!));
    assert.ok(layout > 0.25);
    assert.ok(shapeDistance(smallShape, plain).direction < 0.55);
    assert.ok(plain.coarse!.grid2.some((value) => value > 0));
    const noFine = scaleSpatial({ ...plain, fine: null }, { ...detailed, fine: null });
    const oneFine = scaleSpatial(plain, { ...detailed, fine: null });
    assert.equal(oneFine, noFine);
    assert.notEqual(mixed, noFine);
    assert.equal(scaledBox(64, 64, 128), null);
  });

  it("ranks without eye or face features", () => {
    const source = readFileSync(new URL("./shape-match.ts", import.meta.url), "utf8");
    const rank = source.slice(source.indexOf("export function rankVisualMatches"));
    assert.equal(rank.includes("eye"), false);
    assert.equal(rank.includes("face"), false);
    assert.equal(source.includes("eye-match"), false);
    const panel = readFileSync(new URL("../../components/portfolio/color-match-panel.tsx", import.meta.url), "utf8");
    for (const word of ["detectEyes", "applyEyeRanks", "eyeBonus", "目の特徴を比較", "検出過程", "analyzeFaceCandidates", "extractSkinRegions", "extractAltCandidates"]) {
      assert.equal(panel.includes(word), false, word);
    }
    const verify = readFileSync(new URL("../../components/portfolio/shape-verify-panel.tsx", import.meta.url), "utf8");
    assert.equal(verify.includes("detectEyes"), false);
    assert.equal(verify.includes("目・顔"), false);
  });
});
