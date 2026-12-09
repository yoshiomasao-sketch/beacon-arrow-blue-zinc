import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PIXEL_CLEAR,
  PIXEL_DEFAULT_INDEX,
  PIXEL_PALETTE,
  PIXEL_SIZES,
  blitContain,
  composeImportedDots,
  trimStampPixels,
  paintStamp,
  stampOrigin,
  nextStampName,
  parseStampList,
  encodeStampList,
  bresenham,
  containFit,
  createPixels,
  approxColorBands,
  exportFrame,
  fitPixelZoom,
  fitPixelHeight,
  fitPixelSquare,
  importCanvasSize,
  floodFill,
  isPixelSize,
  type InkPick,
  pixelBackdrop,
  nearestAlphaPercent,
  paletteIndex,
  pixelRect,
  placeSlice,
  readPixel,
  samePixel,
  slideRect,
  writePixel,
  alphaByte,
  alphaSwatch,
  bakeOpaque,
  canvasHasInk,
  clampZoom,
  clearPixels,
  collectUsedColors,
  fillRect,
  floodAlpha,
  floodRgb,
  createPixelEditLog,
  historyPixelDiffFromLog,
  applyPixelEditLog,
  editScanLength,
  hasPartialAlpha,
  clearTransparencyEdits,
  isPaletteMono,
  movePixels,
  lassoMask,
  magicWandMask,
  colorSelectMask,
  replaceRgb,
  commitPerfectPixel,
  notePerfectStep,
  applyPixelGradient,
  gradientSpanCells,
  selectionGridEdges,
  slideLasso,
  clearSelection,
  clonePixelSelection,
  fillSelection,
  moveSelectionPixels,
  selectionHas,
  invertPixelSelection,
  selectDrawnPixels,
  clampFollowMenu,
  moveTabOrder,
  movePixelTab,
  nextPixelFolderName,
  normalizePixelTabs,
  orderedPixelTabIds,
  placeNewPixelTab,
  notePixelHistory,
  panAfterZoom,
  viewCellToLogical,
  viewPointToLogical,
  viewSpanLeft,
  PIXEL_PALETTE_ORDER,
  previewAlpha,
  redoPixelHistory,
  rememberColor,
  rememberDrop,
  rememberUsedColor,
  inkKey,
  parsePixelInk,
  encodePixelInk,
  ellipseOutline,
  ellipseFill,
  rectOutline,
  rectFill,
  shapeCells,
  paintShape,
  paintEllipse,
  reflectPixel,
  clipAxisLine,
  symmetryGuidePath,
  symmetricStampCells,
  symmetryStepCells,
  symmetryCursorAfter,
  symmetryAxisOf,
  flipSelectionHorizontal,
  mirrorSelectionHorizontal,
  clipHas,
  copyPixelSelection,
  duplicatePixelTabName,
  emptyPixelHistory,
  pastedSelection,
  stampPixelClip,
  commitFloatMove,
  undoPixelHistory,
  historyRedoChangedIds,
  restoreHistoryLayerPixels,
  historyPixelDiff,
  historyPixelDiffBytes,
  historyPixelDiffSize,
  historyPixelDiffPrefersFull,
  countChangedPixels,
  applyHistoryPixelDiff,
  invertHistoryPixelDiff,
  PIXEL_HISTORY_LIMIT,
  type HistoryPixelDiff,
  warpPixels,
  warpEdge,
  warpCorners,
  warpRotateHandles,
  warpHandleAtPoint,
  warpLockedScales,
  warpSetWidth,
  dotWarpScale,
  canvasAnchorOffset,
  canvasPreviewFrame,
  clampCanvasEdge,
  canvasSizeChoices,
  newCanvasSize,
  newTabEdge,
  PIXEL_CANVAS_LIMIT,
  resizePixelCanvas,
  shiftPixelSelection,
  opaquePixelBounds,
  cropPixelCanvas,
  PIXEL_DROP_CAP,
  splitUsedColors,
  usedSwatchOrder,
  usesOffCube,
  writeAlpha,
  writeRgb,
  PIXEL_PRIMARY_CAP,
  blendPixelOver,
  scalePixelsNearest,
  pixelExportFileName,
  encodeRgbaPng,
  isPixelExportScale,
  compositePixelLayers,
  compositePixelRect,
  unionPixelRect,
  overviewRasterSize,
  overviewDirtyRect,
  overviewSourceRect,
  overviewSampleCell,
  sampleOverviewBlock,
  scaleOverviewPixels,
  reuseSizedBuffer,
  writeOverviewPixels,
  singleOpaquePixelBuffer,
  mergeVisiblePair,
  stampLayerPixels,
  nextPixelLayerName,
  pixelOutline,
  nextOutlineLayerName,
  unionOpaqueBounds,
  moveLayerIndex,
  duplicateLayerBelow,
  blendPixelOverOpacity,
  projectImagePlane,
  stampGuideBrush,
  moveImageSelection,
  selectionCoversCanvas,
  decodeRgbaPng,
  clampLayerOpacity,
  pixelLayerPlane,
  shiftContentPlane,
  rebasePixelRest,
  buildReducedPalette,
  cloneReducedPalette,
  normalPaletteColors,
  parseReducedPalette,
  planReducedImage,
  applyReducedImage,
  applyCheckerDither,
  applyEdgePreserve,
  gradeReducePixels,
  prepareReduceWork,
  prepareReducePalette,
  prepareCheckerDither,
  applyCheckerDitherPlan,
  prepareEdgePreserve,
  applyEdgePreservePlan,
  opaqueFitsSlots,
  fitReducedGradient,
  constrainChangedRgb,
  reducedCustomized,
  replaceExactRgb,
  restoreRemappedRgb,
  rgbKey,
  nearestReducedRgb,
  snapChangedRgb,
  applyRgbSwaps,
  encodePaletteBank,
  emptyPaletteBank,
  paletteSlotSwaps,
  parsePaletteBank,
  putPaletteBank,
  initialPaletteReady,
  emptyRecolorTrail,
  noteRecolorTrail,
  redoRecolorTrail,
  resetRecolorTrail,
  undoRecolorTrail,
} from "./pixel-board.ts";
import { PALETTE_PRESETS } from "./pixel-presets.ts";

function chebyshev(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function solid(width: number, height: number, color: { r: number; g: number; b: number; a: number }): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = color.r;
    data[i * 4 + 1] = color.g;
    data[i * 4 + 2] = color.b;
    data[i * 4 + 3] = color.a;
  }
  return data;
}

describe("pixel board", () => {
  it("offers square sizes from 32 to 256 in steps of 32", () => {
    assert.deepEqual(PIXEL_SIZES, [32, 64, 96, 128, 160, 192, 224, 256]);
    assert.equal(isPixelSize(64), true);
    assert.equal(isPixelSize(48), false);
    assert.equal(isPixelSize(256), true);
    assert.equal(isPixelSize(512), false);
    assert.equal(pixelBackdrop("white"), "white");
    assert.equal(pixelBackdrop("green"), "green");
    assert.equal(pixelBackdrop("black"), "black");
    assert.equal(pixelBackdrop("checker"), "checker");
    assert.equal(pixelBackdrop(""), "checker");
  });

  it("places a sheet slice at the top-left without scaling", () => {
    assert.equal(fitPixelSquare(20, 16), 32);
    assert.equal(fitPixelSquare(32, 32), 32);
    assert.equal(fitPixelSquare(256, 1), 256);
    assert.equal(fitPixelSquare(257, 8), null);
    assert.equal(importCanvasSize(20, 16), 32);
    assert.equal(importCanvasSize(33, 10), 64);
    assert.equal(importCanvasSize(256, 256), 256);
    assert.equal(importCanvasSize(257, 8), 256);
    assert.equal(importCanvasSize(400, 800), 256);
    assert.equal(importCanvasSize(0, 10), null);
    assert.equal(importCanvasSize(Number.NaN, 10), null);
    const src = solid(4, 2, { r: 10, g: 20, b: 30, a: 255 });
    const copy = new Uint8ClampedArray(src);
    const fitted = blitContain(src, 4, 2, importCanvasSize(4, 2) ?? 0);
    assert.notEqual(fitted, src);
    assert.deepEqual(Array.from(src), Array.from(copy));
    assert.equal(fitted.length, 32 * 32 * 4);
    const slice = new Uint8ClampedArray(2 * 1 * 4);
    slice.set([9, 8, 7, 128, 1, 2, 3, 64]);
    const placed = placeSlice(slice, 2, 1, 32);
    assert.equal(placed.length, 32 * 32 * 4);
    assert.deepEqual(Array.from(placed.subarray(0, 8)), [9, 8, 7, 128, 1, 2, 3, 64]);
    assert.equal(placed[8], 0);
    assert.equal(placed[32 * 4 + 3], 0);
  });

  it("keeps a 512-color opaque cube and a separate clear color", () => {
    assert.equal(PIXEL_PALETTE.length, 512);
    assert.equal(new Set(PIXEL_PALETTE.map((color) => `${color.r},${color.g},${color.b},${color.a}`)).size, 512);
    assert.ok(PIXEL_PALETTE.every((color) => color.a === 255));
    assert.deepEqual(PIXEL_PALETTE[PIXEL_DEFAULT_INDEX], { r: 219, g: 36, b: 36, a: 255 });
    assert.deepEqual(PIXEL_CLEAR, { r: 0, g: 0, b: 0, a: 0 });
  });

  it("draws a continuous line with no skipped cells", () => {
    const flat = bresenham(0, 0, 5, 0);
    assert.deepEqual(
      flat.map((point) => point.x),
      [0, 1, 2, 3, 4, 5],
    );
    const diagonal = bresenham(0, 0, 7, 3);
    assert.equal(diagonal[0]?.x, 0);
    assert.equal(diagonal.at(-1)?.x, 7);
    assert.equal(diagonal.at(-1)?.y, 3);
    for (let i = 1; i < diagonal.length; i += 1) {
      assert.equal(chebyshev(diagonal[i - 1]!, diagonal[i]!), 1);
    }
  });

  it("floods only the 4-connected region, including transparency", () => {
    const size = 4;
    const data = createPixels(size);
    writePixel(data, size, 1, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(data, size, 0, 1, { r: 1, g: 0, b: 0, a: 255 });
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    const painted = floodFill(data, size, 0, 0, blue);
    assert.equal(painted, 1);
    assert.ok(samePixel(readPixel(data, size, 0, 0), blue));
    assert.equal(readPixel(data, size, 1, 1).a, 0);
    assert.equal(readPixel(data, size, 3, 3).a, 0);
    const rest = floodFill(data, size, 3, 3, blue);
    assert.equal(rest, 13);
    assert.equal(readPixel(data, size, 1, 0).r, 1);
    assert.equal(floodFill(data, size, 0, 0, blue), 0);
  });

  it("fits inside the square without upscaling and leaves transparent margins", () => {
    const wide = containFit(200, 100, 64);
    assert.ok(wide.scale < 1);
    assert.ok(wide.scale <= 1);
    assert.equal(wide.dw, 64);
    assert.equal(wide.dh, 32);
    assert.equal(wide.ox, 0);
    assert.equal(wide.oy, 16);

    const small = containFit(20, 10, 64);
    assert.equal(small.scale, 1);
    assert.equal(small.dw, 20);
    assert.equal(small.dh, 10);
    assert.equal(small.ox, 22);
    assert.equal(small.oy, 27);

    const red = { r: 200, g: 10, b: 10, a: 255 };
    const src = solid(10, 10, red);
    const fitted = blitContain(src, 10, 10, 32);
    const frame = exportFrame(fitted, 32);
    assert.equal(frame.width, 32);
    assert.equal(frame.height, 32);
    assert.equal(frame.rgba.length, 32 * 32 * 4);
    assert.equal(readPixel(fitted, 32, 0, 0).a, 0);
    assert.ok(samePixel(readPixel(fitted, 32, 11, 11), red));
    let opaque = 0;
    for (let i = 3; i < fitted.length; i += 4) if ((fitted[i] ?? 0) > 0) opaque += 1;
    assert.equal(opaque, 100);
  });

  it("fits a rectangle, keeps aspect, and refuses a short buffer in the composite", () => {
    const portrait = containFit(40, 10, 32, 64);
    assert.ok(portrait.scale < 1);
    assert.equal(portrait.scale, 32 / 40);
    assert.equal(portrait.dw, 32);
    assert.equal(portrait.dh, 8);
    assert.equal(portrait.ox, 0);
    assert.equal(portrait.oy, 28);

    const landscape = containFit(10, 40, 64, 32);
    assert.equal(landscape.scale, 32 / 40);
    assert.equal(landscape.dw, 8);
    assert.equal(landscape.dh, 32);
    assert.equal(landscape.ox, 28);
    assert.equal(landscape.oy, 0);

    const small = containFit(8, 4, 32, 64);
    assert.equal(small.scale, 1);
    assert.equal(small.dw, 8);
    assert.equal(small.dh, 4);
    assert.equal(small.ox, 12);
    assert.equal(small.oy, 30);
    assert.deepEqual(containFit(200, 100, 64), containFit(200, 100, 64, 64));

    const red = { r: 200, g: 10, b: 10, a: 255 };
    const src = solid(8, 4, red);
    const fitted = blitContain(src, 8, 4, 16, 32);
    assert.equal(fitted.length, 16 * 32 * 4);
    const fit = containFit(8, 4, 16, 32);
    assert.equal(fit.scale, 1);
    const span = { width: 16, height: 32 };
    assert.deepEqual(readPixel(fitted, span, fit.ox, fit.oy), red);
    assert.equal(readPixel(fitted, span, 0, 0).a, 0);
    assert.equal(readPixel(fitted, span, 15, 31).a, 0);
    let opaque = 0;
    for (let i = 3; i < fitted.length; i += 4) if ((fitted[i] ?? 0) > 0) opaque += 1;
    assert.equal(opaque, 32);

    const wideSrc = solid(20, 10, red);
    const wide = blitContain(wideSrc, 20, 10, 8, 20);
    assert.equal(wide.length, 8 * 20 * 4);
    const placed = containFit(20, 10, 8, 20);
    assert.ok(placed.scale < 1);
    assert.equal(placed.dw, 8);
    assert.equal(placed.dh, 4);
    const wideSpan = { width: 8, height: 20 };
    assert.equal(readPixel(wide, wideSpan, 0, 0).a, 0);
    assert.equal(readPixel(wide, wideSpan, placed.ox, placed.oy).a, 255);
    assert.equal(readPixel(wide, wideSpan, placed.ox + placed.dw - 1, placed.oy + placed.dh - 1).a, 255);

    const squareOnly = blitContain(src, 8, 4, 16);
    assert.equal(squareOnly.length, 16 * 16 * 4);
    const shown = compositePixelLayers([{ id: "ink", visible: true, pixels: fitted }], 16, 32);
    assert.equal(shown.length, 16 * 32 * 4);
    assert.deepEqual(readPixel(shown, span, fit.ox, fit.oy), red);
    const skipped = compositePixelLayers([{ id: "ink", visible: true, pixels: squareOnly }], 16, 32);
    assert.equal(readPixel(skipped, span, fit.ox, fit.oy).a, 0);
    const other = createPixels(16, 32);
    writePixel(other, span, 1, 1, { r: 0, g: 0, b: 255, a: 255 });
    const kept = compositePixelLayers(
      [
        { id: "ink", visible: true, pixels: fitted },
        { id: "other", visible: true, pixels: other },
      ],
      16,
      32,
    );
    assert.deepEqual(readPixel(kept, span, 1, 1), { r: 0, g: 0, b: 255, a: 255 });
    assert.deepEqual(readPixel(kept, span, fit.ox, fit.oy), red);
  });

  it("keeps a transparent source cell transparent and does not enlarge it", () => {
    const src = solid(2, 2, { r: 0, g: 180, b: 20, a: 255 });
    src[3] = 0;
    const fitted = blitContain(src, 2, 2, 8);
    assert.equal(readPixel(fitted, 8, 0, 0).a, 0);
    assert.equal(readPixel(fitted, 8, 3, 3).a, 0);
    assert.equal(readPixel(fitted, 8, 4, 3).a, 255);
    assert.equal(readPixel(fitted, 8, 4, 3).g, 180);
    assert.equal(readPixel(fitted, 8, 5, 3).a, 0);
    assert.equal(containFit(2, 2, 8).scale, 1);
  });

  it("uses an integer display zoom and never changes the pixel count", () => {
    assert.equal(fitPixelZoom(100, 64), 1);
    assert.equal(fitPixelZoom(512, 64), 8);
    assert.equal(fitPixelZoom(10000, 32), 32);
    assert.equal(fitPixelHeight(400, 64), 6);
    assert.equal(fitPixelHeight(40, 64), 1);
    assert.equal(fitPixelHeight(2000, 10), 32);
    assert.equal(fitPixelHeight(0, 64), 1);
    const tiny = new Uint8ClampedArray([
      9, 8, 7, 255, 1, 2, 3, 255,
      4, 5, 6, 0, 10, 11, 12, 255,
    ]);
    const placed = blitContain(tiny, 2, 2, 64);
    const fit = containFit(2, 2, 64);
    assert.equal(fit.dw, 2);
    assert.equal(fit.dh, 2);
    const at = (fit.oy * 64 + fit.ox) * 4;
    assert.equal(placed[at], 9);
    assert.equal(placed[at + 1], 8);
    assert.equal(placed[at + 3], 255);
    assert.equal(placed[at + 4], 1);
    assert.equal(placed[(fit.oy + 1) * 64 * 4 + fit.ox * 4 + 3], 0);
    const data = createPixels(64);
    writePixel(data, 64, 3, 4, { r: 1, g: 2, b: 3, a: 255 });
    const frame = exportFrame(data, 64);
    assert.equal(frame.width, 64);
    assert.equal(frame.height, 64);
    assert.equal(readPixel(frame.rgba, 64, 3, 4).b, 3);
  });

  it("extracts painted RGB once and ignores clear cells", () => {
    const data = createPixels(3);
    writePixel(data, 3, 0, 0, { r: 10, g: 20, b: 30, a: 0 });
    writePixel(data, 3, 1, 0, { r: 10, g: 20, b: 30, a: 80 });
    writePixel(data, 3, 2, 0, { r: 10, g: 20, b: 30, a: 200 });
    writePixel(data, 3, 0, 1, { r: 1, g: 2, b: 3, a: 255 });
    writePixel(data, 3, 1, 1, { r: 1, g: 2, b: 3, a: 255 });
    writePixel(data, 3, 2, 1, { r: 10, g: 20, b: 30, a: 255 });
    const used = collectUsedColors(data, 3);
    assert.equal(used.length, 2);
    assert.deepEqual(used[0], { r: 10, g: 20, b: 30, a: 255 });
    assert.deepEqual(used[1], { r: 1, g: 2, b: 3, a: 255 });
    assert.equal(usesOffCube(data), true);
    const split = splitUsedColors(used);
    assert.equal(split.primary.length, 2);
    assert.equal(split.more.length, 0);
    assert.equal(split.extra.length, PIXEL_PALETTE.length);
    assert.equal(split.extra.some((color) => color.r === 10 && color.g === 20 && color.b === 30), false);
    const again = rememberColor(used, { r: 9, g: 9, b: 9, a: 255 });
    assert.equal(again.length, 3);
    assert.equal(rememberColor(again, { r: 9, g: 9, b: 9, a: 128 }).length, 3);
    const many = Array.from({ length: PIXEL_PRIMARY_CAP + 2 }, (_, index) => ({
      r: index & 255,
      g: (index >> 8) & 255,
      b: 3,
      a: 255,
    }));
    const capped = splitUsedColors(many);
    assert.equal(capped.primary.length, PIXEL_PRIMARY_CAP);
    assert.equal(capped.more.length, 2);
    assert.equal(capped.more[1]?.r, 1);
    assert.equal(capped.more[1]?.g, 1);
    assert.equal(capped.more[1]?.b, 3);
    assert.equal(capped.extra.length, PIXEL_PALETTE.length);
  });

  it("keeps RGB when only the alpha changes", () => {
    const data = createPixels(2);
    writePixel(data, 2, 0, 0, { r: 40, g: 50, b: 60, a: 255 });
    assert.equal(alphaByte(10), 230);
    assert.equal(alphaByte(50), 128);
    assert.equal(alphaByte(90), 26);
    assert.ok(alphaSwatch(90).b < alphaSwatch(10).b);
    assert.equal(writeAlpha(data, 2, 0, 0, alphaByte(50)), true);
    assert.deepEqual(readPixel(data, 2, 0, 0), { r: 40, g: 50, b: 60, a: 128 });
    assert.equal(writeAlpha(data, 2, 1, 1, 128), false);
    assert.equal(readPixel(data, 2, 1, 1).a, 0);
    const painted = floodAlpha(data, 2, 0, 0, alphaByte(90));
    assert.equal(painted, 1);
    assert.deepEqual(readPixel(data, 2, 0, 0), { r: 40, g: 50, b: 60, a: alphaByte(90) });
    assert.equal(hasPartialAlpha(data), true);
    assert.equal(canvasHasInk(data), true);
    const flat = bakeOpaque(data);
    assert.equal(readPixel(flat, 2, 0, 0).a, 255);
    assert.equal(readPixel(flat, 2, 0, 0).r, 40);
    assert.equal(readPixel(data, 2, 0, 0).a, alphaByte(90));
    assert.equal(readPixel(flat, 2, 1, 1).a, 0);
    const ghost = previewAlpha(data, 2);
    assert.equal(readPixel(data, 2, 0, 0).r, 40);
    assert.ok(readPixel(ghost, 2, 0, 0).b > readPixel(ghost, 2, 0, 0).r);
    assert.equal(readPixel(ghost, 2, 1, 1).a, 0);
  });

  it("clears transparency edits without changing the picture", () => {
    const data = createPixels(2);
    writePixel(data, 2, 0, 0, { r: 40, g: 50, b: 60, a: 255 });
    writePixel(data, 2, 1, 0, { r: 9, g: 8, b: 7, a: 255 });
    writePixel(data, 2, 0, 1, { r: 1, g: 2, b: 3, a: 0 });
    assert.equal(writeAlpha(data, 2, 0, 0, alphaByte(50)), true);
    const before = new Uint8ClampedArray(data);
    const cleared = clearTransparencyEdits(data);
    assert.ok(cleared);
    assert.deepEqual(readPixel(cleared!, 2, 0, 0), { r: 40, g: 50, b: 60, a: 255 });
    assert.deepEqual(readPixel(cleared!, 2, 1, 0), { r: 9, g: 8, b: 7, a: 255 });
    assert.deepEqual(readPixel(cleared!, 2, 0, 1), { r: 1, g: 2, b: 3, a: 0 });
    assert.equal(readPixel(cleared!, 2, 1, 1).a, 0);
    assert.deepEqual(Array.from(data), Array.from(before));
    assert.equal(hasPartialAlpha(cleared!), false);
    assert.equal(clearTransparencyEdits(cleared!), null);
    let inkBefore = 0;
    let inkAfter = 0;
    for (let index = 3; index < before.length; index += 4) {
      if ((before[index] ?? 0) > 0) inkBefore += 1;
      if ((cleared![index] ?? 0) > 0) inkAfter += 1;
      assert.equal(cleared![index - 3], before[index - 3]);
      assert.equal(cleared![index - 2], before[index - 2]);
      assert.equal(cleared![index - 1], before[index - 1]);
      if ((before[index] ?? 0) === 0 || (before[index] ?? 0) === 255) assert.equal(cleared![index], before[index]);
    }
    assert.equal(inkAfter, inkBefore);
  });

  it("snaps a selection to whole pixels and keeps edits inside it", () => {
    assert.deepEqual(pixelRect(0.2, 0.4, 2.1, 1.2, 4), { x: 0, y: 0, w: 3, h: 2 });
    assert.equal(pixelRect(-4, -4, -1, -1, 4)?.x, 0);
    const data = createPixels(4);
    writePixel(data, 4, 0, 0, { r: 9, g: 8, b: 7, a: 255 });
    writePixel(data, 4, 1, 0, { r: 9, g: 8, b: 7, a: 200 });
    writePixel(data, 4, 3, 3, { r: 1, g: 2, b: 3, a: 255 });
    const rect = pixelRect(0, 0, 1, 0, 4)!;
    clearPixels(data, 4, rect, "rgba");
    assert.equal(readPixel(data, 4, 0, 0).a, 0);
    assert.equal(readPixel(data, 4, 1, 0).a, 0);
    assert.equal(readPixel(data, 4, 3, 3).r, 1);
    const alpha = createPixels(3);
    writePixel(alpha, 3, 0, 0, { r: 4, g: 5, b: 6, a: 128 });
    writePixel(alpha, 3, 1, 0, { r: 4, g: 5, b: 6, a: 255 });
    clearPixels(alpha, 3, null, "alpha");
    assert.deepEqual(readPixel(alpha, 3, 0, 0), { r: 4, g: 5, b: 6, a: 255 });
    assert.equal(readPixel(alpha, 3, 2, 2).a, 0);
    fillRect(alpha, 3, pixelRect(0, 0, 2, 0, 3)!, { r: 0, g: 0, b: 0, a: 26 }, "alpha");
    assert.equal(readPixel(alpha, 3, 0, 0).a, 26);
    assert.equal(readPixel(alpha, 3, 0, 0).r, 4);
    assert.equal(readPixel(alpha, 3, 2, 0).a, 0);
    const moved = createPixels(4);
    writePixel(moved, 4, 0, 0, { r: 10, g: 0, b: 0, a: 255 });
    writePixel(moved, 4, 1, 0, { r: 0, g: 10, b: 0, a: 255 });
    const next = movePixels(moved, 4, pixelRect(0, 0, 1, 0, 4)!, 1, 0, "rgba");
    assert.deepEqual(next, { x: 1, y: 0, w: 2, h: 1 });
    assert.equal(readPixel(moved, 4, 0, 0).a, 0);
    assert.equal(readPixel(moved, 4, 1, 0).r, 10);
    assert.equal(readPixel(moved, 4, 2, 0).g, 10);
    assert.deepEqual(slideRect({ x: 2, y: 2, w: 2, h: 2 }, 5, -9, 4), { x: 2, y: 0, w: 2, h: 2 });
    const off = createPixels(3);
    writePixel(off, 3, 2, 0, { r: 3, g: 3, b: 3, a: 255 });
    movePixels(off, 3, pixelRect(2, 0, 2, 0, 3)!, 2, 0, "rgba");
    assert.equal(readPixel(off, 3, 2, 0).a, 0);
    assert.equal(canvasHasInk(off), false);
    const ghost = createPixels(3);
    writePixel(ghost, 3, 0, 0, { r: 8, g: 0, b: 0, a: 26 });
    writePixel(ghost, 3, 1, 0, { r: 0, g: 8, b: 0, a: 255 });
    movePixels(ghost, 3, pixelRect(0, 0, 0, 0, 3)!, 1, 0, "alpha");
    assert.deepEqual(readPixel(ghost, 3, 0, 0), { r: 8, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(ghost, 3, 1, 0), { r: 0, g: 8, b: 0, a: 26 });
    assert.equal(nearestAlphaPercent(255), null);
    assert.equal(nearestAlphaPercent(0), null);
    assert.equal(nearestAlphaPercent(128), 50);
    assert.equal(paletteIndex({ r: 219, g: 36, b: 36 }), PIXEL_DEFAULT_INDEX);
    assert.equal(paletteIndex({ r: 1, g: 2, b: 3 }), null);
    const lasso = lassoMask(
      [
        { x: 1, y: 1 },
        { x: 4, y: 1 },
        { x: 4, y: 3 },
        { x: 1, y: 3 },
      ],
      8,
    );
    assert.equal(lasso?.kind, "lasso");
    if (lasso?.kind !== "lasso") return;
    assert.equal(selectionHas(lasso, 2, 2, 8), true);
    const outline = selectionGridEdges(lasso, 8);
    const hasEdge = (x0: number, y0: number, x1: number, y1: number) =>
      outline.some((edge) => edge.x0 === x0 && edge.y0 === y0 && edge.x1 === x1 && edge.y1 === y1);
    assert.equal(hasEdge(2, 1, 3, 1), true);
    assert.equal(hasEdge(2, 2, 3, 2), false);
    assert.equal(hasEdge(2, 2, 2, 3), false);
    assert.equal(selectionHas(lasso, 0, 0, 8), false);
    assert.equal(selectionHas(lasso, 1, 1, 8), true);
    assert.equal(selectionHas(lasso, 4, 2, 8), true);
    const curve = lassoMask(
      [
        { x: 2, y: 0 },
        { x: 4, y: 1 },
        { x: 3, y: 3 },
        { x: 1, y: 2 },
      ],
      6,
    );
    assert.equal(curve?.kind, "lasso");
    const block = selectionGridEdges({ kind: "rect", rect: { x: 1, y: 1, w: 2, h: 2 } }, 6);
    const blockHas = (x0: number, y0: number, x1: number, y1: number) =>
      block.some((edge) => edge.x0 === x0 && edge.y0 === y0 && edge.x1 === x1 && edge.y1 === y1);
    assert.equal(blockHas(1, 1, 2, 1), true);
    assert.equal(blockHas(1, 2, 2, 2), false);
    assert.equal(blockHas(2, 1, 2, 2), false);
    assert.equal(block.length, 8);
    const picture = createPixels(8);
    writePixel(picture, 8, 2, 2, { r: 9, g: 1, b: 1, a: 255 });
    writePixel(picture, 8, 0, 0, { r: 3, g: 3, b: 3, a: 255 });
    writePixel(picture, 8, 2, 2, { r: 9, g: 1, b: 1, a: 120 });
    clearSelection(picture, 8, lasso, "alpha");
    assert.equal(readPixel(picture, 8, 2, 2).a, 255);
    assert.equal(readPixel(picture, 8, 2, 2).r, 9);
    assert.equal(readPixel(picture, 8, 0, 0).a, 255);
    writePixel(picture, 8, 2, 2, { r: 9, g: 1, b: 1, a: 255 });
    clearSelection(picture, 8, lasso, "rgba");
    assert.equal(readPixel(picture, 8, 2, 2).a, 0);
    assert.equal(readPixel(picture, 8, 0, 0).r, 3);
    fillSelection(picture, 8, lasso, { r: 0, g: 8, b: 0, a: 255 }, "rgba");
    assert.equal(readPixel(picture, 8, 2, 2).g, 8);
    assert.equal(readPixel(picture, 8, 0, 0).r, 3);
    const slid = slideLasso(lasso, 10, 0, 8);
    assert.equal(slid.kind === "lasso" && slid.bounds.w === lasso.bounds.w && slid.bounds.x === 8 - lasso.bounds.w, true);
    const moving = createPixels(8);
    writePixel(moving, 8, 2, 2, { r: 4, g: 0, b: 0, a: 255 });
    writePixel(moving, 8, 0, 0, { r: 7, g: 7, b: 7, a: 255 });
    const movedLasso = moveSelectionPixels(moving, 8, lasso, 1, 0, "rgba");
    assert.equal(readPixel(moving, 8, 2, 2).a, 0);
    assert.equal(readPixel(moving, 8, 3, 2).r, 4);
    assert.equal(readPixel(moving, 8, 0, 0).r, 7);
    assert.equal(movedLasso?.kind === "lasso" && selectionHas(movedLasso, 3, 2, 8), true);
    const faded = createPixels(8);
    const dot = new Uint8Array(64);
    dot[2 * 8 + 2] = 1;
    const one = { kind: "lasso" as const, mask: dot, bounds: { x: 2, y: 2, w: 1, h: 1 } };
    writePixel(faded, 8, 2, 2, { r: 5, g: 0, b: 0, a: 40 });
    writePixel(faded, 8, 3, 2, { r: 1, g: 2, b: 3, a: 255 });
    moveSelectionPixels(faded, 8, one, 1, 0, "alpha");
    assert.equal(readPixel(faded, 8, 2, 2).a, 255);
    assert.equal(readPixel(faded, 8, 2, 2).r, 5);
    assert.equal(readPixel(faded, 8, 3, 2).a, 40);
    assert.equal(readPixel(faded, 8, 3, 2).r, 1);
  });

  it("selects only the 4-connected region of one color", () => {
    const size = 6;
    const data = createPixels(size);
    const paint = (x: number, y: number, color: { r: number; g: number; b: number; a: number }) => writePixel(data, size, x, y, color);
    const red = { r: 200, g: 10, b: 10, a: 255 };
    const green = { r: 10, g: 180, b: 20, a: 255 };
    const redSoft = { r: 200, g: 10, b: 10, a: 128 };
    paint(1, 1, red);
    paint(2, 1, red);
    paint(1, 2, red);
    paint(2, 2, red);
    paint(4, 1, red);
    paint(2, 3, green);
    paint(3, 3, red);
    paint(3, 4, red);
    paint(0, 4, redSoft);
    paint(1, 4, red);
    const before = new Uint8ClampedArray(data);
    const region = magicWandMask(data, size, 2, 1);
    assert.equal(region?.kind, "lasso");
    if (region?.kind !== "lasso") return;
    assert.deepEqual(data, before);
    assert.equal(selectionHas(region, 1, 1, size), true);
    assert.equal(selectionHas(region, 2, 2, size), true);
    assert.equal(selectionHas(region, 3, 3, size), false);
    assert.equal(selectionHas(region, 4, 1, size), false);
    assert.equal(selectionHas(region, 2, 3, size), false);
    assert.equal(selectionHas(region, 3, 4, size), false);
    assert.equal(selectionHas(region, 1, 4, size), false);
    assert.equal(selectionHas(region, 0, 4, size), false);
    const diagonal = magicWandMask(data, size, 3, 4);
    assert.equal(diagonal && selectionHas(diagonal, 3, 4, size), true);
    assert.equal(diagonal && selectionHas(diagonal, 3, 3, size), true);
    assert.equal(diagonal && selectionHas(diagonal, 2, 2, size), false);
    assert.equal(diagonal && selectionHas(diagonal, 2, 3, size), false);
    assert.equal(diagonal && selectionHas(diagonal, 4, 1, size), false);
    const soft = magicWandMask(data, size, 0, 4);
    assert.equal(soft && selectionHas(soft, 0, 4, size), true);
    assert.equal(soft && selectionHas(soft, 1, 4, size), false);
    const hole = createPixels(5);
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        if (x === 1 && y === 1) continue;
        writePixel(hole, 5, x + 1, y + 1, red);
      }
    }
    writePixel(hole, 5, 2, 2, green);
    const ring = magicWandMask(hole, 5, 1, 1);
    assert.equal(ring && selectionHas(ring, 1, 1, 5), true);
    assert.equal(ring && selectionHas(ring, 3, 3, 5), true);
    assert.equal(ring && selectionHas(ring, 2, 2, 5), false);
    assert.equal(ring && selectionHas(ring, 1, 2, 5), true);
    const edges = selectionGridEdges(ring, 5);
    const shares = edges.some((edge) => edge.x0 === 1 && edge.y0 === 2 && edge.x1 === 2 && edge.y1 === 2);
    assert.equal(shares, false);
    const around = createPixels(4);
    for (let x = 0; x < 4; x += 1) writePixel(around, 4, x, 0, red);
    writePixel(around, 4, 3, 1, red);
    for (let x = 0; x < 4; x += 1) writePixel(around, 4, x, 2, red);
    const wrapped = magicWandMask(around, 4, 0, 0);
    let count = 0;
    if (wrapped?.kind === "lasso") {
      for (let index = 0; index < wrapped.mask.length; index += 1) if (wrapped.mask[index] === 1) count += 1;
    }
    assert.equal(count, 9);
    const clear = createPixels(3);
    writePixel(clear, 3, 0, 0, { r: 4, g: 5, b: 6, a: 0 });
    writePixel(clear, 3, 1, 0, { r: 9, g: 9, b: 9, a: 0 });
    writePixel(clear, 3, 2, 0, { r: 1, g: 2, b: 3, a: 255 });
    writePixel(clear, 3, 0, 1, { r: 1, g: 2, b: 3, a: 80 });
    const beforeClear = new Uint8ClampedArray(clear);
    assert.equal(magicWandMask(clear, 3, 0, 0), null);
    assert.deepEqual(clear, beforeClear);
    const alone = magicWandMask(clear, 3, 0, 1);
    assert.equal(alone && selectionHas(alone, 0, 1, 3), true);
    assert.equal(alone && selectionHas(alone, 0, 0, 3), false);
    assert.equal(alone && selectionHas(alone, 2, 0, 3), false);
    const edgeDot = magicWandMask(clear, 3, 2, 0);
    assert.equal(edgeDot && selectionHas(edgeDot, 2, 0, 3), true);
    assert.equal(edgeDot && selectionHas(edgeDot, 1, 0, 3), false);
    if (!region) return;
    const edited = new Uint8ClampedArray(data);
    clearSelection(edited, size, region, "rgba");
    assert.equal(readPixel(edited, size, 2, 1).a, 0);
    assert.equal(readPixel(edited, size, 4, 1).r, 200);
    fillSelection(edited, size, region, green, "rgba");
    assert.equal(readPixel(edited, size, 1, 2).g, 180);
    assert.equal(readPixel(edited, size, 4, 1).r, 200);
    const moved = moveSelectionPixels(edited, size, region, 1, 0, "rgba");
    assert.equal(readPixel(edited, size, 1, 2).a, 0);
    assert.equal(readPixel(edited, size, 2, 2).g, 180);
    assert.equal(moved && selectionHas(moved, 2, 2, size), true);
    assert.equal(moved && selectionHas(moved, 3, 1, size), true);
    assert.equal(moved && selectionHas(moved, 5, 1, size), false);
    assert.equal(readPixel(edited, size, 4, 1).r, 200);
    const full = createPixels(32);
    for (let index = 0; index < full.length; index += 4) {
      full[index] = index % 3 === 0 ? 8 : 1;
      full[index + 3] = 255;
    }
    const picked = magicWandMask(full, 32, 0, 0);
    let pickedCount = 0;
    const seen = new Uint8Array(32 * 32);
    const stack = [0, 0];
    const target = readPixel(full, 32, 0, 0);
    while (stack.length > 0) {
      const py = stack.pop() ?? 0;
      const px = stack.pop() ?? 0;
      if (px < 0 || py < 0 || px >= 32 || py >= 32 || seen[py * 32 + px]) continue;
      seen[py * 32 + px] = 1;
      if (!samePixel(readPixel(full, 32, px, py), target)) continue;
      pickedCount += 1;
      stack.push(px - 1, py, px + 1, py, px, py - 1, px, py + 1);
    }
    let maskCount = 0;
    if (picked?.kind === "lasso") {
      for (let index = 0; index < picked.mask.length; index += 1) if (picked.mask[index] === 1) maskCount += 1;
    }
    assert.equal(maskCount, pickedCount);
    assert.equal(magicWandMask(data, size, -1, 0), null);
  });

  it("keeps a follow menu under the selection and inside the stage", () => {
    const fitted = clampFollowMenu(10, 20, 400, 300, 120, 40);
    assert.deepEqual(fitted, { left: 10, top: 24 });
    const low = clampFollowMenu(10, 140, 400, 300, 120, 40);
    assert.equal(low.left, 10);
    assert.equal(low.top, 300 / 2 - 6 - 40);
    const lifted = clampFollowMenu(10, 40, 400, 300, 120, 40);
    assert.equal(lifted.top, 44);
    const wide = clampFollowMenu(180, 0, 400, 300, 120, 40);
    assert.equal(wide.left, 400 / 2 - 6 - 120);
    assert.equal(wide.top, 4);
    const unmeasured = clampFollowMenu(10, 140, 400, 300, 0, 0);
    assert.deepEqual(unmeasured, { left: 10, top: 144 });
  });

  it("inverts a selection mask without turning a solid remainder into a lasso", () => {
    const size = 4;
    const rect = { kind: "rect" as const, rect: { x: 0, y: 0, w: 2, h: 4 } };
    const inverted = invertPixelSelection(rect, size);
    assert.equal(inverted?.kind, "rect");
    if (inverted?.kind !== "rect") return;
    assert.deepEqual(inverted.rect, { x: 2, y: 0, w: 2, h: 4 });
    const hole = { kind: "rect" as const, rect: { x: 1, y: 1, w: 1, h: 1 } };
    const around = invertPixelSelection(hole, size);
    assert.equal(around?.kind, "lasso");
    assert.equal(around ? selectionHas(around, 1, 1, size) : true, false);
    assert.equal(around ? selectionHas(around, 0, 0, size) : false, true);
    assert.equal(around ? selectionHas(around, 3, 3, size) : false, true);
    const pixels = createPixels(size);
    writePixel(pixels, size, 0, 0, { r: 9, g: 8, b: 7, a: 255 });
    const again = invertPixelSelection(rect, size);
    assert.equal(readPixel(pixels, size, 0, 0).r, 9);
    assert.equal(again?.kind, "rect");
  });

  it("selects every pixel of the clicked color, including ones that do not touch", () => {
    const size = 6;
    const data = createPixels(size);
    const red = { r: 200, g: 10, b: 10, a: 255 };
    const green = { r: 10, g: 180, b: 20, a: 255 };
    const redSoft = { r: 200, g: 10, b: 10, a: 128 };
    writePixel(data, size, 1, 1, red);
    writePixel(data, size, 4, 1, red);
    writePixel(data, size, 5, 5, red);
    writePixel(data, size, 2, 3, green);
    writePixel(data, size, 0, 4, redSoft);
    const before = new Uint8ClampedArray(data);
    const picked = colorSelectMask(data, size, 4, 1);
    assert.equal(picked?.kind, "lasso");
    if (picked?.kind !== "lasso") return;
    assert.deepEqual(data, before);
    assert.equal(selectionHas(picked, 1, 1, size), true);
    assert.equal(selectionHas(picked, 4, 1, size), true);
    assert.equal(selectionHas(picked, 5, 5, size), true);
    assert.equal(selectionHas(picked, 2, 3, size), false);
    assert.equal(selectionHas(picked, 0, 4, size), false);
    assert.equal(selectionHas(picked, 0, 0, size), false);
    const edges = selectionGridEdges(picked, size);
    assert.equal(edges.length, 12);
    writePixel(data, size, 2, 1, red);
    const joined = colorSelectMask(data, size, 1, 1);
    const joinedEdges = selectionGridEdges(joined, size);
    const between = joinedEdges.some((edge) => edge.x0 === 2 && edge.y0 === 1 && edge.x1 === 2 && edge.y1 === 2);
    assert.equal(between, false);
    assert.equal(joined && selectionHas(joined, 5, 5, size), true);
    const soft = colorSelectMask(data, size, 0, 4);
    assert.equal(soft && selectionHas(soft, 0, 4, size), true);
    assert.equal(soft && selectionHas(soft, 1, 1, size), false);
    const clear = createPixels(3);
    writePixel(clear, 3, 0, 0, { r: 4, g: 5, b: 6, a: 0 });
    writePixel(clear, 3, 2, 2, { r: 9, g: 9, b: 9, a: 0 });
    writePixel(clear, 3, 1, 1, red);
    const empty = colorSelectMask(clear, 3, 0, 0);
    assert.equal(empty && selectionHas(empty, 0, 0, 3), true);
    assert.equal(empty && selectionHas(empty, 2, 2, 3), true);
    assert.equal(empty && selectionHas(empty, 1, 1, 3), false);
    assert.equal(readPixel(clear, 3, 0, 0).r, 4);
    const edited = new Uint8ClampedArray(data);
    clearSelection(edited, size, picked, "rgba");
    assert.equal(readPixel(edited, size, 1, 1).a, 0);
    assert.equal(readPixel(edited, size, 5, 5).a, 0);
    assert.equal(readPixel(edited, size, 2, 3).g, 180);
    assert.equal(readPixel(edited, size, 0, 4).a, 128);
    fillSelection(edited, size, picked, green, "rgba");
    assert.equal(readPixel(edited, size, 4, 1).g, 180);
    assert.equal(readPixel(edited, size, 2, 3).r, 10);
    const moved = moveSelectionPixels(edited, size, picked, 0, 1, "rgba");
    assert.equal(readPixel(edited, size, 4, 1).a, 0);
    assert.equal(readPixel(edited, size, 4, 2).g, 180);
    assert.equal(readPixel(edited, size, 2, 3).g, 180);
    assert.equal(moved && selectionHas(moved, 4, 2, size), true);
    assert.equal(moved && selectionHas(moved, 1, 2, size), true);
    assert.equal(moved && selectionHas(moved, 4, 1, size), false);
    assert.equal(colorSelectMask(data, size, -1, 0), null);
    const wand = magicWandMask(data, size, 4, 1);
    let wandCount = 0;
    let colorCount = 0;
    if (wand?.kind === "lasso") for (let index = 0; index < wand.mask.length; index += 1) if (wand.mask[index] === 1) wandCount += 1;
    for (let index = 0; index < picked.mask.length; index += 1) if (picked.mask[index] === 1) colorCount += 1;
    assert.equal(wandCount, 1);
    assert.equal(colorCount, 3);
  });

  it("replaces one RGB everywhere and keeps each pixel's alpha", () => {
    const size = 6;
    const data = createPixels(size);
    const red = { r: 200, g: 10, b: 10, a: 255 };
    const green = { r: 0, g: 180, b: 20 };
    writePixel(data, size, 1, 1, red);
    writePixel(data, size, 5, 4, { r: 200, g: 10, b: 10, a: 128 });
    writePixel(data, size, 3, 2, { r: 200, g: 10, b: 10, a: 0 });
    writePixel(data, size, 2, 2, { r: 8, g: 8, b: 40, a: 255 });
    const before = new Uint8ClampedArray(data);
    assert.equal(replaceRgb(data, size, 0, 0, green, null), 0);
    assert.deepEqual(data, before);
    assert.equal(replaceRgb(data, size, 3, 2, green, null), 0);
    assert.equal(readPixel(data, size, 3, 2).a, 0);
    assert.equal(replaceRgb(data, size, 1, 1, { r: 200, g: 10, b: 10 }, null), 0);
    assert.equal(readPixel(data, size, 5, 4).a, 128);
    const painted = replaceRgb(data, size, 1, 1, green, null);
    assert.equal(painted, 2);
    assert.deepEqual(readPixel(data, size, 1, 1), { r: 0, g: 180, b: 20, a: 255 });
    assert.deepEqual(readPixel(data, size, 5, 4), { r: 0, g: 180, b: 20, a: 128 });
    assert.deepEqual(readPixel(data, size, 3, 2), { r: 200, g: 10, b: 10, a: 0 });
    assert.deepEqual(readPixel(data, size, 2, 2), { r: 8, g: 8, b: 40, a: 255 });
    const limited = createPixels(size);
    writePixel(limited, size, 0, 0, red);
    writePixel(limited, size, 4, 1, red);
    writePixel(limited, size, 5, 5, red);
    writePixel(limited, size, 1, 1, { r: 1, g: 2, b: 3, a: 200 });
    const rect = { kind: "rect" as const, rect: { x: 0, y: 0, w: 2, h: 2 } };
    assert.equal(replaceRgb(limited, size, 4, 1, green, rect), 1);
    assert.deepEqual(readPixel(limited, size, 0, 0), { r: 0, g: 180, b: 20, a: 255 });
    assert.deepEqual(readPixel(limited, size, 4, 1), red);
    assert.deepEqual(readPixel(limited, size, 5, 5), red);
    assert.deepEqual(readPixel(limited, size, 1, 1), { r: 1, g: 2, b: 3, a: 200 });
    const mask = new Uint8Array(size * size);
    mask[1 * size + 4] = 1;
    const lasso = { kind: "lasso" as const, mask, bounds: { x: 4, y: 1, w: 1, h: 1 } };
    const maskBefore = new Uint8Array(mask);
    assert.equal(replaceRgb(limited, size, 5, 5, { r: 9, g: 9, b: 9 }, lasso), 1);
    assert.deepEqual(readPixel(limited, size, 4, 1), { r: 9, g: 9, b: 9, a: 255 });
    assert.deepEqual(readPixel(limited, size, 5, 5), red);
    assert.deepEqual(readPixel(limited, size, 0, 0), { r: 0, g: 180, b: 20, a: 255 });
    assert.deepEqual(mask, maskBefore);
    assert.equal(replaceRgb(limited, size, -1, 0, green, null), 0);
  });

  it("keeps the alpha layer when RGB is repainted", () => {
    const data = createPixels(3);
    writePixel(data, 3, 1, 1, { r: 200, g: 10, b: 10, a: 128 });
    writeRgb(data, 3, 1, 1, { r: 10, g: 20, b: 200 });
    assert.deepEqual(readPixel(data, 3, 1, 1), { r: 10, g: 20, b: 200, a: 128 });
    writeRgb(data, 3, 0, 0, { r: 1, g: 2, b: 3 });
    assert.deepEqual(readPixel(data, 3, 0, 0), { r: 1, g: 2, b: 3, a: 255 });
    assert.equal(floodRgb(data, 3, 1, 1, { r: 0, g: 255, b: 0, a: 255 }), 1);
    assert.deepEqual(readPixel(data, 3, 1, 1), { r: 0, g: 255, b: 0, a: 128 });
    assert.deepEqual(readPixel(data, 3, 0, 0), { r: 1, g: 2, b: 3, a: 255 });
    fillRect(data, 3, { x: 1, y: 1, w: 1, h: 1 }, { r: 5, g: 6, b: 7, a: 255 }, "rgba");
    assert.deepEqual(readPixel(data, 3, 1, 1), { r: 5, g: 6, b: 7, a: 128 });
    fillRect(data, 3, { x: 1, y: 1, w: 1, h: 1 }, PIXEL_CLEAR, "rgba");
    assert.deepEqual(readPixel(data, 3, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(
      moveTabOrder([{ id: "a" }, { id: "b" }, { id: "c" }], "c", "a")?.map((tab) => tab.id),
      ["c", "a", "b"],
    );
    assert.equal(moveTabOrder([{ id: "a" }, { id: "b" }], "a", "a"), null);
    assert.equal(moveTabOrder([{ id: "a" }], "a", "missing"), null);
  });

  it("stores tabs in folders without copying them or nesting folders", () => {
    const loose = normalizePixelTabs(["a", "b"], [], []);
    assert.deepEqual(orderedPixelTabIds(loose.folders, loose.order), ["a", "b"]);
    assert.equal(nextPixelFolderName([]), "新しいフォルダ");
    assert.equal(nextPixelFolderName(["新しいフォルダ"]), "新しいフォルダ2");
    const folder = { id: "f1", name: "袋", collapsed: false, tabIds: [] as string[] };
    const into = movePixelTab([folder], loose.order, "b", { kind: "into", folderId: "f1" });
    assert.ok(into);
    assert.deepEqual(into.folders[0]?.tabIds, ["b"]);
    assert.deepEqual(orderedPixelTabIds(into.folders, into.order), ["a", "b"]);
    const beside = placeNewPixelTab(into.folders, into.order, "c", "b");
    assert.deepEqual(beside.folders[0]?.tabIds, ["b", "c"]);
    const out = movePixelTab(beside.folders, beside.order, "b", { kind: "before", id: "a" });
    assert.ok(out);
    assert.deepEqual(out.folders[0]?.tabIds, ["c"]);
    assert.deepEqual(
      out.order.map((slot) => slot.id),
      ["b", "a", "f1"],
    );
    const other = { id: "f2", name: "別", collapsed: true, tabIds: [] as string[] };
    const moved = movePixelTab([out.folders[0]!, other], [...out.order, { kind: "folder" as const, id: "f2" }], "c", { kind: "into", folderId: "f2" });
    assert.deepEqual(moved?.folders.find((entry) => entry.id === "f2")?.tabIds, ["c"]);
    assert.deepEqual(moved?.folders.find((entry) => entry.id === "f1")?.tabIds, []);
    const reorder = movePixelTab(moved!.folders, moved!.order, "a", { kind: "before", id: "c" });
    assert.deepEqual(reorder?.folders.find((entry) => entry.id === "f2")?.tabIds, ["a", "c"]);
    const nested = movePixelTab(reorder!.folders, [{ kind: "tab", id: "b" }, { kind: "folder", id: "f2" }, { kind: "folder", id: "f1" }], "f1", { kind: "into", folderId: "f2" });
    assert.deepEqual(nested?.order.map((slot) => slot.id), ["b", "f1", "f2"]);
    assert.deepEqual(nested?.folders.find((folder) => folder.id === "f2")?.tabIds, ["a", "c"]);
    const tail = movePixelTab(nested!.folders, nested!.order, "a", { kind: "after", id: "c" });
    assert.deepEqual(tail?.folders.find((folder) => folder.id === "f2")?.tabIds, ["c", "a"]);
    const middle = movePixelTab(tail!.folders, tail!.order, "a", { kind: "before", id: "c" });
    assert.deepEqual(middle?.folders.find((folder) => folder.id === "f2")?.tabIds, ["a", "c"]);
    const kept = normalizePixelTabs(["a", "b"], [{ id: "f1", name: "  ", collapsed: true, tabIds: ["gone", "b", "b"] }], []);
    assert.equal(kept.folders[0]?.name, "新しいフォルダ");
    assert.deepEqual(kept.folders[0]?.tabIds, ["b"]);
    assert.deepEqual(orderedPixelTabIds(kept.folders, kept.order), ["b", "a"]);
  });

  it("zooms around the cursor without leaving the allowed range", () => {
    assert.equal(clampZoom(0), 1);
    assert.equal(clampZoom(40), 32);
    assert.equal(clampZoom(8.2), 8);
    const pan = panAfterZoom(0, 80, 80, 40, 80, 100);
    assert.equal(pan, 20);
    const center = panAfterZoom(0, 100, 80, 40, 80, 100);
    assert.equal(center, 0);
    assert.equal(PIXEL_PRIMARY_CAP, 256);
  });

  it("mirrors only the view column and puts chrome on the side the user sees", () => {
    assert.deepEqual(viewCellToLogical(0, 4, 8, false), { x: 0, y: 4 });
    assert.deepEqual(viewCellToLogical(0, 4, 8, true), { x: 7, y: 4 });
    assert.deepEqual(viewCellToLogical(7, 4, 8, true), { x: 0, y: 4 });
    assert.deepEqual(viewCellToLogical(3, 1, 8, true), { x: 4, y: 1 });
    assert.deepEqual(viewCellToLogical(viewCellToLogical(2, 5, 64, true).x, 5, 64, true), { x: 2, y: 5 });
    assert.deepEqual(viewPointToLogical(0, 3, 8, true), { x: 8, y: 3 });
    assert.deepEqual(viewPointToLogical(8, 3, 8, true), { x: 0, y: 3 });
    assert.deepEqual(viewPointToLogical(3.5, 1, 8, true), { x: 4.5, y: 1 });
    assert.equal(viewPointToLogical(viewPointToLogical(1.25, 2, 8, true).x, 2, 8, true).x, 1.25);
    assert.equal(viewSpanLeft(1, 2, 8, false), 1);
    assert.equal(viewSpanLeft(1, 2, 8, true), 5);
    assert.equal(viewSpanLeft(viewSpanLeft(1, 2, 8, true), 2, 8, true), 1);
    const source = createPixels(4);
    writePixel(source, 4, 0, 1, { r: 9, g: 0, b: 0, a: 255 });
    const exported = exportFrame(source, 4);
    assert.equal(exported.rgba, source);
    assert.equal(readPixel(exported.rgba, 4, 0, 1).r, 9);
    assert.equal(readPixel(exported.rgba, 4, 3, 1).a, 0);
  });

  it("builds 14 even steps to white and black around the current color", () => {
    const bands = approxColorBands({ r: 219, g: 36, b: 36 });
    assert.equal(bands.white.length, 14);
    assert.equal(bands.black.length, 14);
    assert.deepEqual(bands.white[6], { r: 255, g: 255, b: 255 });
    assert.deepEqual(bands.white[13], { r: 237, g: 146, b: 146 });
    assert.deepEqual(bands.black[0], { r: 203, g: 33, b: 33 });
    assert.deepEqual(bands.black[13], { r: 0, g: 0, b: 0 });
    assert.deepEqual(approxColorBands({ r: 10, g: 20, b: 30 }).white[6], { r: 255, g: 255, b: 255 });
    assert.deepEqual(approxColorBands({ r: 255, g: 255, b: 255 }).white[6], { r: 255, g: 255, b: 255 });
    assert.deepEqual(approxColorBands({ r: 0, g: 0, b: 0 }).black[13], { r: 0, g: 0, b: 0 });
  });

  it("pins white then black and does not repeat them", () => {
    assert.equal(PIXEL_PALETTE_ORDER.length, 512);
    assert.equal(new Set(PIXEL_PALETTE_ORDER).size, 512);
    const white = PIXEL_PALETTE[PIXEL_PALETTE_ORDER[0] ?? -1];
    const black = PIXEL_PALETTE[PIXEL_PALETTE_ORDER[1] ?? -1];
    assert.deepEqual(white, { r: 255, g: 255, b: 255, a: 255 });
    assert.deepEqual(black, { r: 0, g: 0, b: 0, a: 255 });
    const used = usedSwatchOrder([
      { r: 255, g: 255, b: 255, a: 255 },
      { r: 10, g: 20, b: 30, a: 255 },
      { r: 0, g: 0, b: 0, a: 255 },
      { r: 10, g: 20, b: 30, a: 128 },
    ]);
    assert.deepEqual(used[0], { r: 255, g: 255, b: 255, a: 255 });
    assert.deepEqual(used[1], { r: 0, g: 0, b: 0, a: 255 });
    assert.equal(used.filter((color) => isPaletteMono(color) === "white").length, 1);
    assert.equal(used.filter((color) => isPaletteMono(color) === "black").length, 1);
    assert.equal(used.filter((color) => color.r === 10).length, 1);
    const sorted = usedSwatchOrder([
      { r: 0, g: 0, b: 255, a: 255 },
      { r: 255, g: 180, b: 180, a: 255 },
      { r: 80, g: 0, b: 0, a: 255 },
      { r: 255, g: 128, b: 0, a: 255 },
      { r: 0, g: 255, b: 0, a: 255 },
      { r: 128, g: 128, b: 128, a: 255 },
      { r: 255, g: 255, b: 0, a: 255 },
    ]);
    assert.deepEqual(
      sorted.map((color) => [color.r, color.g, color.b]),
      [
        [255, 255, 255],
        [0, 0, 0],
        [80, 0, 0],
        [255, 180, 180],
        [255, 128, 0],
        [255, 255, 0],
        [0, 255, 0],
        [0, 0, 255],
        [128, 128, 128],
      ],
    );
  });

  it("undoes one edit and drops redo after a new edit", () => {
    const history = emptyPixelHistory();
    const first = new Uint8ClampedArray([1]);
    const second = new Uint8ClampedArray([2]);
    const third = new Uint8ClampedArray([3]);
    notePixelHistory(history, first);
    assert.equal(undoPixelHistory(history, second)?.[0], 1);
    assert.equal(redoPixelHistory(history, first)?.[0], 2);
    notePixelHistory(history, second);
    assert.equal(history.redo.length, 0);
    assert.equal(undoPixelHistory(history, third)?.[0], 2);
    assert.equal(undoPixelHistory(emptyPixelHistory(), first), null);
  });

  it("recolors only the middle dot of a straight 3-dot line", () => {
    const data = createPixels(6);
    writePixel(data, 6, 1, 2, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(data, 6, 2, 2, { r: 0, g: 0, b: 0, a: 90 });
    writePixel(data, 6, 3, 2, { r: 0, g: 0, b: 255, a: 255 });
    assert.equal(applyPixelGradient(data, 6, 1, 2, 3, 2), true);
    assert.deepEqual(readPixel(data, 6, 2, 2), { r: 128, g: 0, b: 128, a: 90 });
    assert.deepEqual(readPixel(data, 6, 1, 2), { r: 255, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, 6, 3, 2), { r: 0, g: 0, b: 255, a: 255 });
    writePixel(data, 6, 1, 1, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(data, 6, 2, 2, { r: 10, g: 10, b: 10, a: 0 });
    writePixel(data, 6, 3, 3, { r: 0, g: 0, b: 40, a: 255 });
    assert.equal(applyPixelGradient(data, 6, 1, 1, 3, 3), true);
    assert.deepEqual(readPixel(data, 6, 2, 2), { r: 0, g: 0, b: 20, a: 255 });
    writePixel(data, 6, 0, 4, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(data, 6, 0, 5, { r: 0, g: 255, b: 0, a: 40 });
    assert.equal(applyPixelGradient(data, 6, 0, 4, 0, 5), false);
    assert.equal(readPixel(data, 6, 0, 5).g, 255);
    writePixel(data, 6, 4, 0, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(data, 6, 4, 1, { r: 9, g: 9, b: 9, a: 200 });
    writePixel(data, 6, 4, 2, { r: 0, g: 0, b: 80, a: 255 });
    assert.equal(applyPixelGradient(data, 6, 4, 0, 4, 2), true);
    assert.deepEqual(readPixel(data, 6, 4, 1), { r: 0, g: 0, b: 40, a: 200 });
    assert.equal(readPixel(data, 6, 4, 0).b, 0);
    assert.equal(readPixel(data, 6, 4, 2).b, 80);
    assert.equal(applyPixelGradient(data, 6, 4, 0, 4, 2), false);
    assert.equal(applyPixelGradient(data, 6, 0, 0, 4, 0), false);
    assert.equal(applyPixelGradient(data, 6, 0, 0, 2, 1), false);
  });

  it("spreads a gradient across every cell between the ends", () => {
    const data = createPixels(6);
    writePixel(data, 6, 0, 0, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(data, 6, 4, 0, { r: 255, g: 0, b: 0, a: 255 });
    for (let x = 1; x <= 3; x += 1) writePixel(data, 6, x, 0, { r: 0, g: 0, b: 0, a: 200 });
    assert.deepEqual(
      gradientSpanCells(6, 0, 0, 4, 0).map((cell) => cell.x),
      [1, 2, 3],
    );
    assert.equal(applyPixelGradient(data, 6, 0, 0, 4, 0), true);
    assert.deepEqual(readPixel(data, 6, 0, 0), { r: 0, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, 6, 4, 0), { r: 255, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, 6, 1, 0), { r: 64, g: 0, b: 0, a: 200 });
    assert.deepEqual(readPixel(data, 6, 2, 0), { r: 128, g: 0, b: 0, a: 200 });
    assert.deepEqual(readPixel(data, 6, 3, 0), { r: 191, g: 0, b: 0, a: 200 });
    const limited = createPixels(6);
    writePixel(limited, 6, 0, 1, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(limited, 6, 1, 1, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(limited, 6, 2, 1, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(limited, 6, 3, 1, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(limited, 6, 4, 1, { r: 255, g: 0, b: 0, a: 255 });
    const only = { kind: "rect" as const, rect: { x: 2, y: 1, w: 1, h: 1 } };
    assert.deepEqual(
      gradientSpanCells(6, 0, 1, 4, 1, only).map((cell) => [cell.x, cell.y]),
      [[2, 1]],
    );
    assert.equal(applyPixelGradient(limited, 6, 0, 1, 4, 1, only), true);
    assert.deepEqual(readPixel(limited, 6, 1, 1), { r: 0, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(limited, 6, 2, 1), { r: 128, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(limited, 6, 3, 1), { r: 0, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(limited, 6, 0, 1), { r: 0, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(limited, 6, 4, 1), { r: 255, g: 0, b: 0, a: 255 });
  });

  it("fills clear cells between gradient ends and keeps ink alpha", () => {
    const data = createPixels(10);
    writePixel(data, 10, 1, 3, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(data, 10, 8, 3, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(data, 10, 4, 3, { r: 1, g: 2, b: 3, a: 80 });
    writePixel(data, 10, 1, 4, { r: 9, g: 8, b: 7, a: 255 });
    writePixel(data, 10, 9, 3, { r: 4, g: 5, b: 6, a: 255 });
    assert.equal(applyPixelGradient(data, 10, 1, 3, 8, 3), true);
    assert.deepEqual(readPixel(data, 10, 1, 3), { r: 255, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, 10, 8, 3), { r: 0, g: 0, b: 255, a: 255 });
    assert.deepEqual(readPixel(data, 10, 1, 4), { r: 9, g: 8, b: 7, a: 255 });
    assert.deepEqual(readPixel(data, 10, 9, 3), { r: 4, g: 5, b: 6, a: 255 });
    const span = 7;
    let previous = 256;
    for (let x = 2; x <= 7; x += 1) {
      const pixel = readPixel(data, 10, x, 3);
      const t = (x - 1) / span;
      const mix = (from: number, to: number) => Math.max(0, Math.min(255, Math.round(from + (to - from) * t)));
      assert.equal(pixel.r, mix(255, 0));
      assert.equal(pixel.g, 0);
      assert.equal(pixel.b, mix(0, 255));
      assert.equal(pixel.a, x === 4 ? 80 : 255);
      assert.ok(pixel.r < previous);
      previous = pixel.r;
    }
    const kept = createPixels(8);
    writePixel(kept, 8, 0, 1, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(kept, 8, 5, 1, { r: 0, g: 0, b: 255, a: 255 });
    const only = { kind: "rect" as const, rect: { x: 2, y: 1, w: 1, h: 1 } };
    assert.equal(applyPixelGradient(kept, 8, 0, 1, 5, 1, only), true);
    assert.equal(readPixel(kept, 8, 2, 1).a, 255);
    assert.equal(readPixel(kept, 8, 1, 1).a, 0);
    assert.equal(readPixel(kept, 8, 3, 1).a, 0);
  });

  it("removes a diagonal jaggy without eating corners, stairs, or old pixels", () => {
    const size = 8;
    const red = { r: 200, g: 10, b: 10 };
    const draw = (steps: { x: number; y: number }[], seed?: (data: Uint8ClampedArray) => void) => {
      const data = createPixels(size);
      seed?.(data);
      const before = new Uint8ClampedArray(data);
      const points: { x: number; y: number }[] = [];
      for (const step of steps) {
        commitPerfectPixel(points, data, before, size, step, (x, y) => writeRgb(data, size, x, y, red));
      }
      return data;
    };
    const on = (data: Uint8ClampedArray, x: number, y: number) => readPixel(data, size, x, y).r === 200;
    const wobble = draw([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ]);
    assert.equal(on(wobble, 0, 0), true);
    assert.equal(on(wobble, 1, 1), true);
    assert.equal(on(wobble, 2, 2), true);
    assert.equal(on(wobble, 3, 2), true);
    assert.equal(on(wobble, 1, 0), false);
    assert.equal(on(wobble, 2, 1), false);
    assert.equal(readPixel(wobble, size, 1, 0).a, 0);
    const corner = draw([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
    ]);
    assert.equal(on(corner, 2, 0), true);
    assert.equal(on(corner, 2, 2), true);
    const short = draw([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ]);
    assert.equal(on(short, 0, 0) && on(short, 1, 0) && on(short, 1, 1), true);
    const stair = draw(bresenham(0, 0, 6, 2));
    for (const step of bresenham(0, 0, 6, 2)) assert.equal(on(stair, step.x, step.y), true);
    const hook = draw([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
    ]);
    assert.equal(on(hook, 1, 0), true);
    assert.equal(on(hook, 0, 2), true);
    const kept = draw(
      [
        { x: 0, y: 4 },
        { x: 1, y: 4 },
        { x: 1, y: 5 },
        { x: 2, y: 5 },
      ],
      (data) => {
        writePixel(data, size, 1, 4, { r: 4, g: 5, b: 6, a: 90 });
        writePixel(data, size, 0, 4, { r: 8, g: 8, b: 8, a: 128 });
        writePixel(data, size, 7, 7, { r: 1, g: 1, b: 1, a: 40 });
      },
    );
    assert.deepEqual(readPixel(kept, size, 1, 4), { r: 4, g: 5, b: 6, a: 90 });
    assert.deepEqual(readPixel(kept, size, 0, 4), { r: 200, g: 10, b: 10, a: 128 });
    assert.equal(on(kept, 1, 5), true);
    assert.equal(on(kept, 2, 5), true);
    assert.deepEqual(readPixel(kept, size, 7, 7), { r: 1, g: 1, b: 1, a: 40 });
    const dot = draw([{ x: 3, y: 3 }]);
    assert.equal(on(dot, 3, 3), true);
  });

  it("keeps eyedropper history newest-first, unique, and capped", () => {
    const red = { r: 200, g: 10, b: 10 };
    const blue = { r: 10, g: 20, b: 200 };
    const cube = PIXEL_PALETTE[PIXEL_DEFAULT_INDEX]!;
    let history = rememberDrop([], red);
    history = rememberDrop(history, blue);
    history = rememberDrop(history, "clear");
    assert.deepEqual(history, ["clear", blue, red]);
    history = rememberDrop(history, red);
    assert.deepEqual(history, [red, "clear", blue]);
    history = rememberDrop(history, { r: cube.r, g: cube.g, b: cube.b });
    history = rememberDrop(history, PIXEL_DEFAULT_INDEX);
    assert.equal(history.filter((pick) => inkKey(pick) === inkKey(PIXEL_DEFAULT_INDEX)).length, 1);
    assert.equal(inkKey(history[0]!), inkKey(PIXEL_DEFAULT_INDEX));
    let many = [] as typeof history;
    for (let index = 0; index < PIXEL_DROP_CAP + 5; index += 1) many = rememberDrop(many, { r: index, g: 0, b: 1 });
    assert.equal(many.length, PIXEL_DROP_CAP);
    assert.deepEqual(many[0], { r: PIXEL_DROP_CAP + 4, g: 0, b: 1 });
    assert.deepEqual(many[many.length - 1], { r: 5, g: 0, b: 1 });
    const saved = encodePixelInk(blue, history);
    const parsed = parsePixelInk(saved);
    assert.deepEqual(parsed.color, blue);
    assert.deepEqual(parsed.drops, history);
    assert.deepEqual(parsePixelInk("nope"), { color: null, drops: [] });
    const messy = parsePixelInk(JSON.stringify({ color: { r: 1, g: 2, b: 3 }, drops: ["clear", "clear", { r: 1, g: 2, b: 3 }, { r: 9 }, 9999] }));
    assert.deepEqual(messy.drops, ["clear", { r: 1, g: 2, b: 3 }]);
  });

  it("keeps painted colors unique, oldest-first, and capped at 25", () => {
    const red = { r: 200, g: 10, b: 10 };
    const blue = { r: 10, g: 20, b: 200 };
    let history: InkPick[] = rememberUsedColor([], red);
    history = rememberUsedColor(history, blue);
    history = rememberUsedColor(history, "clear");
    history = rememberUsedColor(history, red);
    assert.deepEqual(history, [red, blue]);
    let many: InkPick[] = [];
    for (let index = 0; index < 26; index += 1) many = rememberUsedColor(many, { r: index, g: 1, b: 2 });
    assert.equal(many.length, 25);
    assert.deepEqual(many[0], { r: 1, g: 1, b: 2 });
    assert.deepEqual(many[24], { r: 25, g: 1, b: 2 });
    const again = rememberUsedColor(many, { r: 25, g: 1, b: 2 });
    assert.equal(again, many);
  });

  it("mirrors a cell across a vertical, horizontal, or diagonal ruler", () => {
    const vertical = { x0: 5, y0: 0, x1: 5, y1: 10 };
    const horizontal = { x0: 0, y0: 5, x1: 10, y1: 5 };
    const diagonal = { x0: 0, y0: 0, x1: 6, y1: 6 };
    assert.deepEqual(reflectPixel(3, 4, vertical), { x: 7, y: 4 });
    assert.deepEqual(reflectPixel(5, 4, vertical), { x: 5, y: 4 });
    assert.deepEqual(reflectPixel(6, 1, vertical), { x: 4, y: 1 });
    assert.deepEqual(reflectPixel(3, 2, horizontal), { x: 3, y: 8 });
    assert.deepEqual(reflectPixel(0, 2, diagonal), { x: 2, y: 0 });
    assert.deepEqual(reflectPixel(2, 2, diagonal), { x: 2, y: 2 });
    assert.equal(reflectPixel(1, 1, { x0: 4, y0: 4, x1: 4, y1: 4 }), null);
    assert.deepEqual(reflectPixel(3, 4, vertical), reflectPixel(3, 4, vertical));
    const oblique = { x0: 0, y0: 2, x1: 8, y1: 5 };
    const mirrored = reflectPixel(2, 8, oblique);
    assert.ok(mirrored);
    assert.deepEqual(reflectPixel(2, 8, oblique), mirrored);
    const ax = oblique.x0 + 0.5;
    const ay = oblique.y0 + 0.5;
    const dx = oblique.x1 - oblique.x0;
    const dy = oblique.y1 - oblique.y0;
    const midX = (2 + 0.5 + mirrored.x + 0.5) / 2;
    const midY = (8 + 0.5 + mirrored.y + 0.5) / 2;
    const distance = Math.abs(dx * (ay - midY) - dy * (ax - midX)) / Math.hypot(dx, dy);
    assert.ok(distance < 0.6);
    assert.equal(symmetryAxisOf(null), null);
    assert.equal(symmetryAxisOf({ x0: 1, y0: 2, x1: 1, y1: 2 }), null);
    assert.equal(symmetryAxisOf({ x0: 1.5, y0: 2, x1: 3, y1: 4 }), null);
    assert.deepEqual(symmetryAxisOf({ x0: 1, y0: 2, x1: 4, y1: 6 }), { x0: 1, y0: 2, x1: 4, y1: 6 });
    const clipped = clipAxisLine(vertical, 16);
    assert.ok(clipped);
    assert.ok(Math.abs(clipped.x0 - 5.5) < 1e-6);
    assert.ok(Math.abs(clipped.x1 - 5.5) < 1e-6);
    assert.equal(Math.min(clipped.y0, clipped.y1), 0);
    assert.equal(Math.max(clipped.y0, clipped.y1), 16);
    assert.equal(symmetryGuidePath(vertical, 16), `M${clipped.x0} ${clipped.y0}L${clipped.x1} ${clipped.y1}`);
    const flat = clipAxisLine(horizontal, 16);
    assert.ok(flat);
    assert.equal(symmetryGuidePath(horizontal, 16), `M${flat.x0} ${flat.y0}L${flat.x1} ${flat.y1}`);
    assert.ok(Math.abs(flat.y0 - 5.5) < 1e-6 && Math.abs(flat.y1 - 5.5) < 1e-6);
    const slant = clipAxisLine(diagonal, 16);
    assert.ok(slant);
    const guide = symmetryGuidePath(diagonal, 16);
    assert.equal(guide, `M${slant.x0} ${slant.y0}L${slant.x1} ${slant.y1}`);
    assert.equal(guide.split("L").length, 2);
    const obliqueGuide = symmetryGuidePath(oblique, 16);
    assert.equal(obliqueGuide.split("L").length, 2);
    assert.equal(symmetryGuidePath({ x0: 4, y0: 4, x1: 4, y1: 4 }, 16), "");
  });

  it("stamps a stroke once on each side and clips each side to the selection", () => {
    const axis = { x0: 4, y0: 0, x1: 4, y1: 8 };
    const stroke = [
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ];
    const both = symmetricStampCells(stroke, axis, 16, null);
    const keys = both.map((point) => `${point.x},${point.y}`);
    assert.deepEqual(keys.filter((key, index) => keys.indexOf(key) !== index), []);
    for (const point of stroke) assert.ok(keys.includes(`${point.x},${point.y}`));
    assert.ok(keys.includes("7,2"));
    assert.ok(keys.includes("6,2"));
    assert.ok(keys.includes("5,2"));
    assert.equal(keys.includes("4,2"), false);
    const selection = (x: number) => x >= 1 && x <= 5;
    const clipped = symmetricStampCells(stroke, axis, 16, selection);
    const clippedKeys = clipped.map((point) => `${point.x},${point.y}`);
    assert.deepEqual(clippedKeys.sort(), ["1,2", "2,2", "3,2", "5,2"]);
    const gapped = symmetricStampCells(
      [
        { x: 1, y: 1 },
        { x: 1, y: 2 },
        { x: 3, y: 2 },
        { x: 6, y: 2 },
      ],
      axis,
      16,
      (x, y) => !(x === 3 && y === 2),
    );
    assert.equal(gapped.some((point) => point.x === 3 && point.y === 2), false);
    assert.equal(gapped.some((point) => point.x === 4 && point.y === 2), false);
    assert.equal(gapped.some((point) => point.x === 5 && point.y === 2), false);
    assert.ok(gapped.some((point) => point.x === 7 && point.y === 1));
    assert.ok(gapped.some((point) => point.x === 2 && point.y === 2));
    const bridged = symmetricStampCells(
      [
        { x: 3, y: 4 },
        { x: 4, y: 5 },
      ],
      { x0: 0, y0: 0, x1: -4, y1: -6 },
      16,
      null,
    );
    assert.ok(bridged.some((point) => point.x === 3 && point.y === 5));
  });

  it("draws a stable 1px ellipse outline and clips it like a pen", () => {
    const setOf = (points: { x: number; y: number }[]) => points.map((point) => `${point.x},${point.y}`).sort();
    const circle = ellipseOutline(0, 0, 16, 16);
    assert.deepEqual(setOf(circle), setOf(ellipseOutline(16, 16, 0, 0)));
    const on = new Set(setOf(circle));
    assert.equal(on.has("0,8"), true);
    assert.equal(on.has("16,8"), true);
    assert.equal(on.has("8,0"), true);
    assert.equal(on.has("8,16"), true);
    assert.equal(on.has("8,8"), false);
    assert.equal(on.has("0,0"), false);
    assert.ok(on.size < 80);
    const wide = ellipseOutline(0, 2, 16, 6);
    const wideOn = new Set(setOf(wide));
    assert.equal(wideOn.has("0,4"), true);
    assert.equal(wideOn.has("16,4"), true);
    assert.equal(wideOn.has("8,4"), false);
    const tall = ellipseOutline(3, 0, 7, 14);
    const tallOn = new Set(setOf(tall));
    assert.equal(tallOn.has("5,0"), true);
    assert.equal(tallOn.has("5,14"), true);
    assert.equal(tallOn.has("5,7"), false);
    assert.deepEqual(ellipseOutline(4, 4, 4, 4), [{ x: 4, y: 4 }]);
    assert.deepEqual(setOf(ellipseOutline(1, 2, 5, 2)), ["1,2", "2,2", "3,2", "4,2", "5,2"]);
    assert.deepEqual(setOf(ellipseOutline(3, 1, 3, 4)), ["3,1", "3,2", "3,3", "3,4"]);
    const ink = { r: 10, g: 20, b: 30, a: 255 };
    const size = 18;
    const data = createPixels(size);
    writePixel(data, size, 8, 0, { r: 1, g: 2, b: 3, a: 80 });
    const painted = paintEllipse(data, size, 0, 0, 16, 16, { mode: "rgba", color: ink }, null);
    assert.ok(painted > 0);
    assert.deepEqual(readPixel(data, size, 8, 0), { r: 10, g: 20, b: 30, a: 80 });
    assert.deepEqual(readPixel(data, size, 8, 8), PIXEL_CLEAR);
    assert.equal(paintEllipse(data, size, 0, 0, 16, 16, { mode: "rgba", color: ink }, null), 0);
    const clipped = createPixels(size);
    const selection = { kind: "rect" as const, rect: { x: 0, y: 0, w: 4, h: 18 } };
    const inside = paintEllipse(clipped, size, 0, 0, 16, 16, { mode: "rgba", color: ink }, selection);
    assert.ok(inside > 0);
    assert.equal(readPixel(clipped, size, 16, 8).a, 0);
    assert.equal(readPixel(clipped, size, 0, 8).a, 255);
    const alpha = createPixels(size);
    writePixel(alpha, size, 4, 4, { r: 9, g: 8, b: 7, a: 200 });
    assert.equal(paintEllipse(alpha, size, 4, 4, 4, 4, { mode: "alpha", alpha: 40 }, null), 1);
    assert.deepEqual(readPixel(alpha, size, 4, 4), { r: 9, g: 8, b: 7, a: 40 });
    const erased = createPixels(size);
    writePixel(erased, size, 2, 2, ink);
    assert.equal(paintEllipse(erased, size, 2, 2, 2, 2, { mode: "rgba", color: PIXEL_CLEAR }, null), 1);
    assert.equal(readPixel(erased, size, 2, 2).a, 0);
  });

  it("fills the same ellipse and paints rectangle edges or solids without holes", () => {
    const setOf = (points: { x: number; y: number }[]) => new Set(points.map((point) => `${point.x},${point.y}`));
    const outline = ellipseOutline(0, 0, 16, 16);
    const disk = ellipseFill(0, 0, 16, 16);
    const diskOn = setOf(disk);
    for (const point of outline) assert.equal(diskOn.has(`${point.x},${point.y}`), true);
    assert.equal(diskOn.has("8,8"), true);
    assert.equal(diskOn.has("0,0"), false);
    assert.equal(setOf(ellipseFill(16, 16, 0, 0)).size, diskOn.size);
    for (let y = 0; y <= 16; y += 1) assert.equal(disk.some((point) => point.y === y), true);
    const wide = ellipseFill(0, 2, 16, 6);
    assert.equal(setOf(wide).has("8,4"), true);
    for (let y = 2; y <= 6; y += 1) assert.equal(wide.some((point) => point.y === y), true);
    assert.deepEqual(setOf(ellipseFill(1, 2, 5, 2)), setOf(ellipseOutline(1, 2, 5, 2)));
    for (let w = 0; w <= 18; w += 1) {
      for (let h = 0; h <= 12; h += 1) {
        const rim = ellipseOutline(1, 3, 1 + w, 3 + h);
        const fill = ellipseFill(1, 3, 1 + w, 3 + h);
        const filled = setOf(fill);
        for (const point of rim) assert.equal(filled.has(`${point.x},${point.y}`), true);
        const top = Math.min(...rim.map((point) => point.y));
        const bottom = Math.max(...rim.map((point) => point.y));
        for (let y = top; y <= bottom; y += 1) {
          const row = fill.filter((point) => point.y === y).map((point) => point.x);
          assert.ok(row.length > 0);
          const min = Math.min(...row);
          const max = Math.max(...row);
          assert.equal(new Set(row).size, max - min + 1);
        }
      }
    }
    const edge = rectOutline(0, 0, 4, 3);
    const edgeOn = setOf(edge);
    assert.equal(edge.length, 5 * 2 + 2 * 2);
    assert.equal(edgeOn.has("1,1"), false);
    assert.equal(edgeOn.has("0,0"), true);
    assert.equal(edgeOn.has("4,3"), true);
    assert.deepEqual(setOf(rectOutline(4, 3, 0, 0)), edgeOn);
    assert.deepEqual(rectOutline(2, 2, 2, 5).map((point) => point.y), [2, 3, 4, 5]);
    const solid = rectFill(0, 0, 4, 3);
    assert.equal(solid.length, 5 * 4);
    assert.equal(setOf(solid).has("1,1"), true);
    assert.equal(setOf(rectFill(4, 3, 0, 0)).size, solid.length);
    const ink = { r: 10, g: 20, b: 30, a: 255 };
    const size = 18;
    const filled = createPixels(size);
    const painted = paintShape(filled, size, 0, 0, 16, 16, { mode: "rgba", color: ink }, null, "ellipseFill");
    assert.equal(painted, disk.length);
    assert.equal(readPixel(filled, size, 8, 8).a, 255);
    assert.equal(readPixel(filled, size, 0, 0).a, 0);
    const box = createPixels(size);
    assert.equal(paintShape(box, size, 1, 1, 5, 4, { mode: "rgba", color: ink }, null, "rect"), 14);
    assert.equal(readPixel(box, size, 2, 2).a, 0);
    assert.equal(readPixel(box, size, 1, 1).r, 10);
    const block = createPixels(size);
    assert.equal(paintShape(block, size, 1, 1, 5, 4, { mode: "rgba", color: ink }, null, "rectFill"), 20);
    assert.equal(readPixel(block, size, 2, 2).a, 255);
    assert.equal(readPixel(block, size, 6, 2).a, 0);
    const clipped = createPixels(size);
    const selection = { kind: "rect" as const, rect: { x: 0, y: 0, w: 2, h: 18 } };
    paintShape(clipped, size, 0, 0, 5, 3, { mode: "rgba", color: ink }, selection, "rectFill");
    assert.equal(readPixel(clipped, size, 0, 0).a, 255);
    assert.equal(readPixel(clipped, size, 3, 1).a, 0);
    const alpha = createPixels(size);
    writePixel(alpha, size, 2, 2, { r: 9, g: 8, b: 7, a: 200 });
    assert.equal(paintShape(alpha, size, 1, 1, 4, 4, { mode: "alpha", alpha: 40 }, null, "rectFill"), 1);
    assert.deepEqual(readPixel(alpha, size, 2, 2), { r: 9, g: 8, b: 7, a: 40 });
    assert.equal(readPixel(alpha, size, 1, 1).a, 0);
  });

  it("paints an inclusive straight line and leaves the other shapes alone", () => {
    const setOf = (points: { x: number; y: number }[]) => points.map((point) => `${point.x},${point.y}`);
    const horizontal = shapeCells("line", 1, 4, 8, 4);
    assert.deepEqual(setOf(horizontal), ["1,4", "2,4", "3,4", "4,4", "5,4", "6,4", "7,4", "8,4"]);
    assert.deepEqual(setOf(shapeCells("line", 3, 6, 3, 1)), ["3,6", "3,5", "3,4", "3,3", "3,2", "3,1"]);
    assert.deepEqual(shapeCells("line", 2, 2, 2, 2), [{ x: 2, y: 2 }]);
    const diagonal = shapeCells("line", 0, 0, 7, 3);
    assert.deepEqual(diagonal, bresenham(0, 0, 7, 3));
    assert.equal(diagonal[0]?.x, 0);
    assert.equal(diagonal.at(-1)?.y, 3);
    for (let index = 1; index < diagonal.length; index += 1) assert.equal(chebyshev(diagonal[index - 1]!, diagonal[index]!), 1);
    const long = shapeCells("line", 0, 63, 63, 0);
    assert.equal(long.length > 63, true);
    for (let index = 1; index < long.length; index += 1) assert.equal(chebyshev(long[index - 1]!, long[index]!), 1);
    const ink = { r: 10, g: 20, b: 30, a: 255 };
    const size = 12;
    const data = createPixels(size);
    assert.equal(paintShape(data, size, 0, 4, 11, 4, { mode: "rgba", color: ink }, null, "line"), 12);
    assert.equal(readPixel(data, size, 11, 4).r, 10);
    assert.equal(readPixel(data, size, 0, 5).a, 0);
    const clipped = createPixels(size);
    paintShape(clipped, size, 0, 0, 8, 0, { mode: "rgba", color: ink }, { kind: "rect", rect: { x: 0, y: 0, w: 3, h: 1 } }, "line");
    assert.equal(readPixel(clipped, size, 2, 0).a, 255);
    assert.equal(readPixel(clipped, size, 3, 0).a, 0);
    const alpha = createPixels(size);
    writePixel(alpha, size, 2, 2, { r: 9, g: 8, b: 7, a: 200 });
    assert.equal(paintShape(alpha, size, 1, 2, 4, 2, { mode: "alpha", alpha: 40 }, null, "line"), 1);
    assert.deepEqual(readPixel(alpha, size, 2, 2), { r: 9, g: 8, b: 7, a: 40 });
    assert.equal(readPixel(alpha, size, 1, 2).a, 0);
    writePixel(data, size, 1, 4, ink);
    assert.equal(paintShape(data, size, 1, 4, 1, 4, { mode: "rgba", color: PIXEL_CLEAR }, null, "line"), 1);
    assert.equal(readPixel(data, size, 1, 4).a, 0);
    assert.equal(readPixel(data, size, 2, 4).r, 10);
    assert.deepEqual(shapeCells("ellipse", 0, 0, 4, 4), ellipseOutline(0, 0, 4, 4));
  });

  it("flips a selection horizontally without touching the outside", () => {
    const size = 6;
    const data = createPixels(size);
    writePixel(data, size, 0, 1, { r: 9, g: 0, b: 0, a: 255 });
    writePixel(data, size, 1, 1, { r: 0, g: 0, b: 0, a: 0 });
    writePixel(data, size, 2, 1, { r: 10, g: 20, b: 30, a: 80 });
    writePixel(data, size, 3, 1, { r: 4, g: 5, b: 6, a: 255 });
    const rect = { kind: "rect" as const, rect: { x: 1, y: 1, w: 3, h: 1 } };
    const before = clonePixelSelection(rect);
    assert.equal(flipSelectionHorizontal(data, size, rect), true);
    assert.deepEqual(readPixel(data, size, 0, 1), { r: 9, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, size, 1, 1), { r: 4, g: 5, b: 6, a: 255 });
    assert.deepEqual(readPixel(data, size, 2, 1), { r: 10, g: 20, b: 30, a: 80 });
    assert.deepEqual(readPixel(data, size, 3, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(rect, before);
    assert.equal(flipSelectionHorizontal(data, size, rect), true);
    assert.deepEqual(readPixel(data, size, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(data, size, 2, 1), { r: 10, g: 20, b: 30, a: 80 });
    assert.deepEqual(readPixel(data, size, 3, 1), { r: 4, g: 5, b: 6, a: 255 });
    const narrow = createPixels(size);
    writePixel(narrow, size, 2, 2, { r: 1, g: 2, b: 3, a: 255 });
    assert.equal(flipSelectionHorizontal(narrow, size, { kind: "rect", rect: { x: 2, y: 0, w: 1, h: 4 } }), false);
    assert.deepEqual(readPixel(narrow, size, 2, 2), { r: 1, g: 2, b: 3, a: 255 });
  });

  it("flips an irregular mask in place and a blank selection flips the canvas", () => {
    const size = 5;
    const data = createPixels(size);
    writePixel(data, size, 0, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(data, size, 1, 0, { r: 0, g: 2, b: 0, a: 255 });
    writePixel(data, size, 2, 0, { r: 0, g: 0, b: 3, a: 255 });
    writePixel(data, size, 1, 1, { r: 8, g: 8, b: 8, a: 80 });
    const mask = new Uint8Array(size * size);
    mask[0] = 1;
    mask[1] = 1;
    mask[size + 1] = 1;
    const selection = { kind: "lasso" as const, mask, bounds: { x: 0, y: 0, w: 2, h: 2 } };
    assert.equal(flipSelectionHorizontal(data, size, selection), true);
    assert.deepEqual(readPixel(data, size, 0, 0), { r: 0, g: 2, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, size, 1, 0), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, size, 0, 1), { r: 8, g: 8, b: 8, a: 80 });
    assert.deepEqual(readPixel(data, size, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(data, size, 2, 0), { r: 0, g: 0, b: 3, a: 255 });
    const mirrored = mirrorSelectionHorizontal(selection, size);
    assert.equal(mirrored.kind, "lasso");
    if (mirrored.kind === "lasso") {
      assert.equal(mirrored.mask[0], 1);
      assert.equal(mirrored.mask[1], 1);
      assert.equal(mirrored.mask[size], 1);
      assert.equal(mirrored.mask[size + 1], 0);
    }
    const flippedBack = createPixels(size);
    writePixel(flippedBack, size, 0, 0, { r: 0, g: 2, b: 0, a: 255 });
    writePixel(flippedBack, size, 1, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(flippedBack, size, 0, 1, { r: 8, g: 8, b: 8, a: 80 });
    writePixel(flippedBack, size, 2, 0, { r: 0, g: 0, b: 3, a: 255 });
    assert.equal(flipSelectionHorizontal(flippedBack, size, mirrored), true);
    assert.deepEqual(readPixel(flippedBack, size, 0, 0), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(flippedBack, size, 1, 0), { r: 0, g: 2, b: 0, a: 255 });
    assert.deepEqual(readPixel(flippedBack, size, 1, 1), { r: 8, g: 8, b: 8, a: 80 });
    assert.deepEqual(readPixel(flippedBack, size, 2, 0), { r: 0, g: 0, b: 3, a: 255 });
    const canvas = createPixels(2);
    writePixel(canvas, 2, 0, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(canvas, 2, 1, 0, { r: 2, g: 0, b: 0, a: 200 });
    writePixel(canvas, 2, 0, 1, { r: 3, g: 0, b: 0, a: 10 });
    writePixel(canvas, 2, 1, 1, { r: 4, g: 0, b: 0, a: 0 });
    assert.equal(flipSelectionHorizontal(canvas, 2, null), true);
    assert.equal(canvas.length, 16);
    assert.deepEqual(readPixel(canvas, 2, 0, 0), { r: 2, g: 0, b: 0, a: 200 });
    assert.deepEqual(readPixel(canvas, 2, 1, 0), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(canvas, 2, 0, 1), { r: 4, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(canvas, 2, 1, 1), { r: 3, g: 0, b: 0, a: 10 });
    assert.equal(flipSelectionHorizontal(canvas, 2, null), true);
    assert.deepEqual(readPixel(canvas, 2, 0, 0), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(canvas, 2, 1, 1), { r: 4, g: 0, b: 0, a: 0 });
  });

  it("names duplicated pixel tabs without colliding", () => {
    assert.equal(duplicatePixelTabName("キャラクター", ["キャラクター"]), "キャラクター（1）");
    assert.equal(duplicatePixelTabName("キャラクター", ["キャラクター", "キャラクター（1）"]), "キャラクター（2）");
    assert.equal(duplicatePixelTabName("キャラクター（1）", ["キャラクター（1）"]), "キャラクター（2）");
    assert.equal(duplicatePixelTabName("キャラクター（1）", ["キャラクター（1）", "キャラクター（2）"]), "キャラクター（3）");
    assert.equal(duplicatePixelTabName("キャラクター（2）", ["キャラクター（2）"]), "キャラクター（1）");
    assert.equal(duplicatePixelTabName("  ", []), "キャンバス（1）");
  });

  it("copies a selection without touching the source and stamps transparency inside the mask", () => {
    const size = 4;
    const canvas = createPixels(size);
    writePixel(canvas, size, 1, 1, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(canvas, size, 2, 1, { r: 0, g: 0, b: 0, a: 0 });
    writePixel(canvas, size, 0, 0, { r: 9, g: 9, b: 9, a: 255 });
    const before = [...canvas];
    const rect = copyPixelSelection(canvas, size, { kind: "rect", rect: { x: 1, y: 1, w: 2, h: 1 } });
    assert.ok(rect);
    assert.equal(rect.w, 2);
    assert.equal(rect.h, 1);
    assert.deepEqual([...rect.mask], [1, 1]);
    assert.deepEqual([...rect.rgba.slice(0, 4)], [255, 0, 0, 255]);
    assert.deepEqual([...rect.rgba.slice(4, 8)], [0, 0, 0, 0]);
    assert.deepEqual([...canvas], before);
    const mask = new Uint8Array(size * size);
    mask[1 * size + 1] = 1;
    mask[2 * size + 2] = 1;
    const lasso = copyPixelSelection(canvas, size, { kind: "lasso", mask, bounds: { x: 1, y: 1, w: 2, h: 2 } });
    assert.ok(lasso);
    assert.equal(lasso.mask[0], 1);
    assert.equal(lasso.mask[lasso.w + 1], 1);
    assert.equal(lasso.mask[1], 0);
    const dest = createPixels(size);
    writePixel(dest, size, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    writePixel(dest, size, 1, 0, { r: 4, g: 5, b: 6, a: 255 });
    const history = emptyPixelHistory();
    const snapshot = new Uint8ClampedArray(dest);
    stampPixelClip(dest, size, rect, -1, 0);
    notePixelHistory(history, snapshot);
    assert.deepEqual(readPixel(dest, size, 0, 0), { r: 1, g: 2, b: 3, a: 255 });
    assert.deepEqual(readPixel(dest, size, 1, 0), { r: 4, g: 5, b: 6, a: 255 });
    const landed = pastedSelection(rect, -1, 0, size);
    assert.deepEqual(landed, { kind: "rect", rect: { x: 0, y: 0, w: 1, h: 1 } });
    const lassoLanded = pastedSelection(lasso, 3, 3, size);
    assert.equal(lassoLanded?.kind, "lasso");
    if (lassoLanded?.kind === "lasso") assert.equal(lassoLanded.mask[3 * size + 3], 1);
    assert.equal(pastedSelection(rect, 8, 8, size), null);
    assert.equal(clipHas(rect, -1, 0, 0, 0), true);
    assert.equal(clipHas(rect, -1, 0, 1, 0), false);
    const undone = undoPixelHistory(history, new Uint8ClampedArray(dest));
    assert.ok(undone);
    assert.deepEqual(readPixel(undone, size, 0, 0), { r: 1, g: 2, b: 3, a: 255 });
    assert.deepEqual([...canvas], before);
  });

  it("rotates and scales a clip without touching the source or the outside", () => {
    const size = 4;
    const canvas = createPixels(size);
    writePixel(canvas, size, 0, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(canvas, size, 1, 0, { r: 2, g: 0, b: 0, a: 255 });
    writePixel(canvas, size, 0, 1, { r: 3, g: 0, b: 0, a: 128 });
    writePixel(canvas, size, 1, 1, { r: 4, g: 0, b: 0, a: 0 });
    writePixel(canvas, size, 3, 3, { r: 9, g: 9, b: 9, a: 255 });
    const before = [...canvas];
    const clip = copyPixelSelection(canvas, size, { kind: "rect", rect: { x: 0, y: 0, w: 2, h: 2 } });
    assert.ok(clip);
    const turned = warpPixels(canvas, size, clip, 0, 0, { cx: 1, cy: 1, scaleX: 1, scaleY: 1, degrees: 90, filter: "nearest" });
    assert.deepEqual(readPixel(turned.data, size, 0, 0), { r: 3, g: 0, b: 0, a: 128 });
    assert.deepEqual(readPixel(turned.data, size, 1, 0), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(turned.data, size, 0, 1), { r: 4, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(turned.data, size, 1, 1), { r: 2, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(turned.data, size, 3, 3), { r: 9, g: 9, b: 9, a: 255 });
    assert.equal(turned.selection?.kind, "rect");
    const spun = warpPixels(canvas, size, clip, 0, 0, { cx: 1, cy: 1, scaleX: 1, scaleY: 1, degrees: 180, filter: "nearest" });
    assert.deepEqual(readPixel(spun.data, size, 0, 0), { r: 4, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(spun.data, size, 1, 1), { r: 1, g: 0, b: 0, a: 255 });
    const right = warpPixels(canvas, size, clip, 0, 0, { cx: 1, cy: 1, scaleX: 1, scaleY: 1, degrees: 270, filter: "nearest" });
    assert.deepEqual(readPixel(right.data, size, 1, 0), { r: 4, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(right.data, size, 0, 1), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(right.data, size, 1, 1), { r: 3, g: 0, b: 0, a: 128 });
    const smooth = warpPixels(canvas, size, clip, 0, 0, { cx: 1, cy: 1, scaleX: 1, scaleY: 1, degrees: 0, filter: "bilinear" });
    assert.deepEqual(readPixel(smooth.data, size, 0, 0), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(smooth.data, size, 0, 1), { r: 3, g: 0, b: 0, a: 128 });
    const dot = copyPixelSelection(canvas, size, { kind: "rect", rect: { x: 3, y: 3, w: 1, h: 1 } });
    assert.ok(dot);
    const grown = warpPixels(canvas, size, dot, 3, 3, { cx: 3.5, cy: 3.5, scaleX: 2, scaleY: 2, degrees: 0, filter: "nearest" });
    assert.deepEqual(readPixel(grown.data, size, 3, 3), { r: 9, g: 9, b: 9, a: 255 });
    assert.deepEqual(readPixel(grown.data, size, 2, 2), { r: 9, g: 9, b: 9, a: 255 });
    assert.deepEqual(readPixel(grown.data, size, 0, 0), { r: 1, g: 0, b: 0, a: 255 });
    const shifted = warpPixels(canvas, size, clip, 0, 0, { cx: 3, cy: 1, scaleX: 1, scaleY: 1, degrees: 0, filter: "nearest" });
    assert.deepEqual(readPixel(shifted.data, size, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(shifted.data, size, 3, 0), { r: 2, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(shifted.data, size, 3, 3), { r: 9, g: 9, b: 9, a: 255 });
    const mask = new Uint8Array(size * size);
    mask[0] = 1;
    const lasso = copyPixelSelection(canvas, size, { kind: "lasso", mask, bounds: { x: 0, y: 0, w: 1, h: 1 } });
    assert.ok(lasso);
    const moved = warpPixels(canvas, size, lasso, 0, 0, { cx: 2.5, cy: 0.5, scaleX: 1, scaleY: 1, degrees: 0, filter: "nearest" });
    assert.deepEqual(readPixel(moved.data, size, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(moved.data, size, 2, 0), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(moved.data, size, 1, 0), { r: 2, g: 0, b: 0, a: 255 });
    assert.equal(moved.selection?.kind, "rect");
    const linked = warpSetWidth(clip, 1, 4, true);
    assert.equal(warpEdge(clip.w, linked.scaleX), 4);
    assert.equal(warpEdge(clip.h, linked.scaleY), 4);
    assert.deepEqual([...canvas], before);
  });

  it("keeps right angles exact and rotates free angles in existing colors", () => {
    assert.equal(dotWarpScale(8, 8), 8);
    assert.equal(dotWarpScale(128, 64), 8);
    assert.equal(dotWarpScale(200, 10), 4);
    assert.equal(dotWarpScale(256, 256), 4);
    assert.equal(dotWarpScale(600, 600), 1);
    const size = 16;
    const canvas = createPixels(size);
    writePixel(canvas, size, 0, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(canvas, size, 1, 0, { r: 2, g: 0, b: 0, a: 255 });
    writePixel(canvas, size, 0, 1, { r: 3, g: 0, b: 0, a: 128 });
    writePixel(canvas, size, 1, 1, { r: 0, g: 0, b: 0, a: 0 });
    const clearAt = (1 * size + 1) * 4;
    canvas[clearAt] = 8;
    canvas[clearAt + 1] = 8;
    canvas[clearAt + 2] = 8;
    writePixel(canvas, size, 15, 15, { r: 9, g: 9, b: 9, a: 255 });
    for (let x = 4; x <= 11; x += 1) writePixel(canvas, size, x, 8, { r: 255, g: 0, b: 0, a: 255 });
    const before = [...canvas];
    const clip = copyPixelSelection(canvas, size, { kind: "rect", rect: { x: 0, y: 0, w: 2, h: 2 } });
    assert.ok(clip);
    const right = { cx: 1, cy: 1, scaleX: 1, scaleY: 1, degrees: 90, filter: "dot" as const };
    const turned = warpPixels(canvas, size, clip, 0, 0, right);
    const nearest = warpPixels(canvas, size, clip, 0, 0, { ...right, filter: "nearest" });
    assert.deepEqual([...turned.data], [...nearest.data]);
    assert.deepEqual(readPixel(turned.data, size, 0, 0), { r: 3, g: 0, b: 0, a: 128 });
    assert.deepEqual(readPixel(turned.data, size, 15, 15), { r: 9, g: 9, b: 9, a: 255 });
    const grown = warpPixels(canvas, size, clip, 0, 0, { cx: 1, cy: 1, scaleX: 2, scaleY: 2, degrees: 0, filter: "dot" });
    const grownNear = warpPixels(canvas, size, clip, 0, 0, { cx: 1, cy: 1, scaleX: 2, scaleY: 2, degrees: 0, filter: "nearest" });
    assert.deepEqual([...grown.data], [...grownNear.data]);
    const line = copyPixelSelection(canvas, size, { kind: "rect", rect: { x: 4, y: 8, w: 8, h: 1 } });
    assert.ok(line);
    const spin = { cx: 8, cy: 8.5, scaleX: 1, scaleY: 1, degrees: 45, filter: "dot" as const };
    const dotted = warpPixels(canvas, size, line, 4, 8, spin, null, { quality: "final" });
    const preview = warpPixels(canvas, size, line, 4, 8, spin, null, { quality: "preview" });
    const again = warpPixels(canvas, size, line, 4, 8, spin, null, { quality: "final" });
    assert.deepEqual([...dotted.data], [...again.data]);
    assert.deepEqual([...canvas], before);
    const seen = new Set<string>();
    let opaque = 0;
    const mask = new Uint8Array(size * size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const pixel = readPixel(dotted.data, size, x, y);
        const source = readPixel(canvas, size, x, y);
        if (x === 15 && y === 15) {
          assert.deepEqual(pixel, { r: 9, g: 9, b: 9, a: 255 });
          continue;
        }
        const onLine = y === 8 && x >= 4 && x <= 11;
        if (!onLine && pixel.r === source.r && pixel.g === source.g && pixel.b === source.b && pixel.a === source.a) continue;
        if (pixel.a === 0) {
          assert.equal(pixel.r, 0);
          assert.equal(pixel.g, 0);
          assert.equal(pixel.b, 0);
          continue;
        }
        seen.add(`${pixel.r},${pixel.g},${pixel.b},${pixel.a}`);
        opaque += 1;
        mask[y * size + x] = 1;
      }
    }
    assert.deepEqual([...seen], ["255,0,0,255"]);
    assert.ok(opaque >= 8);
    let start = -1;
    for (let index = 0; index < mask.length; index += 1) {
      if (mask[index] === 1) {
        start = index;
        break;
      }
    }
    assert.ok(start >= 0);
    const queue = [start];
    const visited = new Uint8Array(size * size);
    visited[start] = 1;
    let reached = 0;
    while (queue.length > 0) {
      const index = queue.pop() ?? 0;
      reached += 1;
      const x = index % size;
      const y = Math.floor(index / size);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          const next = ny * size + nx;
          if (mask[next] !== 1 || visited[next] === 1) continue;
          visited[next] = 1;
          queue.push(next);
        }
      }
    }
    assert.equal(reached, opaque);
    let previewOpaque = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const pixel = readPixel(preview.data, size, x, y);
        const source = readPixel(canvas, size, x, y);
        if (x === 15 && y === 15) continue;
        const onLine = y === 8 && x >= 4 && x <= 11;
        if (!onLine && pixel.r === source.r && pixel.g === source.g && pixel.b === source.b && pixel.a === source.a) continue;
        if (pixel.a === 0) continue;
        assert.deepEqual(pixel, { r: 255, g: 0, b: 0, a: 255 });
        previewOpaque += 1;
      }
    }
    assert.ok(Math.abs(previewOpaque - opaque) <= 4);
    const angled = warpPixels(canvas, size, clip, 0, 0, { cx: 1, cy: 1, scaleX: 1, scaleY: 1, degrees: 30, filter: "dot" });
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if ((x === 15 && y === 15) || (y === 8 && x >= 4 && x <= 11)) continue;
        const pixel = readPixel(angled.data, size, x, y);
        if (pixel.a === 0) {
          const source = readPixel(canvas, size, x, y);
          const cleared = pixel.r === 0 && pixel.g === 0 && pixel.b === 0;
          const untouched = pixel.r === source.r && pixel.g === source.g && pixel.b === source.b;
          assert.ok(cleared || untouched);
          continue;
        }
        assert.ok(pixel.a === 255 || pixel.a === 128);
        assert.notEqual(`${pixel.r},${pixel.g},${pixel.b}`, "8,8,8");
      }
    }
    const blue = createPixels(size);
    for (let y = 6; y < 10; y += 1) {
      for (let x = 6; x < 10; x += 1) writePixel(blue, size, x, y, { r: 0, g: 0, b: 255, a: 200 });
    }
    const block = copyPixelSelection(blue, size, { kind: "rect", rect: { x: 6, y: 6, w: 4, h: 4 } });
    assert.ok(block);
    const blueBefore = [...blue];
    const snapped = warpPixels(blue, size, block, 6, 6, { cx: 8, cy: 8, scaleX: 1, scaleY: 1, degrees: 20, filter: "dot" }, null, {
      palette: [{ r: 255, g: 0, b: 0 }, null, null, null],
    });
    let snappedCount = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const pixel = readPixel(snapped.data, size, x, y);
        if (pixel.a === 0) continue;
        assert.deepEqual(pixel, { r: 255, g: 0, b: 0, a: 200 });
        snappedCount += 1;
      }
    }
    assert.ok(snappedCount > 0);
    const shrunk = warpPixels(blue, size, block, 6, 6, { cx: 8, cy: 8, scaleX: 0.5, scaleY: 0.5, degrees: 0, filter: "dot" });
    let shrinkCount = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const pixel = readPixel(shrunk.data, size, x, y);
        if (pixel.a === 0) continue;
        assert.deepEqual(pixel, { r: 0, g: 0, b: 255, a: 200 });
        shrinkCount += 1;
      }
    }
    assert.ok(shrinkCount > 0 && shrinkCount < 16);
    const enlarged = warpPixels(blue, size, block, 6, 6, { cx: 8, cy: 8, scaleX: 1.5, scaleY: 1.5, degrees: 0, filter: "dot" });
    let growCount = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const pixel = readPixel(enlarged.data, size, x, y);
        if (pixel.a === 0) continue;
        assert.deepEqual(pixel, { r: 0, g: 0, b: 255, a: 200 });
        growCount += 1;
      }
    }
    assert.ok(growCount > 16);
    const row = createPixels(size);
    const red = { r: 219, g: 36, b: 36, a: 255 };
    for (let x = 6; x <= 9; x += 1) writePixel(row, size, x, 8, red);
    writePixel(row, size, 2, 2, { r: 1, g: 2, b: 3, a: 255 });
    const rowSelect = { kind: "rect" as const, rect: { x: 6, y: 8, w: 4, h: 1 } };
    const rowClip = copyPixelSelection(row, size, rowSelect);
    assert.ok(rowClip);
    const turnedWarp = { cx: 8, cy: 8.5, scaleX: 1, scaleY: 1, degrees: 90, filter: "nearest" as const };
    const fenced = warpPixels(row, size, rowClip, 6, 8, turnedWarp, rowSelect);
    const floating = warpPixels(row, size, rowClip, 6, 8, turnedWarp, null);
    const opaqueAt = (data: Uint8ClampedArray) => {
      const cells: string[] = [];
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          if (readPixel(data, size, x, y).a > 0 && !(x === 2 && y === 2)) cells.push(`${x},${y}`);
        }
      }
      return cells;
    };
    assert.ok(opaqueAt(fenced.data).every((cell) => cell.endsWith(",8")));
    const freeCells = opaqueAt(floating.data);
    assert.ok(freeCells.some((cell) => !cell.endsWith(",8")));
    assert.equal(readPixel(row, size, 2, 2).r, 1);
    assert.equal(readPixel(floating.data, size, 2, 2).r, 1);
    assert.ok(floating.selection);
    const turnedBox = floating.selection.kind === "rect" ? floating.selection.rect : floating.selection.bounds;
    assert.ok(turnedBox.y < 8 || turnedBox.y + turnedBox.h > 9);
    const grownWarp = { cx: 5, cy: 5, scaleX: 3, scaleY: 3, degrees: 0, filter: "nearest" as const };
    const patch = createPixels(size);
    writePixel(patch, size, 4, 4, { r: 0, g: 0, b: 255, a: 200 });
    writePixel(patch, size, 5, 4, { r: 0, g: 0, b: 255, a: 200 });
    writePixel(patch, size, 4, 5, { r: 0, g: 0, b: 255, a: 200 });
    writePixel(patch, size, 5, 5, { r: 0, g: 0, b: 255, a: 200 });
    const grownClip = copyPixelSelection(patch, size, { kind: "rect", rect: { x: 4, y: 4, w: 2, h: 2 } });
    assert.ok(grownClip);
    const outside = warpPixels(patch, size, grownClip, 4, 4, grownWarp, null);
    let outsideCount = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const pixel = readPixel(outside.data, size, x, y);
        if (pixel.a === 0) continue;
        if (x < 4 || y < 4 || x > 5 || y > 5) outsideCount += 1;
      }
    }
    assert.ok(outsideCount > 0);
    assert.equal(readPixel(patch, size, 4, 4).b, 255);
    const edge = createPixels(size);
    writePixel(edge, size, 15, 8, red);
    const edgeClip = copyPixelSelection(edge, size, { kind: "rect", rect: { x: 15, y: 8, w: 1, h: 1 } });
    assert.ok(edgeClip);
    const spilled = warpPixels(edge, size, edgeClip, 15, 8, { cx: 15.5, cy: 8.5, scaleX: 4, scaleY: 4, degrees: 0, filter: "nearest" }, null);
    assert.equal(spilled.data.length, size * size * 4);
    const shrunkAgain = warpPixels(patch, size, grownClip, 4, 4, { cx: 5, cy: 5, scaleX: 0.5, scaleY: 0.5, degrees: 0, filter: "nearest" });
    let leftover = 0;
    for (let y = 4; y <= 5; y += 1) {
      for (let x = 4; x <= 5; x += 1) {
        if (readPixel(shrunkAgain.data, size, x, y).a > 0) leftover += 1;
      }
    }
    assert.ok(leftover < 4);
    const diagonal = createPixels(size);
    for (let i = 2; i < 12; i += 1) writePixel(diagonal, size, i, i, { r: 20, g: 30, b: 40, a: 255 });
    const diagClip = copyPixelSelection(diagonal, size, { kind: "rect", rect: { x: 2, y: 2, w: 10, h: 10 } });
    assert.ok(diagClip);
    const diagBefore = [...diagonal];
    const diagWarp = { cx: 7, cy: 7, scaleX: 1, scaleY: 1, degrees: 20, filter: "dot" as const };
    const diagDot = warpPixels(diagonal, size, diagClip, 2, 2, diagWarp);
    const diagNear = warpPixels(diagonal, size, diagClip, 2, 2, { ...diagWarp, filter: "nearest" });
    let nearCount = 0;
    let dotCount = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const dotPixel = readPixel(diagDot.data, size, x, y);
        const nearPixel = readPixel(diagNear.data, size, x, y);
        if (nearPixel.a > 0) {
          nearCount += 1;
          assert.deepEqual(dotPixel, nearPixel);
        }
        if (dotPixel.a === 0) continue;
        dotCount += 1;
        assert.deepEqual(dotPixel, { r: 20, g: 30, b: 40, a: 255 });
      }
    }
    assert.ok(dotCount > nearCount);
    assert.deepEqual([...diagonal], diagBefore);
    assert.deepEqual([...blue], blueBefore);
    assert.deepEqual([...canvas], before);
  });

  it("keeps corner scales locked and parks rotate handles outside the corners", () => {
    const clip = { w: 10, h: 6, rgba: new Uint8ClampedArray(0), mask: new Uint8Array(0) };
    const warp = { cx: 20, cy: 15, scaleX: 2, scaleY: 1, degrees: 0, filter: "nearest" as const };
    const locked = warpLockedScales(clip.w, clip.h, warp.scaleX, warp.scaleY, 20, 6);
    assert.ok(Math.abs(locked.scaleX / locked.scaleY - warp.scaleX / warp.scaleY) < 1e-9);
    const same = warpLockedScales(clip.w, clip.h, 2, 1, 10, 3);
    assert.ok(Math.abs(same.scaleX - 2) < 1e-9);
    assert.ok(Math.abs(same.scaleY - 1) < 1e-9);
    const corners = warpCorners(clip, warp);
    const handles = warpRotateHandles(clip, warp, 8);
    assert.equal(handles.length, 4);
    handles.forEach((handle, index) => {
      const corner = corners[index]!;
      const gap = Math.hypot(handle.x - corner.x, handle.y - corner.y);
      assert.ok(Math.abs(gap - 8) < 1e-9);
      const out = Math.hypot(handle.x - warp.cx, handle.y - warp.cy);
      const box = Math.hypot(corner.x - warp.cx, corner.y - warp.cy);
      assert.ok(out > box);
    });
    const edge = { cx: 2, cy: 2, scaleX: 1, scaleY: 1, degrees: 0, filter: "nearest" as const };
    const boxClip = { w: 4, h: 4, rgba: new Uint8ClampedArray(0), mask: new Uint8Array(0) };
    assert.equal(warpHandleAtPoint({ x: -0.4, y: 2 }, 0.5, 2, boxClip, edge), "w");
    assert.equal(warpHandleAtPoint({ x: 4.4, y: 2 }, 0.5, 2, boxClip, edge), "e");
    assert.equal(warpHandleAtPoint({ x: 2, y: -0.4 }, 0.5, 2, boxClip, edge), "n");
    assert.equal(warpHandleAtPoint({ x: 2, y: 4.4 }, 0.5, 2, boxClip, edge), "s");
    assert.equal(warpHandleAtPoint({ x: 2, y: 2 }, 0.5, 2, boxClip, edge), "move");
    const spin = warpRotateHandles(boxClip, edge, 2)[0];
    assert.ok(spin);
    assert.ok(spin.x < 0 && spin.y < 0);
    assert.equal(warpHandleAtPoint(spin, 0.5, 2, boxClip, edge), "rotate");
    assert.equal(warpHandleAtPoint({ x: -8, y: -8 }, 0.5, 2, boxClip, edge), null);
  });

  it("resizes the canvas without resampling and keeps the odd pixel on the end edge", () => {
    const oldW = 4;
    const oldH = 2;
    const canvas = createPixels(oldW, oldH);
    writePixel(canvas, { width: oldW, height: oldH }, 0, 0, { r: 1, g: 2, b: 3, a: 128 });
    writePixel(canvas, { width: oldW, height: oldH }, 3, 1, { r: 9, g: 0, b: 0, a: 0 });
    const clearAt = (1 * oldW + 3) * 4;
    canvas[clearAt + 1] = 7;
    const before = [...canvas];
    assert.equal(canvasAnchorOffset(4, 7, 1), 1);
    assert.equal(canvasAnchorOffset(4, 3, 1), -1);
    assert.equal(clampCanvasEdge(0), null);
    assert.equal(clampCanvasEdge(1.5), null);
    assert.equal(clampCanvasEdge(256), 256);
    assert.equal(clampCanvasEdge(512), 512);
    assert.equal(clampCanvasEdge(513), null);
    assert.equal(PIXEL_CANVAS_LIMIT, 256);
    const steps = canvasSizeChoices(64);
    assert.equal(steps[0], 16);
    assert.equal(steps.at(-1), 256);
    assert.equal(steps.length, 256 / 16);
    assert.equal(steps.includes(144), true);
    assert.equal(steps.includes(256), true);
    assert.equal(steps.includes(512), false);
    assert.equal(new Set(steps).size, steps.length);
    const opened = canvasSizeChoices(512);
    assert.deepEqual(opened.filter((edge) => edge === 512), [512]);
    assert.equal(opened.includes(256), true);
    assert.equal(opened.includes(272), false);
    assert.equal(canvasSizeChoices(20).includes(20), true);
    assert.equal(canvasSizeChoices(20).filter((edge) => edge === 20).length, 1);
    const grown = resizePixelCanvas(canvas, oldW, oldH, 7, 2, 1, 0);
    assert.equal(grown.length, 7 * 2 * 4);
    assert.deepEqual(readPixel(grown, { width: 7, height: 2 }, 1, 0), { r: 1, g: 2, b: 3, a: 128 });
    assert.deepEqual(readPixel(grown, { width: 7, height: 2 }, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(grown, { width: 7, height: 2 }, 4, 1), { r: 9, g: 7, b: 0, a: 0 });
    assert.equal(grown[(1 * 7 + 4) * 4 + 1], 7);
    const tall = resizePixelCanvas(canvas, oldW, oldH, 4, 5, 0, 1);
    assert.deepEqual(readPixel(tall, { width: 4, height: 5 }, 0, 1), { r: 1, g: 2, b: 3, a: 128 });
    assert.deepEqual(readPixel(tall, { width: 4, height: 5 }, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
    const corner = resizePixelCanvas(canvas, oldW, oldH, 6, 4, 2, 2);
    assert.deepEqual(readPixel(corner, { width: 6, height: 4 }, 2, 2), { r: 1, g: 2, b: 3, a: 128 });
    const cropped = resizePixelCanvas(canvas, oldW, oldH, 3, 2, 1, 0);
    assert.deepEqual(readPixel(cropped, { width: 3, height: 2 }, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(cropped, { width: 3, height: 2 }, 2, 1), { r: 9, g: 7, b: 0, a: 0 });
    const frame = canvasPreviewFrame(4, 2, 3, 2, 1, 0);
    assert.equal(frame.viewW, 4);
    assert.equal(frame.oldX, 0);
    assert.equal(frame.nextX, 1);
    const anchors = [0, 1, 2] as const;
    for (const ax of anchors) {
      for (const ay of anchors) {
        const next = resizePixelCanvas(canvas, oldW, oldH, 6, 4, ax, ay);
        const ox = canvasAnchorOffset(oldW, 6, ax);
        const oy = canvasAnchorOffset(oldH, 4, ay);
        assert.deepEqual(readPixel(next, { width: 6, height: 4 }, ox, oy), { r: 1, g: 2, b: 3, a: 128 });
      }
    }
    const selection = shiftPixelSelection({ kind: "rect", rect: { x: 0, y: 0, w: 2, h: 1 } }, 1, 0, { width: 4, height: 2 }, { width: 7, height: 2 });
    assert.deepEqual(selection, { kind: "rect", rect: { x: 1, y: 0, w: 2, h: 1 } });
    assert.deepEqual([...canvas], before);
  });

  it("creates canvases up to 256 and still opens a stored 512 canvas", () => {
    assert.deepEqual(newCanvasSize(128, 128), { width: 128, height: 128 });
    assert.deepEqual(newCanvasSize(144, 144), { width: 144, height: 144 });
    assert.deepEqual(newCanvasSize(160, 160), { width: 160, height: 160 });
    assert.deepEqual(newCanvasSize(256, 256), { width: 256, height: 256 });
    assert.deepEqual(newCanvasSize(256, 128), { width: 256, height: 128 });
    assert.deepEqual(newCanvasSize(128, 256), { width: 128, height: 256 });
    assert.equal(newCanvasSize(257, 257), null);
    assert.equal(newCanvasSize(257, 128), null);
    assert.equal(newCanvasSize(128, 257), null);
    assert.equal(newCanvasSize(512, 512), null);
    assert.equal(newCanvasSize(0, 64), null);
    assert.equal(clampCanvasEdge(512), 512);
    assert.equal(newTabEdge(128, 128), 128);
    assert.equal(newTabEdge(256, 256), 256);
    assert.equal(newTabEdge(144, 144), 64);
    assert.equal(newTabEdge(512, 512), 64);
    assert.equal(newTabEdge(256, 128), 64);
    const mark = (data: Uint8ClampedArray, width: number, height: number) => {
      writePixel(data, { width, height }, 0, 0, { r: 9, g: 8, b: 7, a: 255 });
      writePixel(data, { width, height }, width - 1, height - 1, { r: 4, g: 5, b: 6, a: 180 });
    };
    const growBack = (width: number, height: number, nextW: number, nextH: number) => {
      const source = createPixels(width, height);
      mark(source, width, height);
      const saved = new Uint8ClampedArray(source);
      const grown = resizePixelCanvas(source, width, height, nextW, nextH, 1, 1);
      const ox = canvasAnchorOffset(width, nextW, 1);
      const oy = canvasAnchorOffset(height, nextH, 1);
      assert.deepEqual(readPixel(grown, { width: nextW, height: nextH }, ox, oy), { r: 9, g: 8, b: 7, a: 255 });
      assert.deepEqual(resizePixelCanvas(grown, nextW, nextH, width, height, 1, 1), saved);
    };
    growBack(128, 128, 144, 144);
    growBack(128, 128, 256, 256);
    growBack(128, 64, 256, 128);
    const source512 = createPixels(512, 512);
    mark(source512, 512, 512);
    const saved512 = new Uint8ClampedArray(source512);
    const shrunk = resizePixelCanvas(source512, 512, 512, 256, 256, 0, 0);
    assert.equal(shrunk.length, 256 * 256 * 4);
    assert.deepEqual(readPixel(shrunk, 256, 0, 0), { r: 9, g: 8, b: 7, a: 255 });
    assert.deepEqual(source512, saved512);
    const wide = createPixels(256, 128);
    writePixel(wide, { width: 256, height: 128 }, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    const tall = createPixels(128, 256);
    writePixel(tall, { width: 128, height: 256 }, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    const huge = createPixels(400, 200);
    writePixel(huge, { width: 400, height: 200 }, 0, 0, { r: 0, g: 255, b: 0, a: 255 });
    for (const edge of [128, 144, 160, 256]) {
      assert.equal(blitContain(wide, 256, 128, edge, edge).length, edge * edge * 4);
      assert.equal(blitContain(tall, 128, 256, edge, edge).length, edge * edge * 4);
      assert.equal(blitContain(huge, 400, 200, edge, edge).length, edge * edge * 4);
    }
  });

  it("trims only fully clear margins and keeps semi-transparent pixels and hidden RGB", () => {
    const width = 5;
    const height = 4;
    const canvas = createPixels(width, height);
    writePixel(canvas, { width, height }, 0, 0, { r: 9, g: 7, b: 1, a: 0 });
    const outside = (0 * width + 0) * 4;
    canvas[outside] = 9;
    canvas[outside + 1] = 7;
    canvas[outside + 2] = 1;
    writePixel(canvas, { width, height }, 1, 1, { r: 1, g: 2, b: 3, a: 128 });
    writePixel(canvas, { width, height }, 2, 1, { r: 0, g: 0, b: 0, a: 0 });
    const inside = (1 * width + 2) * 4;
    canvas[inside] = 8;
    canvas[inside + 1] = 8;
    canvas[inside + 2] = 8;
    writePixel(canvas, { width, height }, 3, 2, { r: 4, g: 5, b: 6, a: 1 });
    const before = [...canvas];
    assert.equal(opaquePixelBounds(createPixels(width, height), { width, height }), null);
    const bounds = opaquePixelBounds(canvas, { width, height });
    assert.deepEqual(bounds, { x: 1, y: 1, w: 3, h: 2, left: 1, right: 1, top: 1, bottom: 1 });
    const trimmed = cropPixelCanvas(canvas, width, height, bounds!.x, bounds!.y, bounds!.w, bounds!.h);
    assert.equal(trimmed.length, 3 * 2 * 4);
    assert.deepEqual(readPixel(trimmed, { width: 3, height: 2 }, 0, 0), { r: 1, g: 2, b: 3, a: 128 });
    assert.deepEqual(readPixel(trimmed, { width: 3, height: 2 }, 1, 0), { r: 8, g: 8, b: 8, a: 0 });
    assert.deepEqual(readPixel(trimmed, { width: 3, height: 2 }, 2, 1), { r: 4, g: 5, b: 6, a: 1 });
    const full = opaquePixelBounds(trimmed, { width: 3, height: 2 });
    assert.deepEqual(full, { x: 0, y: 0, w: 3, h: 2, left: 0, right: 0, top: 0, bottom: 0 });
    const tight = createPixels(2, 2);
    writePixel(tight, 2, 0, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(tight, 2, 1, 1, { r: 0, g: 0, b: 1, a: 255 });
    assert.deepEqual(opaquePixelBounds(tight, 2), { x: 0, y: 0, w: 2, h: 2, left: 0, right: 0, top: 0, bottom: 0 });
    const one = cropPixelCanvas(canvas, width, height, 1, 1, 1, 1);
    assert.deepEqual(readPixel(one, 1, 0, 0), { r: 1, g: 2, b: 3, a: 128 });
    assert.deepEqual([...canvas], before);
  });
});

describe("pixel layers", () => {
  it("names layers in order and composites front over back without hiding clear pixels", () => {
    assert.equal(nextPixelLayerName([]), "レイヤー1");
    assert.equal(nextPixelLayerName(["レイヤー1", "髪"]), "レイヤー2");
    assert.equal(nextPixelLayerName(["レイヤー2", "レイヤー9"]), "レイヤー10");
    const size = 2;
    const back = createPixels(size);
    const front = createPixels(size);
    writePixel(back, size, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(back, size, 1, 0, { r: 0, g: 255, b: 0, a: 255 });
    writePixel(front, size, 0, 0, { r: 255, g: 0, b: 0, a: 128 });
    writePixel(front, size, 1, 1, { r: 255, g: 255, b: 0, a: 255 });
    const beforeBack = [...back];
    const flat = compositePixelLayers(
      [
        { id: "front", visible: true, pixels: front },
        { id: "back", visible: true, pixels: back },
      ],
      size,
      size,
    );
    const over = readPixel(flat, size, 0, 0);
    assert.ok(over.r > 100 && over.r < 160);
    assert.ok(over.b > 100 && over.b < 160);
    assert.equal(over.a, 255);
    assert.deepEqual(readPixel(flat, size, 1, 0), { r: 0, g: 255, b: 0, a: 255 });
    assert.deepEqual(readPixel(flat, size, 1, 1), { r: 255, g: 255, b: 0, a: 255 });
    const hidden = compositePixelLayers(
      [
        { id: "front", visible: false, pixels: front },
        { id: "back", visible: true, pixels: back },
      ],
      size,
      size,
      { id: "front", pixels: front },
    );
    assert.deepEqual(readPixel(hidden, size, 0, 0), { r: 0, g: 0, b: 255, a: 255 });
    assert.deepEqual(readPixel(hidden, size, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual([...back], beforeBack);
  });

  it("merges visibility into the lower layer and stamps without deleting the source", () => {
    const size = 1;
    const upper = createPixels(size);
    const lower = createPixels(size);
    writePixel(upper, size, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(lower, size, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    const merged = mergeVisiblePair(upper, true, lower, true);
    assert.equal(merged.visible, true);
    assert.deepEqual(readPixel(merged.pixels, size, 0, 0), { r: 255, g: 0, b: 0, a: 255 });
    const hiddenUpper = mergeVisiblePair(upper, false, lower, true);
    assert.deepEqual(readPixel(hiddenUpper.pixels, size, 0, 0), { r: 0, g: 0, b: 255, a: 255 });
    const hiddenLower = mergeVisiblePair(upper, true, lower, false);
    assert.equal(hiddenLower.visible, true);
    assert.deepEqual(readPixel(hiddenLower.pixels, size, 0, 0), { r: 255, g: 0, b: 0, a: 255 });
    const bothHidden = mergeVisiblePair(upper, false, lower, false);
    assert.equal(bothHidden.visible, false);
    assert.deepEqual(readPixel(bothHidden.pixels, size, 0, 0), { r: 255, g: 0, b: 0, a: 255 });
    const stamped = stampLayerPixels(lower, upper);
    assert.deepEqual(readPixel(stamped, size, 0, 0), { r: 255, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(lower, size, 0, 0), { r: 0, g: 0, b: 255, a: 255 });
    assert.deepEqual(readPixel(upper, size, 0, 0), { r: 255, g: 0, b: 0, a: 255 });
    const clear = createPixels(size);
    blendPixelOver(clear, createPixels(size));
    assert.deepEqual(readPixel(clear, size, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
  });

  it("reorders layers without mixing their pixels and unions trim bounds", () => {
    const layers = ["a", "b", "c"];
    assert.deepEqual(moveLayerIndex(layers, 0, 0), null);
    assert.deepEqual(moveLayerIndex(layers, 0, 1), null);
    assert.deepEqual(moveLayerIndex(layers, 0, 3), ["b", "c", "a"]);
    assert.deepEqual(moveLayerIndex(layers, 2, 0), ["c", "a", "b"]);
    assert.equal(moveLayerIndex(layers, 5, 0), null);
    const size = 4;
    const hair = createPixels(size);
    const body = createPixels(size);
    writePixel(hair, size, 0, 1, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(body, size, 3, 2, { r: 0, g: 1, b: 0, a: 10 });
    assert.deepEqual(unionOpaqueBounds([hair, body], size), { x: 0, y: 1, w: 4, h: 2, left: 0, right: 0, top: 1, bottom: 1 });
    assert.equal(unionOpaqueBounds([createPixels(size)], size), null);
  });

  it("keeps an irregular mask and its origin when copying, including clear cells", () => {
    const size = 4;
    const canvas = createPixels(size);
    writePixel(canvas, size, 1, 1, { r: 9, g: 0, b: 0, a: 0 });
    const mask = new Uint8Array(size * size);
    mask[1 * size + 1] = 1;
    mask[1 * size + 2] = 1;
    const clip = copyPixelSelection(canvas, size, { kind: "lasso", mask, bounds: { x: 1, y: 1, w: 2, h: 1 } });
    assert.ok(clip);
    assert.equal(clip.x, 1);
    assert.equal(clip.y, 1);
    assert.deepEqual([...clip.mask], [1, 1]);
    assert.equal(clip.rgba[3], 0);
    const dest = createPixels(size);
    writePixel(dest, size, 1, 1, { r: 1, g: 2, b: 3, a: 255 });
    stampPixelClip(dest, size, clip, clip.x ?? 0, clip.y ?? 0);
    assert.deepEqual(readPixel(dest, size, 1, 1), { r: 1, g: 2, b: 3, a: 255 });
    assert.deepEqual(readPixel(dest, size, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
  });

  it("pastes opaque and partial alpha, and leaves clear cells and the outside alone", () => {
    const size = 4;
    const dest = createPixels(size);
    writePixel(dest, size, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(dest, size, 1, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(dest, size, 2, 0, { r: 0, g: 0, b: 255, a: 255 });
    const rgba = new Uint8ClampedArray(3 * 4);
    rgba.set([255, 0, 0, 255], 0);
    rgba.set([255, 0, 0, 128], 4);
    rgba.set([0, 0, 0, 0], 8);
    const clip = { w: 3, h: 1, rgba, mask: new Uint8Array([1, 1, 1]) };
    const limit = { kind: "rect" as const, rect: { x: 0, y: 0, w: 2, h: 1 } };
    stampPixelClip(dest, size, clip, 0, 0, limit);
    assert.deepEqual(readPixel(dest, size, 0, 0), { r: 255, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(dest, size, 1, 0), { r: 128, g: 0, b: 127, a: 255 });
    assert.deepEqual(readPixel(dest, size, 2, 0), { r: 0, g: 0, b: 255, a: 255 });
  });

  it("keeps a pasted clip that lands outside the copy selection", () => {
    const size = 6;
    const source = createPixels(size);
    writePixel(source, size, 1, 1, { r: 9, g: 1, b: 2, a: 255 });
    writePixel(source, size, 2, 1, { r: 9, g: 3, b: 4, a: 255 });
    const copied = { kind: "rect" as const, rect: { x: 1, y: 1, w: 2, h: 1 } };
    const clip = copyPixelSelection(source, size, copied);
    assert.ok(clip);
    const dest = createPixels(size);
    writePixel(dest, size, 0, 0, { r: 1, g: 1, b: 1, a: 255 });
    stampPixelClip(dest, size, clip, 4, 4);
    assert.deepEqual(readPixel(dest, size, 0, 0), { r: 1, g: 1, b: 1, a: 255 });
    assert.deepEqual(readPixel(dest, size, 4, 4), { r: 9, g: 1, b: 2, a: 255 });
    assert.deepEqual(readPixel(dest, size, 5, 4), { r: 9, g: 3, b: 4, a: 255 });
    assert.deepEqual(readPixel(source, size, 1, 1), { r: 9, g: 1, b: 2, a: 255 });
  });

  it("keeps a flood and a gradient inside an irregular selection", () => {
    const size = 4;
    const data = createPixels(size);
    for (let y = 0; y < size; y += 1) writePixel(data, size, 0, y, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(data, size, 1, 0, { r: 1, g: 0, b: 0, a: 255 });
    const mask = new Uint8Array(size * size);
    mask[0] = 1;
    mask[size] = 1;
    const lasso = { kind: "lasso" as const, mask, bounds: { x: 0, y: 0, w: 1, h: 2 } };
    const blue = { r: 0, g: 0, b: 255, a: 255 };
    assert.equal(floodRgb(data, size, 1, 0, blue, lasso), 0);
    assert.equal(floodRgb(data, size, 0, 0, blue, lasso), 2);
    assert.deepEqual(readPixel(data, size, 0, 0), blue);
    assert.deepEqual(readPixel(data, size, 0, 1), blue);
    assert.deepEqual(readPixel(data, size, 0, 2), { r: 1, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, size, 1, 0), { r: 1, g: 0, b: 0, a: 255 });
    const line = createPixels(size);
    writePixel(line, size, 0, 1, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(line, size, 1, 1, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(line, size, 2, 1, { r: 255, g: 0, b: 0, a: 255 });
    const miss = { kind: "rect" as const, rect: { x: 0, y: 0, w: 1, h: 1 } };
    assert.equal(applyPixelGradient(line, size, 0, 1, 2, 1, miss), false);
    assert.deepEqual(readPixel(line, size, 1, 1), { r: 0, g: 0, b: 0, a: 255 });
    assert.equal(applyPixelGradient(line, size, 0, 1, 2, 1, { kind: "rect", rect: { x: 1, y: 1, w: 1, h: 1 } }), true);
    assert.deepEqual(readPixel(line, size, 1, 1), { r: 128, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(line, size, 0, 1), { r: 0, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(line, size, 2, 1), { r: 255, g: 0, b: 0, a: 255 });
  });

  it("floats a selection without erasing the destination until the opaque cells land", () => {
    const size = 4;
    const base = createPixels(size);
    writePixel(base, size, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(base, size, 0, 1, { r: 0, g: 0, b: 0, a: 0 });
    writePixel(base, size, 2, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(base, size, 2, 1, { r: 0, g: 255, b: 0, a: 255 });
    const selection = { kind: "rect" as const, rect: { x: 0, y: 0, w: 1, h: 2 } };
    const clip = copyPixelSelection(base, size, selection);
    assert.ok(clip);
    const placed = commitFloatMove(base, null, size, size, selection, clip, 2, 0);
    assert.deepEqual(readPixel(placed.pixels, size, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(placed.pixels, size, 2, 0), { r: 255, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(placed.pixels, size, 2, 1), { r: 0, g: 255, b: 0, a: 255 });
    assert.deepEqual(readPixel(base, size, 0, 0), { r: 255, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(base, size, 2, 0), { r: 0, g: 0, b: 255, a: 255 });
    const off = commitFloatMove(base, null, size, size, selection, clip, -1, 0);
    assert.equal(readPixel(off.pixels, size, 0, 0).a, 0);
    assert.ok(off.rest);
    assert.equal(off.rest.x, -1);
    const lx = -1 - off.rest.x;
    const ly = 0 - off.rest.y;
    const at = (ly * off.rest.width + lx) * 4;
    assert.equal(off.rest.pixels[at], 255);
    assert.equal(off.rest.pixels[at + 3], 255);
    assert.deepEqual(readPixel(base, size, 2, 0), { r: 0, g: 0, b: 255, a: 255 });
  });

  it("copies a layer under the source without sharing pixels, rest, or markers", () => {
    const size = 2;
    const top = createPixels(size);
    const mid = createPixels(size);
    const low = createPixels(size);
    writePixel(mid, size, 0, 0, { r: 10, g: 20, b: 30, a: 255 });
    const restPixels = new Uint8ClampedArray([1, 2, 3, 4]);
    const layers = [
      { id: "top", name: "上", visible: true, opacity: 100, kind: "pixel" as const, x: 0, y: 0, imgW: size, imgH: size, pixels: top, png: "keep", rest: null, restPng: "", picks: undefined },
      {
        id: "mid",
        name: "本体",
        visible: false,
        opacity: 40,
        kind: "pixel" as const,
        x: 0,
        y: 0,
        imgW: size,
        imgH: size,
        pixels: mid,
        png: "cached",
        rest: { x: -1, y: 2, width: 1, height: 1, pixels: restPixels },
        restPng: "rest-cached",
        picks: [{ id: 3, kind: "push", pace: "steady", u: 0.2, v: 0.4, radius: 1, angle: 1.2, span: 0.3, cells: [{ x: 1, y: 0 }], arrows: [{ id: 1, u: 0.1, v: 0.2, angle: 0.5, span: 0.2 }] }],
      },
      { id: "low", name: "下", visible: true, opacity: 100, kind: "image" as const, x: 4, y: 5, imgW: size, imgH: size, pixels: low, png: "", rest: null, restPng: "", picks: undefined },
    ];
    assert.equal(duplicateLayerBelow(layers, "missing", "new"), null);
    assert.equal(duplicateLayerBelow(layers, "mid", "mid"), null);
    const placed = duplicateLayerBelow(layers, "mid", "copy");
    assert.ok(placed);
    assert.deepEqual(placed.layers.map((layer) => layer.id), ["top", "mid", "copy", "low"]);
    const source = placed.layers[1]!;
    const copy = placed.layers[2]!;
    assert.equal(copy.id, "copy");
    assert.equal(copy.name, "本体");
    assert.equal(copy.visible, false);
    assert.equal(copy.opacity, 40);
    assert.equal(copy.kind, "pixel");
    assert.equal(source.pixels, mid);
    assert.notEqual(copy.pixels, mid);
    assert.deepEqual([...copy.pixels], [...mid]);
    assert.equal(source.png, "cached");
    assert.equal(copy.png, "");
    assert.ok(copy.rest);
    assert.notEqual(copy.rest.pixels, restPixels);
    assert.deepEqual([...copy.rest.pixels], [...restPixels]);
    assert.equal(copy.rest.x, -1);
    assert.notEqual(copy.picks, source.picks);
    assert.notEqual(copy.picks?.[0], source.picks?.[0]);
    assert.notEqual(copy.picks?.[0]?.cells, source.picks?.[0]?.cells);
    assert.deepEqual(copy.picks?.[0]?.cells, [{ x: 1, y: 0 }]);
    copy.pixels[0] = 99;
    copy.rest.pixels[0] = 77;
    copy.picks?.[0]?.cells.push({ x: 0, y: 1 });
    assert.equal(mid[0], 10);
    assert.equal(restPixels[0], 1);
    assert.deepEqual(source.picks?.[0]?.cells, [{ x: 1, y: 0 }]);
    assert.equal(layers.length, 3);
    const last = duplicateLayerBelow(placed.layers, "low", "guide");
    assert.deepEqual(last?.layers.map((layer) => layer.id), ["top", "mid", "copy", "low", "guide"]);
    assert.equal(last?.layers[4]?.kind, "image");
    assert.equal(last?.layers[4]?.x, 4);
    assert.notEqual(last?.layers[4]?.pixels, low);
    const shown = createPixels(size);
    writePixel(shown, size, 1, 1, { r: 10, g: 20, b: 30, a: 255 });
    const single = [{ id: "only", name: "本体", visible: true, opacity: 100, kind: "pixel" as const, x: 0, y: 0, imgW: size, imgH: size, pixels: shown, png: "", rest: null, restPng: "" }];
    const before = compositePixelLayers(single, size, size);
    const duplicated = duplicateLayerBelow(single, "only", "twin");
    assert.ok(duplicated);
    const after = compositePixelLayers(duplicated.layers, size, size);
    assert.deepEqual([...before], [...after]);
    assert.equal(single.length, 1);
  });

  it("draws a 1px outline outside opaque pixels and leaves the source alone", () => {
    const width = 5;
    const height = 5;
    const source = createPixels(width, height);
    writePixel(source, { width, height }, 2, 2, { r: 9, g: 8, b: 7, a: 200 });
    writePixel(source, { width, height }, 3, 2, { r: 1, g: 2, b: 3, a: 255 });
    source[0] = 4;
    source[1] = 5;
    source[2] = 6;
    source[3] = 0;
    const before = new Uint8ClampedArray(source);
    const ink = { r: 11, g: 22, b: 33 };
    const four = pixelOutline(source, width, height, ink, 4);
    assert.deepEqual([...source], [...before]);
    assert.notEqual(four, source);
    assert.equal(readPixel(four, { width, height }, 2, 2).a, 0);
    assert.equal(readPixel(four, { width, height }, 3, 2).a, 0);
    for (const [x, y] of [
      [2, 1],
      [2, 3],
      [1, 2],
      [3, 1],
      [3, 3],
      [4, 2],
    ] as const) {
      assert.deepEqual(readPixel(four, { width, height }, x, y), { r: 11, g: 22, b: 33, a: 255 });
    }
    assert.equal(readPixel(four, { width, height }, 1, 1).a, 0);
    assert.equal(readPixel(four, { width, height }, 4, 1).a, 0);
    assert.equal(readPixel(four, { width, height }, 2, 0).a, 0);
    assert.equal(readPixel(four, { width, height }, 0, 0).a, 0);
    const eight = pixelOutline(source, width, height, ink, 8);
    assert.deepEqual([...source], [...before]);
    assert.deepEqual(readPixel(eight, { width, height }, 1, 1), { r: 11, g: 22, b: 33, a: 255 });
    assert.deepEqual(readPixel(eight, { width, height }, 4, 1), { r: 11, g: 22, b: 33, a: 255 });
    assert.equal(readPixel(eight, { width, height }, 0, 0).a, 0);
    assert.equal(readPixel(eight, { width, height }, 2, 2).a, 0);
    assert.deepEqual([...pixelOutline(source, width, height, ink, 4)], [...four]);
    const hole = createPixels(3);
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        if (x === 1 && y === 1) continue;
        writePixel(hole, 3, x, y, { r: 9, g: 0, b: 0, a: 255 });
      }
    }
    const ring = pixelOutline(hole, 3, 3, { r: 0, g: 0, b: 0 }, 4);
    assert.deepEqual(readPixel(ring, 3, 1, 1), { r: 0, g: 0, b: 0, a: 255 });
    assert.equal(readPixel(hole, 3, 1, 1).a, 0);
    assert.equal(readPixel(hole, 3, 0, 0).r, 9);
    const edge = createPixels(2, 2);
    writePixel(edge, { width: 2, height: 2 }, 0, 0, { r: 255, g: 0, b: 0, a: 1 });
    const edged = pixelOutline(edge, 2, 2, { r: 0, g: 0, b: 0 }, 8);
    assert.equal(readPixel(edge, { width: 2, height: 2 }, 0, 0).a, 1);
    assert.equal(readPixel(edged, { width: 2, height: 2 }, 0, 0).a, 0);
    assert.equal(readPixel(edged, { width: 2, height: 2 }, 1, 0).a, 255);
    assert.equal(readPixel(edged, { width: 2, height: 2 }, 0, 1).a, 255);
    assert.equal(readPixel(edged, { width: 2, height: 2 }, 1, 1).a, 255);
    const cross = pixelOutline(edge, 2, 2, { r: 0, g: 0, b: 0 }, 4);
    assert.equal(readPixel(cross, { width: 2, height: 2 }, 1, 0).a, 255);
    assert.equal(readPixel(cross, { width: 2, height: 2 }, 0, 1).a, 255);
    assert.equal(readPixel(cross, { width: 2, height: 2 }, 1, 1).a, 0);
    assert.equal(readPixel(edge, { width: 2, height: 2 }, 0, 0).a, 1);
    const full = createPixels(1);
    writePixel(full, 1, 0, 0, { r: 1, g: 1, b: 1, a: 255 });
    const none = pixelOutline(full, 1, 1, { r: 0, g: 0, b: 0 }, 8);
    assert.equal(none[3], 0);
    assert.equal(full[3], 255);
    assert.equal(pixelOutline(createPixels(2), 0, 2, { r: 0, g: 0, b: 0 }, 4).length, 0);
    assert.equal(nextOutlineLayerName([]), "アウトライン");
    assert.equal(nextOutlineLayerName(["髪"]), "アウトライン");
    assert.equal(nextOutlineLayerName(["アウトライン"]), "アウトライン（1）");
    assert.equal(nextOutlineLayerName(["アウトライン", "アウトライン（1）"]), "アウトライン（2）");
    assert.equal(nextOutlineLayerName(["  アウトライン  "]), "アウトライン（1）");
  });

  it("selects only drawn cells on one buffer, including partial alpha", () => {
    const width = 4;
    const height = 3;
    const layer = createPixels(width, height);
    const other = createPixels(width, height);
    writePixel(layer, { width, height }, 0, 0, { r: 9, g: 1, b: 2, a: 255 });
    writePixel(layer, { width, height }, 0, 1, { r: 3, g: 4, b: 5, a: 1 });
    writePixel(layer, { width, height }, 1, 1, { r: 8, g: 8, b: 8, a: 128 });
    layer[8] = 40;
    layer[9] = 41;
    layer[10] = 42;
    layer[11] = 0;
    writePixel(other, { width, height }, 3, 2, { r: 255, g: 0, b: 0, a: 255 });
    const before = new Uint8ClampedArray(layer);
    const picked = selectDrawnPixels(layer, { width, height });
    assert.ok(picked);
    assert.equal(picked.kind, "lasso");
    assert.deepEqual([...layer], [...before]);
    assert.equal(selectionHas(picked, 0, 0, { width, height }), true);
    assert.equal(selectionHas(picked, 0, 1, { width, height }), true);
    assert.equal(selectionHas(picked, 1, 1, { width, height }), true);
    assert.equal(selectionHas(picked, 1, 0, { width, height }), false);
    assert.equal(selectionHas(picked, 2, 0, { width, height }), false);
    assert.equal(selectionHas(picked, 3, 2, { width, height }), false);
    const block = createPixels(width, height);
    writePixel(block, { width, height }, 1, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(block, { width, height }, 2, 0, { r: 0, g: 1, b: 0, a: 255 });
    writePixel(block, { width, height }, 1, 1, { r: 0, g: 0, b: 1, a: 255 });
    writePixel(block, { width, height }, 2, 1, { r: 1, g: 1, b: 1, a: 10 });
    const solid = selectDrawnPixels(block, { width, height });
    assert.deepEqual(solid, { kind: "rect", rect: { x: 1, y: 0, w: 2, h: 2 } });
    assert.equal(selectDrawnPixels(createPixels(width, height), { width, height }), null);
    assert.equal(selectDrawnPixels(layer, { width: 0, height }), null);
    const plane = projectImagePlane({ x: 2, y: 1, width: 1, height: 1, pixels: Uint8ClampedArray.of(7, 8, 9, 200) }, width, height);
    const fromPlane = selectDrawnPixels(plane, { width, height });
    assert.deepEqual(fromPlane, { kind: "rect", rect: { x: 2, y: 1, w: 1, h: 1 } });
    assert.equal(selectionHas(fromPlane!, 0, 0, { width, height }), false);
    const alphaPick = selectDrawnPixels(layer, { width, height }, "alpha");
    assert.ok(alphaPick);
    assert.equal(selectionHas(alphaPick, 0, 0, { width, height }), false);
    assert.equal(selectionHas(alphaPick, 0, 1, { width, height }), true);
    assert.equal(selectionHas(alphaPick, 1, 1, { width, height }), true);
    assert.equal(selectionHas(alphaPick, 2, 0, { width, height }), false);
    assert.deepEqual([...layer], [...before]);
    const opaque = createPixels(width, height);
    writePixel(opaque, { width, height }, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(opaque, { width, height }, 1, 0, { r: 0, g: 0, b: 255, a: 128 });
    opaque[11] = 0;
    assert.equal(selectDrawnPixels(opaque, { width, height }, "alpha") && selectionHas(selectDrawnPixels(opaque, { width, height }, "alpha")!, 0, 0, { width, height }), false);
    const partialOnly = selectDrawnPixels(opaque, { width, height }, "alpha");
    assert.deepEqual(partialOnly, { kind: "rect", rect: { x: 1, y: 0, w: 1, h: 1 } });
    assert.equal(selectDrawnPixels(createPixels(width, height), { width, height }, "alpha"), null);
    const painted = createPixels(2);
    writePixel(painted, 2, 0, 0, { r: 4, g: 5, b: 6, a: 255 });
    writePixel(painted, 2, 1, 0, { r: 4, g: 5, b: 6, a: 255 });
    assert.equal(writeAlpha(painted, 2, 1, 0, 50), true);
    const edited = selectDrawnPixels(painted, 2, "alpha");
    assert.deepEqual(edited, { kind: "rect", rect: { x: 1, y: 0, w: 1, h: 1 } });
    assert.equal(readPixel(painted, 2, 0, 0).a, 255);
    assert.equal(readPixel(painted, 2, 1, 0).a, 50);
    assert.equal(selectionHas(selectDrawnPixels(painted, 2)!, 0, 0, 2), true);
  });

  it("reduces the normal palette without duplicates and leaves empty slots", () => {
    const colors = [
      { r: 255, g: 0, b: 0 },
      { r: 0, g: 255, b: 0 },
      { r: 0, g: 0, b: 255 },
      { r: 255, g: 0, b: 0 },
    ];
    const palette = buildReducedPalette(colors, 8);
    assert.equal(palette.count, 8);
    assert.equal(palette.slots.length, 8);
    assert.deepEqual(palette.slots.slice(0, 3), [
      { r: 255, g: 0, b: 0 },
      { r: 0, g: 255, b: 0 },
      { r: 0, g: 0, b: 255 },
    ]);
    assert.equal(palette.slots.slice(3).every((slot) => slot == null), true);
    assert.equal(reducedCustomized(palette), false);
    assert.deepEqual(buildReducedPalette(colors.slice().reverse(), 8).slots, palette.slots);
    const wide = buildReducedPalette(PIXEL_PALETTE, 16);
    const filled = wide.slots.filter((slot): slot is { r: number; g: number; b: number } => slot != null);
    assert.equal(filled.length, 16);
    assert.equal(new Set(filled.map((color) => color.r * 65536 + color.g * 256 + color.b)).size, 16);
    assert.deepEqual(buildReducedPalette(PIXEL_PALETTE, 16).slots, wide.slots);
    assert.equal(normalPaletteColors(false, [{ r: 1, g: 2, b: 3, a: 255 }]).length, 512);
    const used = normalPaletteColors(true, [
      { r: 9, g: 0, b: 0, a: 255 },
      { r: 9, g: 0, b: 0, a: 128 },
      { r: 0, g: 8, b: 0, a: 255 },
    ]);
    assert.deepEqual(used, [
      { r: 9, g: 0, b: 0 },
      { r: 0, g: 8, b: 0 },
    ]);
    const edited = buildReducedPalette(colors, 8);
    edited.slots[0] = { r: 1, g: 2, b: 3 };
    edited.slots[0] = { r: 1, g: 2, b: 3 };
    assert.equal(reducedCustomized(edited), true);
    assert.equal(parseReducedPalette({ count: 3, slots: [] }), null);
    assert.deepEqual(parseReducedPalette(palette), palette);
    assert.deepEqual(nearestReducedRgb({ r: 250, g: 4, b: 4 }, palette.slots), { r: 255, g: 0, b: 0 });
    assert.equal(nearestReducedRgb({ r: 1, g: 1, b: 1 }, [null, null]), null);
  });

  it("rewrites only the exact RGB and keeps alpha", () => {
    const data = createPixels(3, 1);
    writePixel(data, { width: 3, height: 1 }, 0, 0, { r: 200, g: 0, b: 0, a: 255 });
    writePixel(data, { width: 3, height: 1 }, 1, 0, { r: 200, g: 0, b: 0, a: 80 });
    data[8] = 200;
    data[9] = 0;
    data[10] = 0;
    data[11] = 0;
    const other = createPixels(1, 1);
    writePixel(other, 1, 0, 0, { r: 200, g: 0, b: 0, a: 255 });
    assert.equal(replaceExactRgb(data, { r: 200, g: 0, b: 0 }, { r: 0, g: 0, b: 40 }), 2);
    assert.deepEqual(readPixel(data, { width: 3, height: 1 }, 0, 0), { r: 0, g: 0, b: 40, a: 255 });
    assert.deepEqual(readPixel(data, { width: 3, height: 1 }, 1, 0), { r: 0, g: 0, b: 40, a: 80 });
    assert.deepEqual([data[8], data[9], data[10], data[11]], [200, 0, 0, 0]);
    assert.equal(readPixel(other, 1, 0, 0).r, 200);
    const before = new Uint8ClampedArray(data);
    writePixel(data, { width: 3, height: 1 }, 0, 0, { r: 9, g: 9, b: 9, a: 255 });
    assert.equal(snapChangedRgb(data, before, [{ r: 0, g: 0, b: 40 }, null]), true);
    assert.deepEqual(readPixel(data, { width: 3, height: 1 }, 0, 0), { r: 0, g: 0, b: 40, a: 255 });
    assert.deepEqual(readPixel(data, { width: 3, height: 1 }, 1, 0), { r: 0, g: 0, b: 40, a: 80 });
  });

  it("remaps from the snapshot so a second preview does not stack", () => {
    const source = createPixels(3, 1);
    writePixel(source, { width: 3, height: 1 }, 0, 0, { r: 200, g: 0, b: 0, a: 128 });
    writePixel(source, { width: 3, height: 1 }, 1, 0, { r: 0, g: 0, b: 200, a: 255 });
    source[8] = 0;
    source[9] = 255;
    source[10] = 0;
    source[11] = 0;
    const data = createPixels(3, 1);
    const swaps = new Map([[rgbKey(200, 0, 0), { r: 1, g: 2, b: 3 }]]);
    assert.equal(restoreRemappedRgb(data, source, swaps), 1);
    assert.deepEqual(readPixel(data, { width: 3, height: 1 }, 0, 0), { r: 1, g: 2, b: 3, a: 128 });
    assert.deepEqual(readPixel(data, { width: 3, height: 1 }, 1, 0), { r: 0, g: 0, b: 200, a: 255 });
    assert.deepEqual([data[8], data[9], data[10], data[11]], [0, 255, 0, 0]);
    const again = new Map([[rgbKey(200, 0, 0), { r: 9, g: 9, b: 9 }]]);
    restoreRemappedRgb(data, source, again);
    assert.deepEqual(readPixel(data, { width: 3, height: 1 }, 0, 0), { r: 9, g: 9, b: 9, a: 128 });
    restoreRemappedRgb(data, source, new Map());
    assert.deepEqual(readPixel(data, { width: 3, height: 1 }, 0, 0), { r: 200, g: 0, b: 0, a: 128 });
  });

  it("reduces the dot image to the shared palette and keeps alpha", () => {
    const width = 2;
    const height = 1;
    const front = createPixels(width, height);
    const back = createPixels(width, height);
    writePixel(front, { width, height }, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(front, { width, height }, 1, 0, { r: 0, g: 255, b: 0, a: 80 });
    writePixel(back, { width, height }, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    back[4] = 9;
    back[5] = 9;
    back[6] = 9;
    back[7] = 0;
    const keptFront = new Uint8ClampedArray(front);
    const keptBack = new Uint8ClampedArray(back);
    const under = planReducedImage([front, back], 8);
    assert.equal(under.slots.filter((slot) => slot != null).length, 3);
    assert.equal(under.slots.slice(3).every((slot) => slot == null), true);
    assert.equal(opaqueFitsSlots([front, back], under.slots), true);
    assert.equal(applyReducedImage([front, back], under), false);
    assert.deepEqual([...front], [...keptFront]);
    assert.deepEqual([...back], [...keptBack]);
    const crowded = createPixels(7, 1);
    writePixel(crowded, { width: 7, height: 1 }, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(crowded, { width: 7, height: 1 }, 1, 0, { r: 0, g: 255, b: 0, a: 40 });
    writePixel(crowded, { width: 7, height: 1 }, 2, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(crowded, { width: 7, height: 1 }, 3, 0, { r: 255, g: 255, b: 0, a: 255 });
    writePixel(crowded, { width: 7, height: 1 }, 4, 0, { r: 255, g: 0, b: 255, a: 255 });
    writePixel(crowded, { width: 7, height: 1 }, 5, 0, { r: 0, g: 255, b: 255, a: 255 });
    crowded[24] = 1;
    crowded[25] = 2;
    crowded[26] = 3;
    crowded[27] = 0;
    const alphaBefore = crowded[7];
    const clearBefore = [crowded[24], crowded[25], crowded[26], crowded[27]];
    const other = createPixels(1, 1);
    writePixel(other, 1, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    const otherBefore = new Uint8ClampedArray(other);
    const planned = planReducedImage([crowded], 4);
    const again = planReducedImage([new Uint8ClampedArray(crowded)], 4);
    assert.deepEqual(again.slots, planned.slots);
    assert.equal(applyReducedImage([crowded], planned), true);
    assert.equal(crowded[7], alphaBefore);
    assert.deepEqual([crowded[24], crowded[25], crowded[26], crowded[27]], clearBefore);
    assert.deepEqual([...other], [...otherBefore]);
    const used = new Set<string>();
    for (let index = 0; index < 7; index += 1) {
      if ((crowded[index * 4 + 3] ?? 0) <= 0) continue;
      used.add(`${crowded[index * 4]}-${crowded[index * 4 + 1]}-${crowded[index * 4 + 2]}`);
    }
    const registered = planned.slots.filter((slot): slot is { r: number; g: number; b: number } => slot != null);
    assert.equal(used.size <= 4, true);
    assert.equal(registered.length, used.size);
    for (const color of used) {
      const [r, g, b] = color.split("-").map(Number);
      assert.equal(registered.some((slot) => slot.r === r && slot.g === g && slot.b === b), true);
    }
    const heavy = createPixels(104, 1);
    for (let x = 0; x < 100; x += 1) writePixel(heavy, { width: 104, height: 1 }, x, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(heavy, { width: 104, height: 1 }, 100, 0, { r: 0, g: 255, b: 0, a: 255 });
    writePixel(heavy, { width: 104, height: 1 }, 101, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(heavy, { width: 104, height: 1 }, 102, 0, { r: 255, g: 255, b: 0, a: 255 });
    writePixel(heavy, { width: 104, height: 1 }, 103, 0, { r: 255, g: 255, b: 255, a: 255 });
    const weighted = planReducedImage([heavy], 4);
    assert.equal(weighted.slots.some((slot) => slot != null && slot.r > 200 && slot.g < 40 && slot.b < 40), true);
    const sharedA = createPixels(3, 1);
    const sharedB = createPixels(3, 1);
    writePixel(sharedA, { width: 3, height: 1 }, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(sharedA, { width: 3, height: 1 }, 1, 0, { r: 0, g: 255, b: 0, a: 255 });
    writePixel(sharedA, { width: 3, height: 1 }, 2, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(sharedB, { width: 3, height: 1 }, 0, 0, { r: 255, g: 255, b: 0, a: 128 });
    writePixel(sharedB, { width: 3, height: 1 }, 1, 0, { r: 255, g: 0, b: 255, a: 255 });
    writePixel(sharedB, { width: 3, height: 1 }, 2, 0, { r: 0, g: 255, b: 255, a: 255 });
    const guide = createPixels(1, 1);
    writePixel(guide, 1, 0, 0, { r: 0, g: 255, b: 0, a: 255 });
    const shared = planReducedImage([sharedA, sharedB], 4);
    applyReducedImage([sharedA, sharedB], shared);
    assert.equal(opaqueFitsSlots([sharedA, sharedB], shared.slots), true);
    assert.equal(shared.slots.filter((slot) => slot != null).length <= 4, true);
    assert.equal(readPixel(guide, 1, 0, 0).g, 255);
    assert.equal(readPixel(sharedB, { width: 3, height: 1 }, 0, 0).a, 128);
  });

  it("plans the next color count from the original buffer, not the previous preview", () => {
    const original = createPixels(6, 1);
    const colors = [
      { r: 255, g: 0, b: 0, a: 255 },
      { r: 0, g: 255, b: 0, a: 255 },
      { r: 0, g: 0, b: 255, a: 255 },
      { r: 255, g: 255, b: 0, a: 255 },
      { r: 255, g: 0, b: 255, a: 255 },
      { r: 0, g: 255, b: 255, a: 200 },
    ];
    colors.forEach((color, x) => writePixel(original, { width: 6, height: 1 }, x, 0, color));
    const snapshot = new Uint8ClampedArray(original);
    const firstView = new Uint8ClampedArray(snapshot);
    applyReducedImage([firstView], planReducedImage([firstView], 4));
    assert.deepEqual([...original], [...snapshot]);
    const fromOriginal = planReducedImage([new Uint8ClampedArray(snapshot)], 16);
    const fromPreview = planReducedImage([firstView], 16);
    const used = (palette: { slots: ({ r: number } | null)[] }) => palette.slots.filter((slot) => slot != null).length;
    assert.equal(used(fromOriginal), 6);
    assert.equal(used(fromPreview) <= 4, true);
    assert.equal(used(fromOriginal) > used(fromPreview), true);
    assert.equal(original[23], 200);
  });

  it("splits colors near the chosen hue without changing the plain cut", () => {
    const width = 12;
    const height = 1;
    const data = createPixels(width, height);
    const colors = [
      { r: 255, g: 0, b: 0, a: 255 },
      { r: 210, g: 0, b: 0, a: 255 },
      { r: 160, g: 0, b: 0, a: 255 },
      { r: 110, g: 0, b: 0, a: 255 },
      { r: 60, g: 0, b: 0, a: 255 },
      { r: 230, g: 210, b: 70, a: 255 },
      { r: 210, g: 180, b: 40, a: 255 },
      { r: 250, g: 220, b: 100, a: 255 },
      { r: 190, g: 160, b: 50, a: 255 },
      { r: 0, g: 80, b: 220, a: 255 },
      { r: 0, g: 160, b: 40, a: 255 },
      { r: 20, g: 20, b: 20, a: 255 },
    ];
    colors.forEach((color, x) => writePixel(data, { width, height }, x, 0, color));
    const plain = planReducedImage([data], 4);
    const same = planReducedImage([new Uint8ClampedArray(data)], 4, { hue: null });
    assert.deepEqual(same.slots, plain.slots);
    const untouched = planReducedImage([new Uint8ClampedArray(data)], 16, { hue: { r: 218, g: 212, b: 94 } });
    assert.deepEqual(untouched.slots, planReducedImage([new Uint8ClampedArray(data)], 16).slots);
    const yellow = { r: 218, g: 212, b: 94 };
    const biased = planReducedImage([new Uint8ClampedArray(data)], 4, { hue: yellow });
    const near = (slots: typeof plain.slots) => slots.filter((slot) => slot != null && (slot.r - yellow.r) ** 2 + (slot.g - yellow.g) ** 2 + (slot.b - yellow.b) ** 2 < 90 ** 2).length;
    assert.equal(biased.slots.filter((slot) => slot != null).length <= 4, true);
    assert.equal(near(biased.slots) > near(plain.slots), true);
    const red = { r: 208, g: 70, b: 72 };
    const redBiased = planReducedImage([new Uint8ClampedArray(data)], 4, { hue: red });
    assert.notDeepEqual(redBiased.slots, biased.slots);
    assert.equal(redBiased.slots.filter((slot) => slot != null).length <= 4, true);
    assert.equal(near(biased.slots) > near(redBiased.slots), true);
    const view = new Uint8ClampedArray(data);
    const alpha = view[3];
    applyReducedImage([view], biased);
    assert.equal(opaqueFitsSlots([view], biased.slots), true);
    assert.equal(view[3], alpha);
  });

  it("changes the 16-color cut when the priority hue changes", () => {
    const colors = PALETTE_PRESETS[16].colors;
    const data = createPixels(colors.length, 1);
    colors.forEach((color, x) => writePixel(data, { width: colors.length, height: 1 }, x, 0, color));
    const yellow = { r: 0xda, g: 0xd4, b: 0x5e };
    const red = { r: 0xd0, g: 0x46, b: 0x48 };
    const plain = planReducedImage([data], 4);
    assert.deepEqual(planReducedImage([new Uint8ClampedArray(data)], 4, { hue: null }).slots, plain.slots);
    const biasedYellow = planReducedImage([new Uint8ClampedArray(data)], 4, { hue: yellow });
    const biasedRed = planReducedImage([new Uint8ClampedArray(data)], 4, { hue: red });
    const again = planReducedImage([new Uint8ClampedArray(data)], 4, { hue: yellow });
    assert.deepEqual(again.slots, biasedYellow.slots);
    assert.notDeepEqual(biasedYellow.slots, plain.slots);
    assert.notDeepEqual(biasedRed.slots, biasedYellow.slots);
    assert.notDeepEqual(biasedRed.slots, plain.slots);
    const used = (palette: { slots: ({ r: number } | null)[] }) => palette.slots.filter((slot) => slot != null).length;
    assert.equal(used(biasedYellow) <= 4, true);
    assert.equal(used(biasedRed) <= 4, true);
    const dist = (slot: { r: number; g: number; b: number }, hue: { r: number; g: number; b: number }) => (slot.r - hue.r) ** 2 + (slot.g - hue.g) ** 2 + (slot.b - hue.b) ** 2;
    const nearest = (palette: typeof biasedYellow, hue: { r: number; g: number; b: number }) => Math.min(...palette.slots.filter((slot) => slot != null).map((slot) => dist(slot, hue)));
    assert.equal(nearest(biasedYellow, yellow) < nearest(plain, yellow), true);
    assert.equal(nearest(biasedRed, red) < nearest(plain, red), true);
  });

  it("drops lookalike hue colors and fills the spare slots from the plain cut", () => {
    const colors = [
      [255, 255, 255],
      [252, 252, 252],
      [248, 248, 246],
      [244, 244, 242],
      [0, 0, 0],
      [4, 4, 4],
      [10, 10, 10],
      [14, 14, 14],
      [220, 30, 30],
      [30, 160, 40],
      [30, 50, 210],
      [230, 190, 40],
      [200, 40, 180],
      [40, 180, 180],
      [255, 120, 30],
      [120, 40, 20],
    ];
    const data = createPixels(colors.length, 1);
    colors.forEach((color, x) => writePixel(data, { width: colors.length, height: 1 }, x, 0, { r: color[0]!, g: color[1]!, b: color[2]!, a: x === 4 ? 180 : 255 }));
    const hue = { r: 230, g: 190, b: 40 };
    const keptHue = [
      [220, 30, 30],
      [30, 160, 40],
      [30, 50, 210],
      [230, 190, 40],
      [200, 40, 180],
      [40, 180, 180],
      [255, 120, 30],
      [120, 40, 20],
    ];
    const delta = (left: { r: number; g: number; b: number }, right: { r: number; g: number; b: number }) => {
      const linear = (channel: number) => {
        const coded = channel / 255;
        return coded <= 0.04045 ? coded / 12.92 : ((coded + 0.055) / 1.055) ** 2.4;
      };
      const lab = (color: { r: number; g: number; b: number }) => {
        const r = linear(color.r);
        const g = linear(color.g);
        const b = linear(color.b);
        let x = r * 0.4124564 + g * 0.3575761 + b * 0.1804375;
        let y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
        let z = r * 0.0193339 + g * 0.119192 + b * 0.9503041;
        x /= 0.95047;
        z /= 1.08883;
        const cube = (6 / 29) ** 3;
        const f = (t: number) => (t > cube ? Math.cbrt(t) : (t * (24389 / 27) + 16) / 116);
        return { l: 116 * f(y) - 16, a: 500 * (f(x) - f(y)), b: 200 * (f(y) - f(z)) };
      };
      const a = lab(left);
      const b = lab(right);
      return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b);
    };
    const filled = (palette: { slots: ({ r: number; g: number; b: number } | null)[] }) =>
      palette.slots.filter((slot): slot is { r: number; g: number; b: number } => slot != null);
    const has = (palette: { slots: ({ r: number; g: number; b: number } | null)[] }, color: readonly number[]) =>
      filled(palette).some((slot) => slot.r === color[0] && slot.g === color[1] && slot.b === color[2]);
    for (const count of [4, 8, 16, 32] as const) {
      const plain = planReducedImage([data], count);
      const off = planReducedImage([new Uint8ClampedArray(data)], count, { hue: null, value: false });
      const valued = planReducedImage([new Uint8ClampedArray(data)], count, { value: true });
      assert.deepEqual(off.slots, plain.slots);
      assert.deepEqual(planReducedImage([new Uint8ClampedArray(data)], count, { hue: null, value: true }).slots, valued.slots);
      const biased = planReducedImage([new Uint8ClampedArray(data)], count, { hue });
      const again = planReducedImage([new Uint8ClampedArray(data)], count, { value: false, hue });
      assert.deepEqual(again.slots, biased.slots);
      const slots = filled(biased);
      assert.equal(slots.length <= count, true);
      assert.equal(biased.slots.length, count);
      for (let i = 0; i < slots.length; i += 1) {
        for (let j = i + 1; j < slots.length; j += 1) assert.equal(delta(slots[i]!, slots[j]!) >= 8, true);
      }
      const view = new Uint8ClampedArray(data);
      applyReducedImage([view], biased);
      assert.equal(opaqueFitsSlots([view], biased.slots), true);
      assert.equal(view[4 * 4 + 3], 180);
      if (count === 4 || count === 8) assert.equal(slots.length, count);
      if (count === 8) assert.equal(has(biased, [230, 190, 40]), true);
      if (count === 16 || count === 32) {
        assert.equal(slots.length, 10);
        for (const color of keptHue) assert.equal(has(biased, color), true);
        assert.equal(has(biased, [255, 255, 255]), true);
        assert.equal(has(biased, [0, 0, 0]), true);
        assert.equal(has(biased, [252, 252, 252]), false);
        assert.equal(has(biased, [4, 4, 4]), false);
      }
    }
  });

  it("keeps highlight and shadow when lightness preservation is on", () => {
    const width = 16;
    const height = 1;
    const colors = [
      { r: 255, g: 236, b: 214, a: 255 },
      { r: 244, g: 196, b: 160, a: 255 },
      { r: 214, g: 150, b: 112, a: 255 },
      { r: 168, g: 96, b: 64, a: 255 },
      { r: 112, g: 56, b: 36, a: 255 },
      { r: 64, g: 28, b: 18, a: 200 },
      { r: 255, g: 0, b: 0, a: 255 },
      { r: 0, g: 200, b: 40, a: 255 },
      { r: 0, g: 80, b: 255, a: 255 },
      { r: 255, g: 220, b: 0, a: 255 },
      { r: 180, g: 0, b: 255, a: 255 },
      { r: 0, g: 220, b: 220, a: 255 },
      { r: 255, g: 80, b: 0, a: 255 },
      { r: 80, g: 255, b: 0, a: 255 },
      { r: 0, g: 160, b: 255, a: 255 },
      { r: 255, g: 0, b: 120, a: 255 },
    ];
    const data = createPixels(width, height);
    colors.forEach((color, x) => writePixel(data, { width, height }, x, 0, color));
    const plain = planReducedImage([data], 4);
    const off = planReducedImage([new Uint8ClampedArray(data)], 4, { value: false });
    const omitted = planReducedImage([new Uint8ClampedArray(data)], 4, {});
    assert.deepEqual(off.slots, plain.slots);
    assert.deepEqual(omitted.slots, plain.slots);
    const kept = planReducedImage([new Uint8ClampedArray(data)], 4, { value: true });
    const again = planReducedImage([new Uint8ClampedArray(data)], 4, { value: true });
    assert.deepEqual(again.slots, kept.slots);
    assert.deepEqual(kept.slots, plain.slots);
    assert.equal(kept.value, undefined);
    const eight = planReducedImage([new Uint8ClampedArray(data)], 8);
    assert.deepEqual(planReducedImage([new Uint8ClampedArray(data)], 8, { value: true }).slots, eight.slots);
    const filled = (palette: { slots: ({ r: number; g: number; b: number } | null)[] }) => palette.slots.filter((slot): slot is { r: number; g: number; b: number } => slot != null);
    assert.equal(kept.slots.length, 4);
    assert.equal(filled(kept).length <= 4, true);
    const hue = { r: 218, g: 212, b: 94 };
    const hueOnly = planReducedImage([new Uint8ClampedArray(data)], 4, { hue });
    const hueOff = planReducedImage([new Uint8ClampedArray(data)], 4, { hue, value: false });
    assert.deepEqual(hueOff.slots, hueOnly.slots);
    const both = planReducedImage([new Uint8ClampedArray(data)], 4, { hue, value: true });
    const bothFlipped = planReducedImage([new Uint8ClampedArray(data)], 4, { value: true, hue });
    assert.deepEqual(bothFlipped.slots, both.slots);
    assert.deepEqual(both.slots, hueOnly.slots);
    assert.equal(filled(both).length <= 4, true);
    const view = new Uint8ClampedArray(data);
    const alpha = view[5 * 4 + 3];
    applyReducedImage([view], kept);
    assert.equal(view[5 * 4 + 3], alpha);
    assert.equal(opaqueFitsSlots([view], kept.slots), true);
    const flat = createPixels(6, 1);
    const flatColors = [
      { r: 180, g: 60, b: 60, a: 255 },
      { r: 160, g: 70, b: 70, a: 255 },
      { r: 200, g: 50, b: 55, a: 255 },
      { r: 140, g: 80, b: 75, a: 255 },
      { r: 210, g: 45, b: 50, a: 255 },
      { r: 120, g: 90, b: 80, a: 255 },
    ];
    flatColors.forEach((color, x) => writePixel(flat, { width: 6, height: 1 }, x, 0, color));
    assert.deepEqual(planReducedImage([flat], 4, { value: true }).slots, planReducedImage([new Uint8ClampedArray(flat)], 4).slots);
  });

  it("matches dots by lightness-weighted Lab when value preservation is on", () => {
    const shade = (base: readonly [number, number, number], steps: number) =>
      Array.from({ length: steps }, (_, index) => {
        const scale = 0.25 + 0.75 * (1 - index / (steps - 1));
        return [Math.round(base[0] * scale), Math.round(base[1] * scale), Math.round(base[2] * scale)] as const;
      });
    const skin = shade([255, 214, 186], 6);
    const colors = [...skin, ...shade([230, 190, 70], 6), ...shade([180, 40, 50], 6), ...shade([40, 150, 60], 5), [255, 255, 255], [0, 0, 0], [20, 20, 24]] as const;
    const data = createPixels(colors.length, 1);
    colors.forEach((color, x) => writePixel(data, { width: colors.length, height: 1 }, x, 0, { r: color[0], g: color[1], b: color[2], a: x === 5 ? 180 : 255 }));
    const light = (color: { r: number; g: number; b: number }) => {
      const linear = (channel: number) => {
        const coded = channel / 255;
        return coded <= 0.04045 ? coded / 12.92 : ((coded + 0.055) / 1.055) ** 2.4;
      };
      const y = 0.2126729 * linear(color.r) + 0.7151522 * linear(color.g) + 0.072175 * linear(color.b);
      return y <= (6 / 29) ** 3 ? y * (24389 / 27) : 116 * Math.cbrt(y) - 16;
    };
    const hue = { r: 230, g: 190, b: 70 };
    for (const count of [4, 8, 16, 32] as const) {
      const plain = planReducedImage([data], count);
      assert.deepEqual(planReducedImage([new Uint8ClampedArray(data)], count, { value: false }).slots, plain.slots);
      assert.deepEqual(planReducedImage([new Uint8ClampedArray(data)], count, { hue, value: false }).slots, planReducedImage([new Uint8ClampedArray(data)], count, { hue }).slots);
      const kept = planReducedImage([new Uint8ClampedArray(data)], count, { value: true });
      assert.deepEqual(planReducedImage([new Uint8ClampedArray(data)], count, { value: true }).slots, kept.slots);
      assert.equal(kept.slots.filter((slot) => slot != null).length <= count, true);
      const view = new Uint8ClampedArray(data);
      applyReducedImage([view], kept);
      assert.equal(view[5 * 4 + 3], 180);
      assert.equal(opaqueFitsSlots([view], kept.slots), true);
      const highlight = light({ r: view[0] ?? 0, g: view[1] ?? 0, b: view[2] ?? 0 });
      const shadow = light({ r: view[5 * 4] ?? 0, g: view[5 * 4 + 1] ?? 0, b: view[5 * 4 + 2] ?? 0 });
      assert.equal(highlight > shadow + 20, true);
      if (count === 4 || count === 8) {
        assert.deepEqual(kept.slots, plain.slots);
        assert.equal(kept.value, undefined);
      }
      if (count === 16) {
        assert.notDeepEqual(kept.slots, plain.slots);
        assert.equal(kept.value, true);
        assert.equal(cloneReducedPalette(kept)?.value, true);
      }
      const both = planReducedImage([new Uint8ClampedArray(data)], count, { hue, value: true });
      assert.deepEqual(planReducedImage([new Uint8ClampedArray(data)], count, { value: true, hue }).slots, both.slots);
      assert.equal(both.slots.filter((slot) => slot != null).length <= count, true);
      if (count === 4 || count === 8) assert.deepEqual(both.slots, planReducedImage([new Uint8ClampedArray(data)], count, { hue }).slots);
      if (count === 16) assert.notDeepEqual(both.slots, planReducedImage([new Uint8ClampedArray(data)], count, { hue }).slots);
    }
  });

  it("keeps a shaded skin edge without repainting the neighboring hue", () => {
    const width = 8;
    const height = 6;
    const skin = [
      [255, 228, 206],
      [244, 196, 164],
      [214, 156, 120],
      [176, 112, 80],
      [130, 72, 48],
      [80, 40, 28],
    ] as const;
    const cloth = [
      [244, 112, 104],
      [220, 72, 68],
      [184, 44, 48],
      [140, 28, 36],
      [140, 28, 36],
      [96, 18, 24],
    ] as const;
    const data = createPixels(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < 3; x += 1) writePixel(data, { width, height }, x, y, { r: skin[y]![0], g: skin[y]![1], b: skin[y]![2], a: 255 });
      for (let x = 4; x < width; x += 1) writePixel(data, { width, height }, x, y, { r: cloth[y]![0], g: cloth[y]![1], b: cloth[y]![2], a: 255 });
    }
    for (const count of [4, 8] as const) {
      const plain = planReducedImage([data], count);
      const kept = planReducedImage([new Uint8ClampedArray(data)], count, { value: true });
      assert.deepEqual(kept.slots, plain.slots);
      assert.equal(kept.value, undefined);
      const view = new Uint8ClampedArray(data);
      applyReducedImage([view], kept);
      assert.equal(opaqueFitsSlots([view], kept.slots), true);
    }
  });

  it("reserves slots for a real hue family and ignores clear backdrop RGB", () => {
    const width = 12;
    const height = 4;
    const data = createPixels(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const clear = x < 2;
        const purple = x >= 8;
        const color = clear
          ? { r: 0, g: 255, b: 0, a: 0 }
          : purple
            ? { r: 150 - (x - 8) * 20, g: 30, b: 170, a: 255 }
            : { r: 220 - x * 12, g: 70, b: 60, a: 255 };
        writePixel(data, { width, height }, x, y, color);
      }
    }
    const bare = new Uint8ClampedArray(data);
    for (let index = 0; index < bare.length; index += 4) {
      if ((bare[index + 3] ?? 0) === 0) bare[index] = bare[index + 1] = bare[index + 2] = 0;
    }
    const orange = { r: 255, g: 128, b: 0 };
    const purple = { r: 128, g: 0, b: 128 };
    assert.deepEqual(planReducedImage([data], 8, { hue: orange }).slots, planReducedImage([bare], 8, { hue: orange }).slots);
    const plain = planReducedImage([bare], 4);
    const biased = planReducedImage([new Uint8ClampedArray(bare)], 4, { hue: purple });
    assert.notDeepEqual(biased.slots, plain.slots);
    const purpleSlot = biased.slots.find((slot) => slot != null && slot.b > slot.r && slot.b > slot.g + 40);
    assert.equal(purpleSlot != null, true);
    assert.notDeepEqual(purpleSlot, { r: 128, g: 0, b: 128 });
    const speck = createPixels(80, 1);
    for (let x = 0; x < 80; x += 1) writePixel(speck, { width: 80, height: 1 }, x, 0, { r: 210 - (x % 20) * 4, g: 30 + (x % 5) * 6, b: 40, a: 255 });
    writePixel(speck, { width: 80, height: 1 }, 0, 0, { r: 128, g: 0, b: 128, a: 255 });
    assert.deepEqual(planReducedImage([speck], 4, { hue: purple }).slots, planReducedImage([speck], 4).slots);
    const view = new Uint8ClampedArray(data);
    applyReducedImage([view], biased);
    assert.equal(view[3], 0);
    assert.equal(view[1], 255);
  });

  it("dithers mid lightness as a checker without touching clear cells", () => {
    const ends = createPixels(2, 1);
    writePixel(ends, { width: 2, height: 1 }, 0, 0, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(ends, { width: 2, height: 1 }, 1, 0, { r: 255, g: 255, b: 255, a: 255 });
    const palette = planReducedImage([ends], 4);
    const width = 4;
    const height = 4;
    const mid = createPixels(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) writePixel(mid, { width, height }, x, y, { r: 128, g: 128, b: 128, a: 255 });
    }
    writePixel(mid, { width, height }, 0, 0, { r: 0, g: 255, b: 0, a: 0 });
    const once = new Uint8ClampedArray(mid);
    const twice = new Uint8ClampedArray(mid);
    applyCheckerDither(once, width, height, palette);
    applyCheckerDither(twice, width, height, palette);
    assert.deepEqual(once, twice);
    assert.equal(once[3], 0);
    assert.equal(once[1], 255);
    const allowed = new Set(palette.slots.filter((slot) => slot != null).map((slot) => `${slot.r},${slot.g},${slot.b}`));
    const seen = new Set<string>();
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (x === 0 && y === 0) continue;
        const index = (y * width + x) * 4;
        const key = `${once[index]},${once[index + 1]},${once[index + 2]}`;
        assert.equal(allowed.has(key), true);
        assert.equal(once[index + 3], 255);
        seen.add(key);
      }
    }
    assert.equal(seen.size, 2);
    const whites = (level: number) => {
      const row = createPixels(4, 1);
      for (let x = 0; x < 4; x += 1) writePixel(row, { width: 4, height: 1 }, x, 0, { r: level, g: level, b: level, a: 255 });
      applyCheckerDither(row, 4, 1, palette);
      let count = 0;
      for (let x = 0; x < 4; x += 1) if (row[x * 4] === 255) count += 1;
      return count;
    };
    assert.equal(whites(245) > whites(40), true);
    const reds = createPixels(2, 1);
    writePixel(reds, { width: 2, height: 1 }, 0, 0, { r: 120, g: 0, b: 0, a: 255 });
    writePixel(reds, { width: 2, height: 1 }, 1, 0, { r: 80, g: 80, b: 255, a: 255 });
    const redPalette = planReducedImage([reds], 4);
    const body = createPixels(4, 2);
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 4; x += 1) writePixel(body, { width: 4, height: 2 }, x, y, { r: 180, g: 20, b: 20, a: 255 });
    }
    applyCheckerDither(body, 4, 2, redPalette);
    for (let index = 0; index < body.length; index += 4) assert.equal(body[index + 2] < 40, true);
    const flat = new Uint8ClampedArray(mid);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) writePixel(flat, { width, height }, x, y, { r: 0, g: 0, b: 0, a: 255 });
    }
    applyCheckerDither(flat, width, height, palette);
    for (let index = 0; index < flat.length; index += 4) assert.equal(flat[index]! + flat[index + 1]! + flat[index + 2]!, 0);
  });

  it("weakens the checker by strength and matches the plain cut at zero", () => {
    const ends = createPixels(2, 1);
    writePixel(ends, { width: 2, height: 1 }, 0, 0, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(ends, { width: 2, height: 1 }, 1, 0, { r: 255, g: 255, b: 255, a: 255 });
    const palette = planReducedImage([ends], 4);
    const width = 4;
    const height = 4;
    const paint = (strength?: number) => {
      const data = createPixels(width, height);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) writePixel(data, { width, height }, x, y, { r: 128, g: 128, b: 128, a: 255 });
      }
      writePixel(data, { width, height }, 0, 0, { r: 0, g: 255, b: 0, a: 0 });
      if (strength == null) applyCheckerDither(data, width, height, palette);
      else applyCheckerDither(data, width, height, palette, 0, 0, strength);
      return data;
    };
    const plain = createPixels(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) writePixel(plain, { width, height }, x, y, { r: 128, g: 128, b: 128, a: 255 });
    }
    writePixel(plain, { width, height }, 0, 0, { r: 0, g: 255, b: 0, a: 0 });
    applyReducedImage([plain], palette);
    const zero = paint(0);
    const full = paint(100);
    assert.deepEqual(zero, plain);
    assert.deepEqual(full, paint());
    assert.equal(zero[3], 0);
    assert.equal(zero[1], 255);
    const partners = (data: Uint8ClampedArray) => {
      let count = 0;
      for (let index = 4; index < data.length; index += 4) if (data[index] !== plain[index]) count += 1;
      return count;
    };
    const steps = [0, 25, 50, 75, 100].map((strength) => partners(paint(strength)));
    assert.deepEqual(steps, [...steps].sort((left, right) => left - right));
    assert.equal(steps[0], 0);
    assert.equal(steps[4]! > steps[0]!, true);
    assert.equal(steps[2]! < steps[4]!, true);
    for (let index = 4; index < full.length; index += 4) {
      if (paint(50)[index] !== plain[index]) assert.equal(full[index], paint(50)[index]);
    }
  });

  it("grades brightness and contrast from the original and leaves clear cells", () => {
    const width = 2;
    const height = 2;
    const data = createPixels(width, height);
    writePixel(data, { width, height }, 0, 0, { r: 40, g: 40, b: 40, a: 255 });
    writePixel(data, { width, height }, 1, 0, { r: 200, g: 200, b: 200, a: 255 });
    writePixel(data, { width, height }, 0, 1, { r: 0, g: 255, b: 0, a: 0 });
    writePixel(data, { width, height }, 1, 1, { r: 10, g: 20, b: 30, a: 128 });
    const zero = new Uint8ClampedArray(data);
    assert.equal(gradeReducePixels(zero, 0, 0), false);
    assert.deepEqual(zero, data);
    const bright = new Uint8ClampedArray(data);
    gradeReducePixels(bright, 40, 0);
    assert.equal(bright[0]! > data[0]!, true);
    assert.equal(bright[4]! > data[4]!, true);
    assert.equal(bright[8], 0);
    assert.equal(bright[9], 255);
    assert.equal(bright[11], 0);
    assert.equal(bright[15], 128);
    assert.equal(bright[12]! > data[12]!, true);
    const dark = new Uint8ClampedArray(data);
    gradeReducePixels(dark, -40, 0);
    assert.equal(dark[0]! < data[0]!, true);
    assert.equal(dark[4]! < data[4]!, true);
    const high = new Uint8ClampedArray(data);
    gradeReducePixels(high, 0, 80);
    const low = new Uint8ClampedArray(data);
    gradeReducePixels(low, 0, -80);
    const spread = (buf: Uint8ClampedArray) => (buf[4] ?? 0) - (buf[0] ?? 0);
    assert.equal(spread(high) > spread(data), true);
    assert.equal(spread(low) < spread(data), true);
    const both = new Uint8ClampedArray(data);
    gradeReducePixels(both, 20, 40);
    const again = new Uint8ClampedArray(data);
    gradeReducePixels(again, 20, 40);
    assert.deepEqual(both, again);
    assert.equal(both[11], 0);
    assert.equal(both[15], 128);
    const plain = planReducedImage([new Uint8ClampedArray(data)], 4);
    assert.deepEqual(planReducedImage([new Uint8ClampedArray(data)], 4).slots, plain.slots);
  });

  it("splits a collapsed color boundary without touching a soft step or clear cells", () => {
    const width = 2;
    const height = 2;
    const source = createPixels(width, height);
    writePixel(source, { width, height }, 0, 0, { r: 200, g: 30, b: 30, a: 255 });
    writePixel(source, { width, height }, 1, 0, { r: 30, g: 30, b: 200, a: 255 });
    writePixel(source, { width, height }, 0, 1, { r: 200, g: 30, b: 30, a: 255 });
    writePixel(source, { width, height }, 1, 1, { r: 132, g: 132, b: 132, a: 0 });
    const palette = {
      count: 4 as const,
      slots: [
        { r: 128, g: 30, b: 128 },
        { r: 200, g: 40, b: 40 },
        { r: 40, g: 40, b: 200 },
        null,
      ],
      generated: [
        { r: 128, g: 30, b: 128 },
        { r: 200, g: 40, b: 40 },
        { r: 40, g: 40, b: 200 },
        null,
      ],
    };
    const painted = createPixels(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) writePixel(painted, { width, height }, x, y, { r: 128, g: 30, b: 128, a: source[(y * width + x) * 4 + 3] ?? 0 });
    }
    writePixel(painted, { width, height }, 1, 1, { r: 0, g: 255, b: 0, a: 0 });
    const held = new Uint8ClampedArray(painted);
    assert.equal(applyEdgePreserve(held, source, width, height, palette, 0), false);
    assert.deepEqual(held, painted);
    const full = new Uint8ClampedArray(painted);
    applyEdgePreserve(full, source, width, height, palette, 100);
    assert.notEqual(`${full[0]},${full[1]},${full[2]}`, `${full[4]},${full[5]},${full[6]}`);
    const allowed = new Set(["128,30,128", "200,40,40", "40,40,200"]);
    assert.equal(allowed.has(`${full[0]},${full[1]},${full[2]}`), true);
    assert.equal(allowed.has(`${full[4]},${full[5]},${full[6]}`), true);
    assert.equal(full[8], 128);
    assert.equal(full[9], 30);
    assert.equal(full[10], 128);
    assert.equal(full[12], 0);
    assert.equal(full[13], 255);
    assert.equal(full[15], 0);
    const softSource = createPixels(2, 1);
    writePixel(softSource, { width: 2, height: 1 }, 0, 0, { r: 120, g: 120, b: 120, a: 255 });
    writePixel(softSource, { width: 2, height: 1 }, 1, 0, { r: 124, g: 124, b: 124, a: 255 });
    const soft = createPixels(2, 1);
    writePixel(soft, { width: 2, height: 1 }, 0, 0, { r: 128, g: 30, b: 128, a: 255 });
    writePixel(soft, { width: 2, height: 1 }, 1, 0, { r: 128, g: 30, b: 128, a: 255 });
    const softBefore = new Uint8ClampedArray(soft);
    applyEdgePreserve(soft, softSource, 2, 1, palette, 100);
    assert.deepEqual(soft, softBefore);
  });

  it("keeps a gradient inside the reduced palette and fills empty slots first", () => {
    const before = createPixels(4, 1);
    writePixel(before, { width: 4, height: 1 }, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(before, { width: 4, height: 1 }, 1, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(before, { width: 4, height: 1 }, 2, 0, { r: 0, g: 0, b: 255, a: 200 });
    writePixel(before, { width: 4, height: 1 }, 3, 0, { r: 0, g: 0, b: 255, a: 255 });
    const data = new Uint8ClampedArray(before);
    writePixel(data, { width: 4, height: 1 }, 1, 0, { r: 128, g: 0, b: 128, a: 255 });
    writePixel(data, { width: 4, height: 1 }, 2, 0, { r: 40, g: 0, b: 200, a: 200 });
    const slots = [{ r: 255, g: 0, b: 0 }, { r: 0, g: 0, b: 255 }, null, null] as const;
    const fitted = fitReducedGradient(data, before, slots);
    assert.deepEqual(fitted.slots[2], { r: 128, g: 0, b: 128 });
    assert.deepEqual(fitted.slots[3], { r: 40, g: 0, b: 200 });
    assert.equal(readPixel(data, { width: 4, height: 1 }, 2, 0).a, 200);
    assert.equal(readPixel(before, { width: 4, height: 1 }, 0, 0).r, 255);
    const cappedBefore = new Uint8ClampedArray(before);
    const capped = new Uint8ClampedArray(before);
    writePixel(capped, { width: 4, height: 1 }, 1, 0, { r: 128, g: 0, b: 128, a: 90 });
    const snapped = fitReducedGradient(capped, cappedBefore, [{ r: 255, g: 0, b: 0 }, { r: 0, g: 0, b: 255 }]);
    assert.deepEqual(snapped.slots, [{ r: 255, g: 0, b: 0 }, { r: 0, g: 0, b: 255 }]);
    assert.equal(readPixel(capped, { width: 4, height: 1 }, 1, 0).a, 90);
    assert.equal(opaqueFitsSlots([capped], snapped.slots), true);
    const blocked = new Uint8ClampedArray(before);
    writePixel(blocked, { width: 4, height: 1 }, 1, 0, { r: 1, g: 2, b: 3, a: 255 });
    assert.equal(constrainChangedRgb(blocked, before, []), true);
    assert.deepEqual(readPixel(blocked, { width: 4, height: 1 }, 1, 0), readPixel(before, { width: 4, height: 1 }, 1, 0));
  });
});

describe("pixel folder export", () => {
  it("scales with nearest neighbor and keeps clear RGB", () => {
    const width = 2;
    const height = 1;
    const canvas = createPixels(width, height);
    writePixel(canvas, { width, height }, 1, 0, { r: 1, g: 2, b: 3, a: 128 });
    canvas[0] = 10;
    canvas[1] = 20;
    canvas[2] = 30;
    canvas[3] = 0;
    const scaled = scalePixelsNearest(canvas, width, height, 2);
    assert.equal(scaled.length, 4 * 2 * 4);
    assert.deepEqual([...scaled.subarray(0, 4)], [10, 20, 30, 0]);
    assert.deepEqual([...scaled.subarray(4, 8)], [10, 20, 30, 0]);
    assert.deepEqual(readPixel(scaled, { width: 4, height: 2 }, 2, 0), { r: 1, g: 2, b: 3, a: 128 });
    assert.deepEqual(readPixel(scaled, { width: 4, height: 2 }, 3, 1), { r: 1, g: 2, b: 3, a: 128 });
    assert.equal(scalePixelsNearest(canvas, width, height, 0).length, 0);
    assert.equal(isPixelExportScale(1), true);
    assert.equal(isPixelExportScale(7), false);
  });

  it("names scaled copies without overwriting a taken name", () => {
    assert.equal(pixelExportFileName("character.png", 2, []), "character_2x.png");
    assert.equal(pixelExportFileName("character.png", 4, ["character_4x.png"]), "character_4x_2.png");
    assert.equal(pixelExportFileName("character.png", 8, ["character_8x.png", "character_8x_2.png"]), "character_8x_3.png");
    assert.equal(pixelExportFileName("pixel", 1, []), "pixel_1x.png");
    assert.equal(pixelExportFileName("  ", 2, []), "pixel_2x.png");
  });

  it("writes a png that still stores the clear pixel's RGB", async () => {
    const width = 2;
    const height = 1;
    const canvas = createPixels(width, height);
    canvas[0] = 9;
    canvas[1] = 8;
    canvas[2] = 7;
    canvas[3] = 0;
    writePixel(canvas, { width, height }, 1, 0, { r: 4, g: 5, b: 6, a: 128 });
    const png = await encodeRgbaPng(canvas, width, height);
    assert.ok(png);
    assert.equal(png[0], 137);
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    assert.equal(view.getUint32(16), 2);
    assert.equal(view.getUint32(20), 1);
    let offset = 8;
    let idat: Uint8Array | null = null;
    while (offset + 8 <= png.length) {
      const length = view.getUint32(offset);
      const type = String.fromCharCode(png[offset + 4]!, png[offset + 5]!, png[offset + 6]!, png[offset + 7]!);
      const data = png.subarray(offset + 8, offset + 8 + length);
      if (type === "IDAT") idat = data;
      offset += 12 + length;
      if (type === "IEND") break;
    }
    assert.ok(idat);
    const { inflateSync } = await import("node:zlib");
    const raw = inflateSync(idat);
    assert.equal(raw[0], 0);
    assert.deepEqual([...raw.subarray(1, 5)], [9, 8, 7, 0]);
    assert.deepEqual([...raw.subarray(5, 9)], [4, 5, 6, 128]);
  });
});

describe("pixel layer opacity and image planes", () => {
  it("fades a layer without rewriting its pixels and restores them at 100", () => {
    const size = 1;
    const back = createPixels(size);
    const front = createPixels(size);
    writePixel(back, size, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(front, size, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    const before = [...front];
    const faded = compositePixelLayers(
      [
        { id: "front", visible: true, pixels: front, opacity: 50 },
        { id: "back", visible: true, pixels: back, opacity: 100 },
      ],
      size,
      size,
    );
    const over = readPixel(faded, size, 0, 0);
    assert.ok(over.r > 100 && over.r < 160);
    assert.ok(over.b > 100 && over.b < 160);
    assert.equal(over.a, 255);
    assert.deepEqual([...front], before);
    const hidden = compositePixelLayers(
      [
        { id: "front", visible: true, pixels: front, opacity: 0 },
        { id: "back", visible: true, pixels: back },
      ],
      size,
      size,
    );
    assert.deepEqual(readPixel(hidden, size, 0, 0), { r: 0, g: 0, b: 255, a: 255 });
    const full = compositePixelLayers(
      [
        { id: "front", visible: true, pixels: front, opacity: 100 },
        { id: "back", visible: true, pixels: back },
      ],
      size,
      size,
    );
    assert.deepEqual(readPixel(full, size, 0, 0), { r: 255, g: 0, b: 0, a: 255 });
    assert.equal(clampLayerOpacity(140), 100);
    assert.equal(clampLayerOpacity(-4), 0);
    const direct = createPixels(size);
    writePixel(direct, size, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    blendPixelOverOpacity(direct, front, 50);
    assert.deepEqual([...front], before);
  });

  it("reuses one opaque pixel layer and leaves every other stack on the composite", () => {
    const size = 2;
    const ink = createPixels(size);
    writePixel(ink, size, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    writePixel(ink, size, 1, 1, { r: 9, g: 8, b: 7, a: 0 });
    const hidden = createPixels(size);
    writePixel(hidden, size, 0, 0, { r: 4, g: 0, b: 0, a: 255 });
    const layers = [
      { id: "ink", visible: true, kind: "pixel" as const, pixels: ink, opacity: 100 },
      { id: "off", visible: false, kind: "pixel" as const, pixels: hidden, opacity: 100 },
    ];
    const direct = singleOpaquePixelBuffer(layers, size, size, null);
    assert.equal(direct, ink);
    const flat = compositePixelLayers(layers, size, size);
    assert.notEqual(flat, ink);
    assert.deepEqual(readPixel(flat, size, 0, 0), { r: 1, g: 2, b: 3, a: 255 });
    assert.deepEqual(readPixel(flat, size, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.equal(singleOpaquePixelBuffer([{ id: "ink", visible: true, pixels: ink, opacity: 40 }], size, size), null);
    assert.equal(
      singleOpaquePixelBuffer(
        [
          { id: "a", visible: true, pixels: ink },
          { id: "b", visible: true, pixels: hidden },
        ],
        size,
        size,
      ),
      null,
    );
    const image = createPixels(size);
    assert.equal(
      singleOpaquePixelBuffer(
        [
          { id: "ink", visible: true, kind: "pixel", pixels: ink },
          { id: "guide", visible: true, kind: "image", pixels: image },
        ],
        size,
        size,
      ),
      null,
    );
    const active = createPixels(size);
    writePixel(active, size, 0, 1, { r: 5, g: 5, b: 5, a: 128 });
    assert.equal(singleOpaquePixelBuffer(layers, size, size, { id: "ink", pixels: active }), active);
    assert.equal(singleOpaquePixelBuffer([{ id: "ink", visible: true, pixels: ink }], size, 3), null);
  });

  it("composites only the dirty rectangle and still copies one opaque layer raw", () => {
    const size = 4;
    const back = createPixels(size);
    const front = createPixels(size);
    writePixel(back, size, 0, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(back, size, 1, 1, { r: 0, g: 255, b: 0, a: 255 });
    writePixel(back, size, 3, 3, { r: 255, g: 255, b: 0, a: 128 });
    writePixel(front, size, 1, 1, { r: 255, g: 0, b: 0, a: 0 });
    front[4] = 9;
    front[5] = 8;
    front[6] = 7;
    writePixel(front, size, 2, 2, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(front, size, 3, 3, { r: 255, g: 255, b: 255, a: 128 });
    const hidden = createPixels(size);
    writePixel(hidden, size, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    const image = createPixels(2, 2);
    writePixel(image, 2, 0, 0, { r: 0, g: 255, b: 255, a: 255 });
    const layers = [
      { id: "guide", visible: true, kind: "image" as const, pixels: image, opacity: 100, x: 0, y: 0, imgW: 2, imgH: 2 },
      { id: "front", visible: true, kind: "pixel" as const, pixels: front, opacity: 40 },
      { id: "back", visible: true, kind: "pixel" as const, pixels: back, opacity: 100 },
      { id: "off", visible: false, kind: "pixel" as const, pixels: hidden, opacity: 100 },
    ];
    const full = compositePixelLayers(layers, size, size);
    const boxes = [
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 1, y: 1, w: 2, h: 2 },
      { x: 3, y: 3, w: 1, h: 1 },
      { x: 0, y: 0, w: 4, h: 4 },
      { x: -2, y: 2, w: 3, h: 4 },
    ];
    for (const rect of boxes) {
      const part = compositePixelRect(layers, size, size, rect);
      assert.ok(part);
      for (let y = 0; y < part.h; y += 1) {
        for (let x = 0; x < part.w; x += 1) {
          assert.deepEqual(readPixel(part.pixels, { width: part.w, height: part.h }, x, y), readPixel(full, size, part.x + x, part.y + y));
        }
      }
      const ghost = previewAlpha(full, size);
      const ghostPart = previewAlpha(part.pixels, { width: part.w, height: part.h });
      const baked = bakeOpaque(full);
      const bakedPart = bakeOpaque(part.pixels);
      for (let y = 0; y < part.h; y += 1) {
        for (let x = 0; x < part.w; x += 1) {
          assert.deepEqual(readPixel(ghostPart, { width: part.w, height: part.h }, x, y), readPixel(ghost, size, part.x + x, part.y + y));
          assert.deepEqual(readPixel(bakedPart, { width: part.w, height: part.h }, x, y), readPixel(baked, size, part.x + x, part.y + y));
        }
      }
    }
    assert.equal(compositePixelRect(layers, size, size, { x: 8, y: 8, w: 2, h: 2 }), null);
    const alone = createPixels(size);
    writePixel(alone, size, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    alone[4] = 9;
    alone[5] = 8;
    alone[6] = 7;
    const raw = compositePixelRect([{ id: "ink", visible: true, pixels: alone, opacity: 100 }], size, size, { x: 1, y: 0, w: 1, h: 1 });
    assert.ok(raw);
    assert.deepEqual([...raw.pixels], [9, 8, 7, 0]);
    const replaced = createPixels(size);
    writePixel(replaced, size, 2, 2, { r: 4, g: 5, b: 6, a: 255 });
    const live = compositePixelRect(layers, size, size, { x: 2, y: 2, w: 1, h: 1 }, { id: "front", pixels: replaced });
    const liveFull = compositePixelLayers(layers, size, size, { id: "front", pixels: replaced });
    assert.ok(live);
    assert.deepEqual(readPixel(live.pixels, { width: 1, height: 1 }, 0, 0), readPixel(liveFull, size, 2, 2));
    const noGuide = compositePixelRect(layers, size, size, { x: 0, y: 0, w: 1, h: 1 }, null, { guides: false });
    const noGuideFull = compositePixelLayers(layers, size, size, null, { guides: false });
    assert.ok(noGuide);
    assert.deepEqual(readPixel(noGuide.pixels, { width: 1, height: 1 }, 0, 0), readPixel(noGuideFull, size, 0, 0));
    assert.deepEqual(unionPixelRect(null, 0, 0, 1, 1, size, size), { x: 0, y: 0, w: 1, h: 1 });
    assert.deepEqual(unionPixelRect({ x: 0, y: 0, w: 1, h: 1 }, 2, 2, 1, 1, size, size), { x: 0, y: 0, w: 3, h: 3 });
    assert.deepEqual(unionPixelRect(null, -2, 1, 4, 2, size, size), { x: 0, y: 1, w: 2, h: 2 });
    assert.equal(unionPixelRect(null, -5, -5, 2, 2, size, size), null);
  });

  it("keeps a reference image out of the finished picture and on the canvas preview", () => {
    const canvas = 3;
    const image = createPixels(2, 2);
    writePixel(image, 2, 1, 0, { r: 9, g: 8, b: 7, a: 0 });
    writePixel(image, 2, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    const imageBefore = [...image];
    const dot = createPixels(canvas);
    writePixel(dot, canvas, 2, 2, { r: 0, g: 0, b: 255, a: 255 });
    const layers = [
      { id: "guide", visible: true, kind: "image" as const, pixels: image, opacity: 100, x: 1, y: 1, imgW: 2, imgH: 2 },
      { id: "dot", visible: true, kind: "pixel" as const, pixels: dot, opacity: 100 },
    ];
    const finished = compositePixelLayers(layers, canvas, canvas, null, { guides: false });
    assert.deepEqual(readPixel(finished, canvas, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(finished, canvas, 2, 2), { r: 0, g: 0, b: 255, a: 255 });
    const preview = compositePixelLayers(layers, canvas, canvas);
    assert.deepEqual(readPixel(preview, canvas, 1, 1), { r: 255, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(preview, canvas, 2, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(preview, canvas, 2, 2), { r: 0, g: 0, b: 255, a: 255 });
    assert.deepEqual([...image], imageBefore);
    const projected = projectImagePlane({ x: 1, y: 1, width: 2, height: 2, pixels: image }, canvas, canvas);
    assert.deepEqual(readPixel(projected, canvas, 2, 1), { r: 9, g: 8, b: 7, a: 0 });
    const hiddenGuide = compositePixelLayers(layers.map((layer) => (layer.id === "guide" ? { ...layer, visible: false } : layer)), canvas, canvas);
    assert.deepEqual(readPixel(hiddenGuide, canvas, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
  });

  it("paints a guide without touching pixels outside the brush, then erases it", () => {
    const plane = { x: 0, y: 0, width: 4, height: 4, pixels: createPixels(4) };
    writePixel(plane.pixels, 4, 0, 0, { r: 1, g: 2, b: 3, a: 0 });
    const drawn = stampGuideBrush(plane, 2, 2, { r: 4, g: 5, b: 6, a: 255 }, 1, 4, 4);
    assert.deepEqual(readPixel(drawn.pixels, 4, 2, 2), { r: 4, g: 5, b: 6, a: 255 });
    assert.deepEqual(readPixel(drawn.pixels, 4, 1, 2), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(drawn.pixels, 4, 0, 0), { r: 1, g: 2, b: 3, a: 0 });
    assert.equal(drawn.pixels, plane.pixels);
    const thick = stampGuideBrush(plane, 1, 1, { r: 8, g: 0, b: 0, a: 255 }, 3, 4, 4);
    assert.deepEqual(readPixel(thick.pixels, 4, 0, 0), { r: 8, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(thick.pixels, 4, 2, 2), { r: 8, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(thick.pixels, 4, 3, 3), { r: 0, g: 0, b: 0, a: 0 });
    const erased = stampGuideBrush(thick, 1, 1, { r: 0, g: 0, b: 0, a: 0 }, 1, 4, 4);
    assert.deepEqual(readPixel(erased.pixels, 4, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(erased.pixels, 4, 0, 0), { r: 8, g: 0, b: 0, a: 255 });
  });

  it("moves a masked selection inside the image and slides the whole plane when the canvas is selected", () => {
    const canvas = 4;
    const pixels = createPixels(3, 3);
    writePixel(pixels, 3, 0, 0, { r: 9, g: 1, b: 1, a: 0 });
    writePixel(pixels, 3, 1, 0, { r: 2, g: 3, b: 4, a: 255 });
    writePixel(pixels, 3, 2, 2, { r: 5, g: 0, b: 0, a: 255 });
    const plane = { x: 1, y: 0, width: 3, height: 3, pixels };
    const off = readPixel(projectImagePlane(plane, canvas, canvas), canvas, 0, 0);
    assert.deepEqual(off, { r: 0, g: 0, b: 0, a: 0 });
    const mask = new Uint8Array(canvas * canvas);
    mask[0 * canvas + 1] = 1;
    mask[0 * canvas + 2] = 1;
    const moved = moveImageSelection(plane, { kind: "lasso", mask, bounds: { x: 1, y: 0, w: 2, h: 1 } }, 0, 1, canvas, canvas);
    const view = projectImagePlane(moved.plane, canvas, canvas);
    assert.deepEqual(readPixel(view, canvas, 1, 0), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(view, canvas, 1, 1), { r: 9, g: 1, b: 1, a: 0 });
    assert.deepEqual(readPixel(view, canvas, 2, 1), { r: 2, g: 3, b: 4, a: 255 });
    assert.deepEqual(readPixel(view, canvas, 3, 2), { r: 5, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(pixels, 3, 2, 2), { r: 5, g: 0, b: 0, a: 255 });
    const full = moveImageSelection(plane, { kind: "rect", rect: { x: 0, y: 0, w: canvas, h: canvas } }, 2, -1, canvas, canvas);
    assert.equal(selectionCoversCanvas(full.selection, canvas, canvas), true);
    assert.equal(full.plane.x, 3);
    assert.equal(full.plane.y, -1);
    assert.equal(full.plane.pixels, pixels);
  });

  it("reads back the clear pixel RGB written into a png", async () => {
    const canvas = createPixels(2, 1);
    canvas[0] = 9;
    canvas[1] = 8;
    canvas[2] = 7;
    canvas[3] = 0;
    writePixel(canvas, { width: 2, height: 1 }, 1, 0, { r: 4, g: 5, b: 6, a: 128 });
    const png = await encodeRgbaPng(canvas, 2, 1);
    assert.ok(png);
    const decoded = await decodeRgbaPng(png);
    assert.ok(decoded);
    assert.equal(decoded.width, 2);
    assert.deepEqual([...decoded.rgba.subarray(0, 4)], [9, 8, 7, 0]);
    assert.deepEqual([...decoded.rgba.subarray(4, 8)], [4, 5, 6, 128]);
  });
});

describe("pixel layer move", () => {
  it("slides every pixel by whole cells, including clear RGB, and keeps the source", () => {
    const canvas = createPixels(4);
    writePixel(canvas, 4, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    writePixel(canvas, 4, 1, 1, { r: 9, g: 8, b: 7, a: 0 });
    const other = new Uint8ClampedArray(canvas);
    const snapshot = new Uint8ClampedArray(canvas);
    const moved = shiftContentPlane(pixelLayerPlane(canvas, 4, 4, null), 1, 0, 4, 4);
    assert.deepEqual(canvas, snapshot);
    assert.deepEqual(other, snapshot);
    assert.deepEqual(readPixel(moved.pixels, 4, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
    assert.deepEqual(readPixel(moved.pixels, 4, 1, 0), { r: 1, g: 2, b: 3, a: 255 });
    assert.deepEqual(readPixel(moved.pixels, 4, 2, 1), { r: 9, g: 8, b: 7, a: 0 });
    assert.ok(moved.rest);
    assert.equal(moved.rest.x, 1);
    assert.equal(moved.rest.y, 0);
    assert.deepEqual(readPixel(moved.rest.pixels, 4, 1, 1), { r: 9, g: 8, b: 7, a: 0 });
    const back = shiftContentPlane(pixelLayerPlane(moved.pixels, 4, 4, moved.rest), -1, 0, 4, 4);
    assert.equal(back.rest, null);
    assert.deepEqual(back.pixels, snapshot);
  });

  it("keeps a dot that left the canvas and a new dot drawn after the move", () => {
    const canvas = createPixels(4);
    writePixel(canvas, 4, 1, 1, { r: 1, g: 2, b: 3, a: 255 });
    const moved = shiftContentPlane(pixelLayerPlane(canvas, 4, 4, null), 4, 0, 4, 4);
    assert.ok(moved.rest);
    assert.deepEqual(readPixel(moved.pixels, 4, 1, 1), { r: 0, g: 0, b: 0, a: 0 });
    const edited = new Uint8ClampedArray(moved.pixels);
    writePixel(edited, 4, 0, 0, { r: 8, g: 0, b: 0, a: 255 });
    const back = shiftContentPlane(pixelLayerPlane(edited, 4, 4, moved.rest), -4, 0, 4, 4);
    assert.deepEqual(readPixel(back.pixels, 4, 1, 1), { r: 1, g: 2, b: 3, a: 255 });
    assert.ok(back.rest);
    assert.equal(back.rest.x, -4);
    assert.deepEqual(readPixel(back.rest.pixels, { width: back.rest.width, height: back.rest.height }, 0, 0), { r: 8, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(moved.rest.pixels, 4, 1, 1), { r: 1, g: 2, b: 3, a: 255 });
  });

  it("brings an off-canvas dot back when the canvas grows and does not resample it", () => {
    const canvas = createPixels(4);
    writePixel(canvas, 4, 1, 1, { r: 4, g: 5, b: 6, a: 255 });
    const moved = shiftContentPlane(pixelLayerPlane(canvas, 4, 4, null), 4, 0, 4, 4);
    assert.ok(moved.rest);
    const grown = rebasePixelRest(moved.pixels, 4, 4, moved.rest, 8, 4, 0, 0);
    assert.deepEqual(readPixel(grown.pixels, { width: 8, height: 4 }, 5, 1), { r: 4, g: 5, b: 6, a: 255 });
    assert.deepEqual(readPixel(moved.rest.pixels, 4, 1, 1), { r: 4, g: 5, b: 6, a: 255 });
  });
});

describe("saved reduced palettes", () => {
  it("keeps each color count in its own five slots", () => {
    const four = [{ r: 1, g: 0, b: 0 }, { r: 2, g: 0, b: 0 }, { r: 3, g: 0, b: 0 }, { r: 4, g: 0, b: 0 }];
    const eight = Array.from({ length: 8 }, (_, index) => ({ r: index, g: 9, b: 0 }));
    let bank = putPaletteBank(emptyPaletteBank(), 4, 0, four);
    bank = putPaletteBank(bank, 8, 0, eight);
    bank = putPaletteBank(bank, 4, 0, four.map((color) => ({ ...color, r: color.r + 10 })));
    const back = parsePaletteBank(encodePaletteBank(bank));
    assert.equal(back[4][0]?.[0]?.r, 11);
    assert.equal(back[8][0]?.[0]?.g, 9);
    assert.equal(back[8][0]?.length, 8);
    assert.equal(back[16][0], null);
    assert.equal(back[32][4], null);
    assert.equal(parsePaletteBank("nope")[4][0], null);
  });

  it("remaps dots by slot index without chaining or touching clear cells", () => {
    const data = createPixels(2);
    writePixel(data, 2, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(data, 2, 1, 0, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(data, 2, 0, 1, { r: 255, g: 0, b: 0, a: 0 });
    const swaps = paletteSlotSwaps(
      [{ r: 255, g: 0, b: 0 }, { r: 0, g: 0, b: 255 }],
      [{ r: 0, g: 0, b: 255 }, { r: 0, g: 255, b: 0 }],
    );
    assert.equal(applyRgbSwaps(data, swaps), 2);
    assert.deepEqual(readPixel(data, { width: 2, height: 2 }, 0, 0), { r: 0, g: 0, b: 255, a: 255 });
    assert.deepEqual(readPixel(data, { width: 2, height: 2 }, 1, 0), { r: 0, g: 255, b: 0, a: 255 });
    assert.deepEqual(readPixel(data, { width: 2, height: 2 }, 0, 1), { r: 255, g: 0, b: 0, a: 0 });
  });

  it("accepts an initial palette only when the color count matches", () => {
    const four = { count: 4 as const, slots: [{ r: 1, g: 0, b: 0 }, { r: 2, g: 0, b: 0 }, { r: 3, g: 0, b: 0 }, { r: 4, g: 0, b: 0 }], generated: [{ r: 1, g: 0, b: 0 }, { r: 2, g: 0, b: 0 }, { r: 3, g: 0, b: 0 }, { r: 4, g: 0, b: 0 }] };
    const frozen = cloneReducedPalette(four);
    four.slots[0] = { r: 9, g: 9, b: 9 };
    assert.equal(frozen?.slots[0]?.r, 1);
    assert.equal(initialPaletteReady(four, frozen), true);
    assert.equal(initialPaletteReady({ count: 8, slots: [] }, frozen), false);
    assert.equal(initialPaletteReady(four, null), false);
  });

  it("undoes and redoes recolor steps without touching the steps that were replaced", () => {
    const origin = [{ r: 1, g: 0, b: 0 }, { r: 2, g: 0, b: 0 }];
    const red = [{ r: 9, g: 0, b: 0 }, { r: 2, g: 0, b: 0 }];
    const blue = [{ r: 9, g: 0, b: 1 }, { r: 2, g: 0, b: 0 }];
    let trail = noteRecolorTrail(emptyRecolorTrail(origin), red);
    trail = noteRecolorTrail(trail, blue);
    assert.equal(trail.past.length, 2);
    trail = undoRecolorTrail(trail);
    assert.equal(trail.slots[0]?.b, 0);
    assert.equal(trail.future.length, 1);
    trail = noteRecolorTrail(trail, [{ r: 4, g: 4, b: 4 }, { r: 2, g: 0, b: 0 }]);
    assert.equal(trail.future.length, 0);
    trail = undoRecolorTrail(undoRecolorTrail(trail));
    assert.equal(trail.slots[0]?.r, 1);
    assert.equal(undoRecolorTrail(trail), trail);
    trail = redoRecolorTrail(trail);
    assert.equal(trail.slots[0]?.r, 9);
    trail = resetRecolorTrail(origin);
    assert.equal(trail.past.length, 0);
    assert.equal(trail.future.length, 0);
    assert.equal(trail.slots[0]?.r, 1);
  });
});

describe("imported dot adjustments", () => {
  const plain = {
    brightness: 0,
    contrast: 0,
    value: false,
    edge: false,
    edgeStrength: 100,
  };

  it("matches a plain fit when every adjustment is off and does not change the source", () => {
    const src = new Uint8ClampedArray(8 * 4 * 4);
    for (let index = 0; index < 8 * 4; index += 1) {
      src[index * 4] = index * 8;
      src[index * 4 + 1] = 40;
      src[index * 4 + 2] = 200 - index * 4;
      src[index * 4 + 3] = index === 0 ? 0 : 255;
    }
    const before = src.slice();
    const dots = composeImportedDots(src, 8, 4, 4, 4, plain);
    assert.deepEqual(dots, blitContain(src, 8, 4, 4, 4));
    assert.deepEqual(src, before);
    assert.equal(dots[3], 0);
  });

  it("recomputes from the source instead of stacking adjustments", () => {
    const src = new Uint8ClampedArray([10, 20, 30, 255, 200, 10, 10, 255, 10, 180, 40, 255, 0, 0, 0, 0]);
    const once = composeImportedDots(src, 2, 2, 2, 2, { ...plain, brightness: 40, contrast: -20 });
    const twice = composeImportedDots(src, 2, 2, 2, 2, { ...plain, brightness: 40, contrast: -20 });
    assert.deepEqual(once, twice);
    assert.ok(once[0] > src[0]);
  });

  it("limits opaque colors when value preservation is on", () => {
    const src = new Uint8ClampedArray(80 * 4);
    for (let index = 0; index < 80; index += 1) {
      src[index * 4] = (index * 3) % 256;
      src[index * 4 + 1] = (index * 5) % 256;
      src[index * 4 + 2] = (index * 7) % 256;
      src[index * 4 + 3] = 255;
    }
    const countOpaque = (data: Uint8ClampedArray) => {
      const seen = new Set<number>();
      for (let index = 0; index + 3 < data.length; index += 4) {
        if ((data[index + 3] ?? 0) <= 0) continue;
        seen.add(((data[index] ?? 0) << 16) | ((data[index + 1] ?? 0) << 8) | (data[index + 2] ?? 0));
      }
      return seen.size;
    };
    const fitted = composeImportedDots(src, 10, 8, 10, 8, plain);
    const valued = composeImportedDots(src, 10, 8, 10, 8, { ...plain, value: true });
    assert.ok(countOpaque(fitted) > 32);
    assert.ok(countOpaque(valued) <= 32);
    assert.notDeepEqual(fitted, valued);
  });
});

describe("pixel stamps", () => {
  it("trims clear margins and keeps partial alpha without changing the source", () => {
    const src = new Uint8ClampedArray(4 * 3 * 4);
    src[3] = 128;
    src[0] = 10;
    src[1] = 20;
    src[2] = 30;
    src[(1 * 4 + 2) * 4] = 1;
    src[(1 * 4 + 2) * 4 + 1] = 2;
    src[(1 * 4 + 2) * 4 + 2] = 3;
    src[(1 * 4 + 2) * 4 + 3] = 255;
    const before = src.slice();
    const cut = trimStampPixels(src, 4, 3);
    assert.ok(cut);
    assert.equal(cut.width, 3);
    assert.equal(cut.height, 2);
    assert.equal(cut.rgba[3], 128);
    assert.equal(cut.rgba[0], 10);
    assert.equal(cut.rgba[(1 * 3 + 2) * 4 + 3], 255);
    assert.equal(cut.rgba[(1 * 3 + 1) * 4 + 3], 0);
    assert.deepEqual(src, before);
  });

  it("returns null when the layer is fully clear", () => {
    assert.equal(trimStampPixels(new Uint8ClampedArray(8), 2, 1), null);
  });

  it("places stamp colors and alpha, skips clear stamp cells, and leaves the stamp alone", () => {
    const dest = new Uint8ClampedArray(4 * 3 * 4);
    dest[0] = 9;
    dest[3] = 255;
    const rgba = new Uint8ClampedArray([
      1, 2, 3, 255,
      0, 0, 0, 0,
      4, 5, 6, 80,
      7, 8, 9, 255,
    ]);
    const stamp = { width: 2, height: 2, rgba };
    const beforeStamp = rgba.slice();
    const wrote = paintStamp(dest, 4, 3, stamp, 1, 1, null);
    assert.equal(wrote, 3);
    assert.equal(dest[0], 9);
    assert.equal(dest[(1 * 4 + 1) * 4], 1);
    assert.equal(dest[(1 * 4 + 1) * 4 + 3], 255);
    assert.equal(dest[(1 * 4 + 2) * 4 + 3], 0);
    assert.equal(dest[(2 * 4 + 1) * 4], 4);
    assert.equal(dest[(2 * 4 + 1) * 4 + 3], 80);
    assert.equal(dest[(2 * 4 + 2) * 4], 7);
    assert.deepEqual(rgba, beforeStamp);
  });

  it("does not paint outside a selection", () => {
    const dest = new Uint8ClampedArray(2 * 2 * 4);
    const stamp = { width: 2, height: 1, rgba: new Uint8ClampedArray([1, 0, 0, 255, 2, 0, 0, 255]) };
    const wrote = paintStamp(dest, 2, 2, stamp, 0, 0, { kind: "rect", rect: { x: 1, y: 0, w: 1, h: 1 } });
    assert.equal(wrote, 1);
    assert.equal(dest[3], 0);
    assert.equal(dest[4], 2);
    assert.equal(dest[7], 255);
  });

  it("centers a stamp on the clicked cell for odd and even sizes", () => {
    assert.deepEqual(stampOrigin(10, 8, 5, 5), { x: 8, y: 6 });
    assert.deepEqual(stampOrigin(10, 8, 4, 2), { x: 9, y: 8 });
    assert.deepEqual(stampOrigin(3, 3, 1, 1), { x: 3, y: 3 });
    const rgba = new Uint8ClampedArray(3 * 1 * 4);
    rgba.set([1, 0, 0, 255, 2, 0, 0, 255, 3, 0, 0, 255]);
    const dest = new Uint8ClampedArray(8 * 1 * 4);
    const origin = stampOrigin(4, 0, 3, 1);
    paintStamp(dest, 8, 1, { width: 3, height: 1, rgba }, origin.x, origin.y, null);
    assert.equal(dest[(4 * 4) + 0], 2);
    assert.equal(dest[(3 * 4) + 0], 1);
    assert.equal(dest[(5 * 4) + 0], 3);
  });

  it("names and stores stamps in order", () => {
    assert.equal(nextStampName([]), "スタンプ1");
    assert.equal(nextStampName(["スタンプ1", "花", "スタンプ3"]), "スタンプ4");
    const raw = encodeStampList([
      { id: "a", name: "スタンプ1", width: 2, height: 1, png: "aaa" },
      { id: "a", name: "重複", width: 1, height: 1, png: "bbb" },
      { id: "b", name: "   ", width: 1, height: 1, png: "ccc" },
      { id: "c", name: "花", width: 1, height: 2, png: "ddd" },
    ]);
    const parsed = parseStampList(raw);
    assert.deepEqual(parsed.map((entry) => entry.id), ["a", "c"]);
    assert.equal(parsed[1]?.name, "花");
    assert.deepEqual(parseStampList("{"), []);
  });
});

describe("layer undo snapshots", () => {
  const plane = (pixels: Uint8ClampedArray) => ({ x: 1, y: 2, width: 1, height: 1, pixels });

  it("keeps live pixels for layers that were not saved and copies the ones that were", () => {
    const kept = createPixels(1);
    kept.set([1, 2, 3, 255]);
    const saved = createPixels(1);
    saved.set([9, 8, 7, 255]);
    const rest = createPixels(1);
    rest.set([4, 5, 6, 255]);
    const liveKept = { id: "b", visible: false, pixels: kept, rest: null };
    const restored = restoreHistoryLayerPixels(
      [
        { id: "b", visible: true },
        { id: "a", visible: true },
      ],
      [{ id: "a", pixels: saved, rest: plane(rest) }],
      [liveKept, { id: "a", visible: true, pixels: createPixels(1), rest: null }],
    );
    assert.ok(restored);
    assert.deepEqual(restored.map((layer) => layer.id), ["b", "a"]);
    assert.equal(restored[0]?.fromSnapshot, false);
    assert.equal(restored[0]?.pixels, kept);
    assert.equal(restored[0]?.visible, false);
    assert.equal(restored[1]?.fromSnapshot, true);
    assert.equal(restored[1]?.visible, true);
    assert.notEqual(restored[1]?.pixels, saved);
    assert.deepEqual(restored[1]?.pixels, saved);
    restored[1]!.pixels[0] = 0;
    assert.equal(saved[0], 9);
    assert.notEqual(restored[1]?.rest?.pixels, rest);
    assert.equal(restored[1]?.rest?.pixels[0], 4);
  });

  it("uses the snapshot visibility only for a layer that is not on the canvas", () => {
    const pixels = createPixels(1);
    const restored = restoreHistoryLayerPixels(
      [{ id: "gone", visible: false }],
      [{ id: "gone", pixels, rest: null }],
      [],
    );
    assert.equal(restored?.[0]?.visible, false);
    assert.equal(restored?.[0]?.fromSnapshot, true);
    assert.equal(restoreHistoryLayerPixels([{ id: "gone", visible: true }], [], []), null);
  });

  it("asks redo to store changed layers and layers that exist only on the current side", () => {
    assert.deepEqual(historyRedoChangedIds(["a", "b"], ["a"], ["a", "b"]), ["a"]);
    assert.deepEqual(historyRedoChangedIds(["a"], [], ["a", "c"]), ["c"]);
    assert.deepEqual(historyRedoChangedIds(["a", "b"], ["b"], ["a"]), ["b"]);
    assert.deepEqual(historyRedoChangedIds(["a", "b"], ["a", "b"], ["a", "b", "c"]), ["a", "b", "c"]);
  });
});

describe("pen eraser stamp diffs", () => {
  const copy = (data: Uint8ClampedArray) => new Uint8ClampedArray(data);
  const paintCell = (data: Uint8ClampedArray, size: number, x: number, y: number, color: { r: number; g: number; b: number; a: number }) => {
    writePixel(data, size, x, y, color);
  };

  const roundTrip = (before: Uint8ClampedArray, after: Uint8ClampedArray) => {
    const diff = historyPixelDiff("layer", before, after);
    assert.ok(diff);
    assert.equal(historyPixelDiffPrefersFull(diff.cells.length, before.length), false);
    assert.equal(historyPixelDiffSize(diff), historyPixelDiffBytes(diff.cells.length));
    const storedBefore = new Uint8Array(diff.before);
    const storedAfter = new Uint8Array(diff.after);
    const storedCells = new Uint32Array(diff.cells);
    const undo = copy(after);
    assert.equal(applyHistoryPixelDiff(undo, diff, "before"), true);
    assert.deepEqual(undo, before);
    const redoDiff = invertHistoryPixelDiff(diff, after, "after");
    assert.ok(redoDiff);
    const redo = copy(undo);
    assert.equal(applyHistoryPixelDiff(redo, redoDiff, "after"), true);
    assert.deepEqual(redo, after);
    assert.equal(applyHistoryPixelDiff(redo, diff, "before"), true);
    assert.deepEqual(redo, before);
    assert.equal(applyHistoryPixelDiff(redo, redoDiff, "after"), true);
    assert.deepEqual(redo, after);
    undo[0] = undo[0] === 0 ? 1 : 0;
    assert.deepEqual(diff.before, storedBefore);
    assert.deepEqual(diff.after, storedAfter);
    assert.deepEqual(diff.cells, storedCells);
    assert.deepEqual(redoDiff.before, storedBefore);
    return diff;
  };

  it("stores nothing when the same RGBA is written again, including a clear cell", () => {
    const size = 4;
    const before = createPixels(size);
    paintCell(before, size, 1, 1, { r: 9, g: 8, b: 7, a: 0 });
    paintCell(before, size, 2, 2, { r: 4, g: 5, b: 6, a: 255 });
    const after = copy(before);
    writePixel(after, size, 1, 1, { r: 9, g: 8, b: 7, a: 0 });
    writePixel(after, size, 0, 0, PIXEL_CLEAR);
    writeRgb(after, size, 2, 2, { r: 4, g: 5, b: 6 });
    assert.equal(historyPixelDiff("layer", before, after), null);
    assert.equal(countChangedPixels(before, after), 0);
    assert.equal(historyPixelDiff("layer", before, createPixels(size + 1)), null);
  });

  it("round-trips one pixel, a drag, and an erase without touching the other cells", () => {
    const size = 8;
    const before = createPixels(size);
    paintCell(before, size, 2, 2, { r: 9, g: 8, b: 7, a: 0 });
    paintCell(before, size, 3, 3, { r: 1, g: 2, b: 3, a: 255 });
    const one = copy(before);
    paintCell(one, size, 1, 1, { r: 20, g: 30, b: 40, a: 255 });
    const oneDiff = roundTrip(before, one);
    assert.deepEqual([...oneDiff.cells], [1 * size + 1]);
    assert.deepEqual([...oneDiff.before], [0, 0, 0, 0]);
    assert.deepEqual([...oneDiff.after], [20, 30, 40, 255]);

    const line = copy(before);
    for (const step of bresenham(0, 0, 4, 2)) paintCell(line, size, step.x, step.y, { r: 4, g: 5, b: 6, a: 200 });
    const lineDiff = roundTrip(before, line);
    assert.ok(lineDiff.cells.length > 1);
    assert.equal(lineDiff.cells.length, bresenham(0, 0, 4, 2).length);

    const erased = copy(line);
    for (const step of bresenham(0, 0, 4, 2)) paintCell(erased, size, step.x, step.y, PIXEL_CLEAR);
    const eraseDiff = roundTrip(line, erased);
    assert.equal(eraseDiff.cells.length, lineDiff.cells.length);
    assert.deepEqual(readPixel(erased, size, 2, 2), { r: 9, g: 8, b: 7, a: 0 });
    const undone = copy(erased);
    applyHistoryPixelDiff(undone, eraseDiff, "before");
    assert.deepEqual(readPixel(undone, size, 2, 2), { r: 9, g: 8, b: 7, a: 0 });
    assert.deepEqual(undone, line);
  });

  it("keeps RGB when only alpha changes and restores RGB that sat under a clear cell", () => {
    const size = 3;
    const before = createPixels(size);
    paintCell(before, size, 0, 0, { r: 9, g: 8, b: 7, a: 0 });
    paintCell(before, size, 1, 0, { r: 4, g: 5, b: 6, a: 255 });
    const after = copy(before);
    assert.equal(writeAlpha(after, size, 1, 0, 128), true);
    paintCell(after, size, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    const diff = roundTrip(before, after);
    assert.equal(diff.cells.length, 2);
    const alphaCell = [...diff.cells].indexOf(0);
    const clearCell = [...diff.cells].indexOf(0);
    assert.equal(alphaCell >= 0 || clearCell >= 0, true);
    const undone = copy(after);
    applyHistoryPixelDiff(undone, diff, "before");
    assert.deepEqual(readPixel(undone, size, 0, 0), { r: 9, g: 8, b: 7, a: 0 });
    assert.deepEqual(readPixel(undone, size, 1, 0), { r: 4, g: 5, b: 6, a: 255 });
    assert.deepEqual(readPixel(undone, size, 2, 2), { r: 0, g: 0, b: 0, a: 0 });
  });

  it("diffs a stamp, including a clipped edge, a clear stamp cell, and a cell outside the selection", () => {
    const size = 6;
    const before = createPixels(size);
    paintCell(before, size, 0, 0, { r: 9, g: 8, b: 7, a: 40 });
    paintCell(before, size, 2, 2, { r: 1, g: 1, b: 1, a: 255 });
    const stamp = {
      width: 3,
      height: 2,
      rgba: new Uint8ClampedArray([
        10, 0, 0, 255, 0, 0, 0, 0, 11, 0, 0, 180,
        12, 0, 0, 255, 13, 0, 0, 255, 14, 0, 0, 255,
      ]),
    };
    const origin = stampOrigin(0, 0, stamp.width, stamp.height);
    const clipped = copy(before);
    const wrote = paintStamp(clipped, size, size, stamp, origin.x, origin.y, null);
    assert.ok(wrote > 0);
    const diff = roundTrip(before, clipped);
    assert.deepEqual(readPixel(clipped, size, 0, 0), { r: 9, g: 8, b: 7, a: 40 });
    assert.equal([...diff.cells].includes(0), false);
    assert.equal([...diff.cells].includes(1), true);

    const selectedBefore = copy(before);
    paintCell(selectedBefore, size, 3, 3, { r: 8, g: 7, b: 6, a: 90 });
    const selection = { kind: "rect" as const, rect: { x: 2, y: 2, w: 1, h: 1 } };
    const selected = copy(selectedBefore);
    paintStamp(selected, size, size, stamp, 2, 2, selection);
    assert.equal(readPixel(selected, size, 3, 3).r, 8);
    assert.notDeepEqual(readPixel(selected, size, 2, 2), readPixel(selectedBefore, size, 2, 2));
    const selectedDiff = roundTrip(selectedBefore, selected);
    assert.equal([...selectedDiff.cells].includes(3 * size + 3), false);
    assert.equal([...selectedDiff.cells].includes(2 * size + 2), true);
  });

  it("includes both sides of a symmetry stroke and skips cells the selection rejects", () => {
    const size = 8;
    const before = createPixels(size);
    const axis = { x0: 3, y0: 0, x1: 3, y1: 7 };
    const selection = { kind: "rect" as const, rect: { x: 0, y: 0, w: 5, h: 8 } };
    const cells = symmetricStampCells([{ x: 1, y: 2 }, { x: 1, y: 3 }], axis, size, (x, y) => selectionHas(selection, x, y, size));
    assert.ok(cells.length >= 2);
    const after = copy(before);
    for (const cell of cells) paintCell(after, size, cell.x, cell.y, { r: 3, g: 4, b: 5, a: 255 });
    const outside = reflectPixel(1, 2, axis);
    assert.ok(outside);
    if (outside.x >= 5) assert.equal(readPixel(after, size, outside.x, outside.y).a, 0);
    const diff = roundTrip(before, after);
    assert.deepEqual([...diff.cells].sort((a, b) => a - b), cells.map((cell) => cell.y * size + cell.x).sort((a, b) => a - b));
  });

  it("does not record a pixel perfect jaggy once it is restored, and keeps the RGB that was there", () => {
    const size = 8;
    const before = createPixels(size);
    paintCell(before, size, 1, 0, { r: 9, g: 8, b: 7, a: 0 });
    paintCell(before, size, 2, 1, { r: 4, g: 3, b: 2, a: 0 });
    const after = copy(before);
    const points: { x: number; y: number }[] = [];
    const steps = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ];
    for (const step of steps) {
      commitPerfectPixel(points, after, before, size, step, (x, y) => writeRgb(after, size, x, y, { r: 200, g: 10, b: 10 }));
    }
    assert.equal(readPixel(after, size, 1, 0).a, 0);
    assert.deepEqual(readPixel(after, size, 1, 0), { r: 9, g: 8, b: 7, a: 0 });
    const diff = roundTrip(before, after);
    assert.equal([...diff.cells].includes(0 * size + 1), false);
    assert.equal([...diff.cells].includes(1 * size + 2), false);
    assert.equal([...diff.cells].includes(0), true);
    assert.equal([...diff.cells].includes(2 * size + 2), true);
  });

  it("mirrors a perfect stroke and still restores every changed cell", () => {
    const size = 8;
    const before = createPixels(size);
    const axis = { x0: 3, y0: 0, x1: 3, y1: 7 };
    const points: { x: number; y: number }[] = [];
    const steps = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ];
    const after = copy(before);
    for (const step of steps) notePerfectStep(points, step);
    const cells = symmetricStampCells(points, axis, size, null);
    for (const cell of cells) paintCell(after, size, cell.x, cell.y, { r: 200, g: 10, b: 10, a: 255 });
    const diff = roundTrip(before, after);
    assert.ok(diff.cells.length >= steps.length);
    assert.ok(diff.cells.length >= 2);
  });

  it("undoes and redoes several strokes, then a new stroke drops redo", () => {
    const size = 6;
    let current = createPixels(size);
    const undo: { diff: HistoryPixelDiff; side: "before" | "after" }[] = [];
    const redo: { diff: HistoryPixelDiff; side: "before" | "after" }[] = [];
    const originals: Uint8ClampedArray[] = [];
    const results: Uint8ClampedArray[] = [];
    const commit = (next: Uint8ClampedArray) => {
      const diff = historyPixelDiff("layer", current, next);
      assert.ok(diff);
      undo.push({ diff, side: "before" });
      if (undo.length > PIXEL_HISTORY_LIMIT) undo.shift();
      redo.length = 0;
      originals.push(copy(current));
      current = copy(next);
      results.push(copy(current));
    };
    const stepUndo = () => {
      const entry = undo.pop();
      assert.ok(entry);
      const inverted = invertHistoryPixelDiff(entry.diff, current, entry.side === "after" ? "before" : "after");
      assert.ok(inverted);
      assert.equal(applyHistoryPixelDiff(current, entry.diff, entry.side), true);
      redo.push({ diff: inverted, side: entry.side === "after" ? "before" : "after" });
    };
    const stepRedo = () => {
      const entry = redo.pop();
      assert.ok(entry);
      const inverted = invertHistoryPixelDiff(entry.diff, current, entry.side === "after" ? "before" : "after");
      assert.ok(inverted);
      assert.equal(applyHistoryPixelDiff(current, entry.diff, entry.side), true);
      undo.push({ diff: inverted, side: entry.side === "after" ? "before" : "after" });
    };
    const first = copy(current);
    paintCell(first, size, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    commit(first);
    const second = copy(current);
    for (const step of bresenham(1, 1, 4, 1)) paintCell(second, size, step.x, step.y, { r: 8, g: 0, b: 0, a: 128 });
    commit(second);
    const drawn = copy(current);
    stepUndo();
    assert.deepEqual(current, results[0]);
    stepUndo();
    assert.deepEqual(current, originals[0]);
    stepRedo();
    stepRedo();
    assert.deepEqual(current, drawn);
    stepUndo();
    stepRedo();
    assert.deepEqual(current, drawn);
    const third = copy(current);
    paintCell(third, size, 5, 5, { r: 7, g: 7, b: 7, a: 255 });
    commit(third);
    assert.equal(redo.length, 0);
    assert.deepEqual(current, third);
  });

  it("refuses a diff that does not fit and leaves the buffer untouched", () => {
    const target = new Uint8ClampedArray([9, 8, 7, 6]);
    const diff = {
      id: "layer",
      cells: new Uint32Array([0, 4]),
      before: new Uint8Array(8),
      after: new Uint8Array([1, 1, 1, 1, 2, 2, 2, 2]),
    };
    assert.equal(applyHistoryPixelDiff(target, diff, "after"), false);
    assert.deepEqual([...target], [9, 8, 7, 6]);
    assert.equal(invertHistoryPixelDiff(diff, target, "after"), null);
  });

  it("keeps a whole layer when the diff would be at least as large", () => {
    const full = createPixels(2);
    const changed = copy(full);
    paintCell(changed, 2, 0, 0, { r: 1, g: 0, b: 0, a: 255 });
    paintCell(changed, 2, 1, 0, { r: 2, g: 0, b: 0, a: 255 });
    const count = countChangedPixels(full, changed);
    assert.equal(count, 2);
    assert.equal(historyPixelDiffPrefersFull(count ?? 0, full.length), true);
    assert.equal(historyPixelDiffBytes(1) < full.length, true);
    const kept = copy(full);
    const diff = historyPixelDiff("layer", full, changed);
    assert.ok(diff);
    assert.equal(historyPixelDiffSize(diff) >= full.length, true);
    assert.deepEqual(kept, full);
  });

  it("measures diff bytes for 1, 10, 100, and 1000 changed pixels", () => {
    const samples = [1, 10, 100, 1000];
    for (const count of samples) {
      const width = 64;
      const before = createPixels(width);
      const after = copy(before);
      for (let index = 0; index < count; index += 1) {
        const x = index % width;
        const y = Math.floor(index / width);
        paintCell(after, width, x, y, { r: 1, g: 2, b: 3, a: index === 3 ? 10 : 255 });
      }
      const diff = historyPixelDiff("layer", before, after);
      assert.ok(diff);
      assert.equal(diff.cells.length, count);
      assert.equal(diff.cells.byteLength, count * 4);
      assert.equal(diff.before.byteLength, count * 4);
      assert.equal(diff.after.byteLength, count * 4);
      assert.equal(historyPixelDiffSize(diff), count * 12);
    }
  });
});

describe("fill replace selection diffs", () => {
  const copy = (data: Uint8ClampedArray) => new Uint8ClampedArray(data);
  const put = (data: Uint8ClampedArray, size: number, x: number, y: number, color: { r: number; g: number; b: number; a: number }) => {
    writePixel(data, size, x, y, color);
  };
  const fillBlock = (
    data: Uint8ClampedArray,
    size: number,
    x0: number,
    y0: number,
    w: number,
    h: number,
    color: { r: number; g: number; b: number; a: number },
  ) => {
    for (let y = y0; y < y0 + h; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) put(data, size, x, y, color);
    }
  };

  type Recorded =
    | { kind: "none" }
    | { kind: "full"; before: Uint8ClampedArray }
    | { kind: "diff"; diff: HistoryPixelDiff };

  /** Same choice as pushPixelChange: nothing, a pixel diff, or the whole layer. */
  const recordChange = (before: Uint8ClampedArray, after: Uint8ClampedArray): Recorded => {
    if (before.length !== after.length || (before.length & 3) !== 0) return { kind: "full", before: copy(before) };
    const count = countChangedPixels(before, after);
    if (count == null) return { kind: "full", before: copy(before) };
    if (count === 0) return { kind: "none" };
    if (historyPixelDiffPrefersFull(count, after.length)) return { kind: "full", before: copy(before) };
    const diff = historyPixelDiff("layer", before, after);
    if (!diff) return { kind: "full", before: copy(before) };
    return { kind: "diff", diff };
  };

  const assertDiffRoundTrip = (before: Uint8ClampedArray, after: Uint8ClampedArray): HistoryPixelDiff => {
    const recorded = recordChange(before, after);
    assert.equal(recorded.kind, "diff");
    if (recorded.kind !== "diff") throw new Error("expected a pixel diff");
    const diff = recorded.diff;
    const storedBefore = new Uint8Array(diff.before);
    const storedAfter = new Uint8Array(diff.after);
    const storedCells = new Uint32Array(diff.cells);
    const undo = copy(after);
    assert.equal(applyHistoryPixelDiff(undo, diff, "before"), true);
    assert.deepEqual(undo, before);
    const redoDiff = invertHistoryPixelDiff(diff, after, "after");
    assert.ok(redoDiff);
    const redo = copy(undo);
    assert.equal(applyHistoryPixelDiff(redo, redoDiff, "after"), true);
    assert.deepEqual(redo, after);
    assert.equal(applyHistoryPixelDiff(redo, diff, "before"), true);
    assert.deepEqual(redo, before);
    assert.equal(applyHistoryPixelDiff(redo, redoDiff, "after"), true);
    assert.deepEqual(redo, after);
    assert.deepEqual(diff.before, storedBefore);
    assert.deepEqual(diff.after, storedAfter);
    assert.deepEqual(diff.cells, storedCells);
    assert.deepEqual(redoDiff.before, storedBefore);
    return diff;
  };

  const assertFullRoundTrip = (before: Uint8ClampedArray, after: Uint8ClampedArray) => {
    const recorded = recordChange(before, after);
    assert.equal(recorded.kind, "full");
    if (recorded.kind !== "full") throw new Error("expected a full layer");
    assert.notEqual(recorded.before, before);
    assert.deepEqual(recorded.before, before);
    const undo = copy(after);
    undo.set(recorded.before);
    assert.deepEqual(undo, before);
    const redo = copy(undo);
    redo.set(after);
    assert.deepEqual(redo, after);
    const saved = recorded.before[0] ?? 0;
    recorded.before[0] = saved === 0 ? 1 : 0;
    assert.equal(before[0], saved);
    assert.equal(undo[0], saved);
  };

  it("undoes and redoes a small flood without touching other pixels", () => {
    const size = 8;
    const before = createPixels(size);
    fillBlock(before, size, 1, 1, 2, 2, { r: 200, g: 0, b: 0, a: 255 });
    put(before, size, 0, 0, { r: 9, g: 8, b: 7, a: 0 });
    put(before, size, 5, 5, { r: 0, g: 180, b: 0, a: 255 });
    const after = copy(before);
    assert.equal(floodRgb(after, size, 1, 1, { r: 0, g: 0, b: 220, a: 255 }, null), 4);
    const diff = assertDiffRoundTrip(before, after);
    assert.deepEqual([...diff.cells].sort((a, b) => a - b), [1 * size + 1, 1 * size + 2, 2 * size + 1, 2 * size + 2]);
    assert.deepEqual(readPixel(after, size, 0, 0), { r: 9, g: 8, b: 7, a: 0 });
    assert.deepEqual(readPixel(after, size, 5, 5), { r: 0, g: 180, b: 0, a: 255 });
  });

  it("undoes and redoes a wide flood as a pixel diff and keeps partial alpha", () => {
    const size = 32;
    const before = createPixels(size);
    fillBlock(before, size, 2, 3, 12, 12, { r: 10, g: 20, b: 30, a: 180 });
    put(before, size, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    const after = copy(before);
    assert.equal(floodRgb(after, size, 2, 3, { r: 40, g: 50, b: 60, a: 255 }, null), 144);
    const diff = assertDiffRoundTrip(before, after);
    assert.equal(diff.cells.length, 144);
    assert.equal(historyPixelDiffPrefersFull(144, before.length), false);
    assert.equal(historyPixelDiffSize(diff), 144 * 12);
    assert.deepEqual(readPixel(after, size, 2, 3), { r: 40, g: 50, b: 60, a: 180 });
    assert.deepEqual(readPixel(after, size, 0, 0), { r: 1, g: 2, b: 3, a: 255 });
    assert.equal(readPixel(after, size, 1, 3).a, 0);
  });

  it("does not record a flood that changes nothing", () => {
    const size = 6;
    const before = createPixels(size);
    fillBlock(before, size, 1, 1, 2, 2, { r: 4, g: 5, b: 6, a: 255 });
    put(before, size, 0, 0, { r: 9, g: 8, b: 7, a: 0 });
    const after = copy(before);
    assert.equal(floodRgb(after, size, 1, 1, { r: 4, g: 5, b: 6, a: 255 }, null), 0);
    assert.equal(floodRgb(after, size, 0, 0, { r: 1, g: 1, b: 1, a: 0 }, null), 0);
    assert.equal(floodAlpha(after, size, 0, 0, 128, null), 0);
    assert.deepEqual(after, before);
    assert.equal(recordChange(before, after).kind, "none");
    assert.equal(historyPixelDiff("layer", before, after), null);
  });

  it("fills only the selected side of a connected region", () => {
    const size = 6;
    const before = createPixels(size);
    fillBlock(before, size, 0, 0, 4, 1, { r: 5, g: 5, b: 5, a: 255 });
    const selection = { kind: "rect" as const, rect: { x: 0, y: 0, w: 2, h: 1 } };
    const after = copy(before);
    assert.equal(floodRgb(after, size, 0, 0, { r: 9, g: 0, b: 0, a: 255 }, selection), 2);
    assert.deepEqual(readPixel(after, size, 2, 0), { r: 5, g: 5, b: 5, a: 255 });
    const diff = assertDiffRoundTrip(before, after);
    assert.deepEqual([...diff.cells].sort((a, b) => a - b), [0, 1]);
  });

  it("restores RGB stored on a clear cell and the color a clear flood removed", () => {
    const size = 4;
    const before = createPixels(size);
    put(before, size, 1, 1, { r: 9, g: 8, b: 7, a: 0 });
    put(before, size, 2, 2, { r: 1, g: 1, b: 1, a: 255 });
    const painted = copy(before);
    assert.equal(floodRgb(painted, size, 1, 1, { r: 3, g: 4, b: 5, a: 255 }, null), 1);
    assert.deepEqual(readPixel(painted, size, 1, 1), { r: 3, g: 4, b: 5, a: 255 });
    assert.deepEqual(readPixel(painted, size, 2, 2), { r: 1, g: 1, b: 1, a: 255 });
    const paintedDiff = assertDiffRoundTrip(before, painted);
    assert.deepEqual([...paintedDiff.before], [9, 8, 7, 0]);

    const colored = createPixels(size);
    put(colored, size, 1, 1, { r: 9, g: 8, b: 7, a: 120 });
    put(colored, size, 0, 0, { r: 4, g: 0, b: 0, a: 0 });
    const cleared = copy(colored);
    assert.equal(floodRgb(cleared, size, 1, 1, { r: 0, g: 0, b: 0, a: 0 }, null), 1);
    assert.deepEqual(readPixel(cleared, size, 1, 1), PIXEL_CLEAR);
    assert.deepEqual(readPixel(cleared, size, 0, 0), { r: 4, g: 0, b: 0, a: 0 });
    const clearDiff = assertDiffRoundTrip(colored, cleared);
    assert.deepEqual([...clearDiff.before], [9, 8, 7, 120]);
    assert.deepEqual([...clearDiff.after], [0, 0, 0, 0]);
  });

  it("undoes and redoes a color replace and keeps each alpha", () => {
    const size = 8;
    const before = createPixels(size);
    put(before, size, 1, 1, { r: 9, g: 0, b: 0, a: 255 });
    put(before, size, 2, 3, { r: 9, g: 0, b: 0, a: 80 });
    put(before, size, 4, 4, { r: 0, g: 9, b: 0, a: 255 });
    put(before, size, 5, 5, { r: 9, g: 0, b: 0, a: 0 });
    const after = copy(before);
    assert.equal(replaceRgb(after, size, 1, 1, { r: 0, g: 0, b: 9 }, null), 2);
    const diff = assertDiffRoundTrip(before, after);
    assert.equal(diff.cells.length, 2);
    assert.deepEqual(readPixel(after, size, 2, 3), { r: 0, g: 0, b: 9, a: 80 });
    assert.deepEqual(readPixel(after, size, 4, 4), { r: 0, g: 9, b: 0, a: 255 });
    assert.deepEqual(readPixel(after, size, 5, 5), { r: 9, g: 0, b: 0, a: 0 });
  });

  it("replaces only inside the selection", () => {
    const size = 6;
    const before = createPixels(size);
    put(before, size, 0, 0, { r: 9, g: 0, b: 0, a: 200 });
    put(before, size, 2, 2, { r: 9, g: 0, b: 0, a: 255 });
    const selection = { kind: "rect" as const, rect: { x: 1, y: 1, w: 3, h: 3 } };
    const after = copy(before);
    assert.equal(replaceRgb(after, size, 2, 2, { r: 1, g: 2, b: 3 }, selection), 1);
    assert.deepEqual(readPixel(after, size, 0, 0), { r: 9, g: 0, b: 0, a: 200 });
    const diff = assertDiffRoundTrip(before, after);
    assert.deepEqual([...diff.cells], [2 * size + 2]);
  });

  it("does not record a replace with no target", () => {
    const size = 4;
    const before = createPixels(size);
    put(before, size, 1, 1, { r: 9, g: 0, b: 0, a: 255 });
    put(before, size, 0, 0, { r: 9, g: 0, b: 0, a: 0 });
    const same = copy(before);
    assert.equal(replaceRgb(same, size, 1, 1, { r: 9, g: 0, b: 0 }, null), 0);
    const clear = copy(before);
    assert.equal(replaceRgb(clear, size, 0, 0, { r: 1, g: 2, b: 3 }, null), 0);
    const miss = copy(before);
    assert.equal(replaceRgb(miss, size, 1, 1, { r: 1, g: 2, b: 3 }, { kind: "rect", rect: { x: 2, y: 2, w: 1, h: 1 } }), 0);
    assert.deepEqual(same, before);
    assert.deepEqual(clear, before);
    assert.deepEqual(miss, before);
    assert.equal(recordChange(before, same).kind, "none");
    assert.equal(recordChange(before, clear).kind, "none");
    assert.equal(recordChange(before, miss).kind, "none");
  });

  it("undoes a selection fill and leaves pixels outside it alone", () => {
    const size = 8;
    const before = createPixels(size);
    put(before, size, 1, 1, { r: 1, g: 2, b: 3, a: 255 });
    put(before, size, 2, 1, { r: 4, g: 5, b: 6, a: 90 });
    put(before, size, 3, 1, { r: 7, g: 8, b: 9, a: 0 });
    put(before, size, 1, 2, { r: 8, g: 7, b: 6, a: 255 });
    const selection = { kind: "rect" as const, rect: { x: 1, y: 1, w: 3, h: 1 } };
    const after = copy(before);
    fillSelection(after, size, selection, { r: 20, g: 30, b: 40, a: 255 }, "rgba");
    assert.deepEqual(readPixel(after, size, 1, 1), { r: 20, g: 30, b: 40, a: 255 });
    assert.deepEqual(readPixel(after, size, 2, 1), { r: 20, g: 30, b: 40, a: 90 });
    assert.deepEqual(readPixel(after, size, 3, 1), { r: 20, g: 30, b: 40, a: 255 });
    assert.deepEqual(readPixel(after, size, 1, 2), { r: 8, g: 7, b: 6, a: 255 });
    const diff = assertDiffRoundTrip(before, after);
    assert.equal(diff.cells.length, 3);
    assert.equal([...diff.cells].includes(2 * size + 1), false);
    const clearIndex = [...diff.cells].indexOf(1 * size + 3);
    assert.ok(clearIndex >= 0);
    assert.deepEqual([...diff.before.slice(clearIndex * 4, clearIndex * 4 + 4)], [7, 8, 9, 0]);
    const same = copy(after);
    fillSelection(same, size, selection, { r: 20, g: 30, b: 40, a: 255 }, "rgba");
    assert.deepEqual(same, after);
    assert.equal(recordChange(after, same).kind, "none");
  });

  it("restores RGB left on a clear pixel after a transparent selection fill", () => {
    const size = 4;
    const before = createPixels(size);
    put(before, size, 0, 0, { r: 9, g: 8, b: 7, a: 0 });
    put(before, size, 1, 0, { r: 1, g: 2, b: 3, a: 255 });
    put(before, size, 2, 0, { r: 0, g: 0, b: 0, a: 0 });
    put(before, size, 3, 0, { r: 4, g: 4, b: 4, a: 40 });
    const selection = { kind: "rect" as const, rect: { x: 0, y: 0, w: 3, h: 1 } };
    const after = copy(before);
    fillSelection(after, size, selection, PIXEL_CLEAR, "rgba");
    assert.deepEqual(readPixel(after, size, 0, 0), PIXEL_CLEAR);
    assert.deepEqual(readPixel(after, size, 1, 0), PIXEL_CLEAR);
    assert.deepEqual(readPixel(after, size, 2, 0), PIXEL_CLEAR);
    assert.deepEqual(readPixel(after, size, 3, 0), { r: 4, g: 4, b: 4, a: 40 });
    const diff = assertDiffRoundTrip(before, after);
    assert.equal(diff.cells.length, 2);
    assert.equal([...diff.cells].includes(2), false);
  });

  it("does not paint mask holes in a selection fill", () => {
    const size = 3;
    const before = createPixels(size);
    for (let index = 0; index < size * size; index += 1) put(before, size, index % size, Math.floor(index / size), { r: 1, g: 1, b: 1, a: 255 });
    const mask = new Uint8Array(size * size);
    mask[0] = 1;
    mask[4] = 1;
    const after = copy(before);
    fillSelection(after, size, { kind: "lasso", mask, bounds: { x: 0, y: 0, w: 2, h: 2 } }, { r: 8, g: 0, b: 0, a: 255 }, "rgba");
    const diff = assertDiffRoundTrip(before, after);
    assert.deepEqual([...diff.cells].sort((a, b) => a - b), [0, 4]);
    assert.equal(readPixel(after, size, 1, 0).r, 1);
  });

  it("restores alpha-only fills and keeps RGB", () => {
    const size = 5;
    const before = createPixels(size);
    fillBlock(before, size, 0, 0, 3, 1, { r: 11, g: 22, b: 33, a: 255 });
    put(before, size, 3, 0, { r: 1, g: 2, b: 3, a: 0 });
    const afterFlood = copy(before);
    assert.equal(floodAlpha(afterFlood, size, 0, 0, 64, null), 3);
    assert.deepEqual(readPixel(afterFlood, size, 1, 0), { r: 11, g: 22, b: 33, a: 64 });
    assert.deepEqual(readPixel(afterFlood, size, 3, 0), { r: 1, g: 2, b: 3, a: 0 });
    const floodDiff = assertDiffRoundTrip(before, afterFlood);
    assert.equal(floodDiff.cells.length, 3);

    const selection = { kind: "rect" as const, rect: { x: 0, y: 0, w: 2, h: 1 } };
    const afterSel = copy(before);
    fillSelection(afterSel, size, selection, { r: 0, g: 0, b: 0, a: 30 }, "alpha");
    assert.deepEqual(readPixel(afterSel, size, 0, 0), { r: 11, g: 22, b: 33, a: 30 });
    assert.deepEqual(readPixel(afterSel, size, 1, 0), { r: 11, g: 22, b: 33, a: 30 });
    assert.deepEqual(readPixel(afterSel, size, 2, 0), { r: 11, g: 22, b: 33, a: 255 });
    const selDiff = assertDiffRoundTrip(before, afterSel);
    assert.equal(selDiff.cells.length, 2);
    const same = copy(afterSel);
    fillSelection(same, size, selection, { r: 0, g: 0, b: 0, a: 30 }, "alpha");
    assert.equal(recordChange(afterSel, same).kind, "none");
  });

  it("stores the whole layer when a fill diff would be at least as large", () => {
    const size = 16;
    const before = createPixels(size);
    fillBlock(before, size, 0, 0, size, size, { r: 2, g: 3, b: 4, a: 255 });
    const after = copy(before);
    const painted = floodRgb(after, size, 0, 0, { r: 9, g: 8, b: 7, a: 255 }, null);
    assert.equal(painted, size * size);
    assert.equal(historyPixelDiffPrefersFull(painted, before.length), true);
    assertFullRoundTrip(before, after);
    const small = copy(before);
    assert.equal(floodRgb(small, size, 0, 0, { r: 9, g: 8, b: 7, a: 255 }, { kind: "rect", rect: { x: 0, y: 0, w: 2, h: 2 } }), 4);
    assert.equal(recordChange(before, small).kind, "diff");
  });

  it("repeats undo and redo, and a new edit drops redo", () => {
    const size = 8;
    let current = createPixels(size);
    fillBlock(current, size, 0, 0, 2, 2, { r: 10, g: 0, b: 0, a: 200 });
    put(current, size, 5, 5, { r: 3, g: 3, b: 3, a: 255 });
    type Entry =
      | { kind: "diff"; diff: HistoryPixelDiff; side: "before" | "after" }
      | { kind: "full"; before: Uint8ClampedArray; after: Uint8ClampedArray; side: "before" | "after" };
    const undo: Entry[] = [];
    const redo: Entry[] = [];
    const checkpoints = [copy(current)];
    const commit = (next: Uint8ClampedArray) => {
      const recorded = recordChange(current, next);
      if (recorded.kind === "none") return false;
      if (recorded.kind === "diff") undo.push({ kind: "diff", diff: recorded.diff, side: "before" });
      else undo.push({ kind: "full", before: recorded.before, after: copy(next), side: "before" });
      if (undo.length > PIXEL_HISTORY_LIMIT) undo.shift();
      redo.length = 0;
      current = copy(next);
      checkpoints.push(copy(current));
      return true;
    };
    const applyEntry = (entry: Entry) => {
      if (entry.kind === "diff") {
        assert.equal(applyHistoryPixelDiff(current, entry.diff, entry.side), true);
        return;
      }
      current.set(entry.side === "before" ? entry.before : entry.after);
    };
    const invertEntry = (entry: Entry): Entry => {
      if (entry.kind === "diff") {
        const refresh = entry.side === "before" ? "after" : "before";
        const inverted = invertHistoryPixelDiff(entry.diff, current, refresh);
        assert.ok(inverted);
        return { kind: "diff", diff: inverted, side: refresh };
      }
      return {
        kind: "full",
        before: entry.side === "after" ? copy(current) : copy(entry.before),
        after: entry.side === "before" ? copy(current) : copy(entry.after),
        side: entry.side === "before" ? "after" : "before",
      };
    };
    const stepUndo = () => {
      const entry = undo.pop();
      assert.ok(entry);
      const inverted = invertEntry(entry);
      applyEntry(entry);
      redo.push(inverted);
    };
    const stepRedo = () => {
      const entry = redo.pop();
      assert.ok(entry);
      const inverted = invertEntry(entry);
      applyEntry(entry);
      undo.push(inverted);
    };

    const flood = copy(current);
    assert.equal(floodRgb(flood, size, 0, 0, { r: 0, g: 0, b: 30, a: 255 }, null), 4);
    assert.equal(commit(flood), true);
    const first = undo[0];
    assert.equal(first?.kind, "diff");
    if (first?.kind !== "diff") return;
    const frozenBefore = new Uint8Array(first.diff.before);
    const frozenAfter = new Uint8Array(first.diff.after);

    const replaced = copy(current);
    assert.equal(replaceRgb(replaced, size, 0, 0, { r: 0, g: 40, b: 0 }, null), 4);
    assert.equal(commit(replaced), true);
    const selected = copy(current);
    fillSelection(selected, size, { kind: "rect", rect: { x: 5, y: 5, w: 1, h: 1 } }, { r: 7, g: 8, b: 9, a: 255 }, "rgba");
    assert.equal(commit(selected), true);
    const wide = copy(current);
    fillSelection(wide, size, { kind: "rect", rect: { x: 0, y: 0, w: size, h: size } }, { r: 50, g: 60, b: 70, a: 255 }, "rgba");
    assert.equal(recordChange(current, wide).kind, "full");
    assert.equal(commit(wide), true);

    const drawn = copy(current);
    for (let index = checkpoints.length - 1; index >= 1; index -= 1) {
      stepUndo();
      assert.deepEqual(current, checkpoints[index - 1]);
    }
    for (let index = 1; index < checkpoints.length; index += 1) {
      stepRedo();
      assert.deepEqual(current, checkpoints[index]);
    }
    assert.deepEqual(current, drawn);
    stepUndo();
    stepRedo();
    assert.deepEqual(current, drawn);
    stepUndo();
    const keptRedo = redo.length;
    const noop = copy(current);
    assert.equal(floodRgb(noop, size, 0, 0, { r: 0, g: 40, b: 0, a: 255 }, null), 0);
    assert.equal(commit(noop), false);
    assert.equal(redo.length, keptRedo);
    const again = copy(current);
    fillSelection(again, size, { kind: "rect", rect: { x: 6, y: 6, w: 1, h: 1 } }, { r: 1, g: 0, b: 0, a: 255 }, "rgba");
    assert.equal(commit(again), true);
    assert.equal(redo.length, 0);
    assert.deepEqual(current, again);
    assert.deepEqual(first.diff.before, frozenBefore);
    assert.deepEqual(first.diff.after, frozenAfter);
  });

  it("measures fill diff bytes for 1, 10, 100, and 1000 changed pixels", () => {
    const width = 64;
    const samples = [
      { count: 1, w: 1, h: 1 },
      { count: 10, w: 10, h: 1 },
      { count: 100, w: 10, h: 10 },
      { count: 1000, w: 40, h: 25 },
    ];
    for (const sample of samples) {
      const before = createPixels(width);
      fillBlock(before, width, 0, 0, sample.w, sample.h, { r: 1, g: 0, b: 0, a: sample.count === 10 ? 40 : 255 });
      const after = copy(before);
      assert.equal(floodRgb(after, width, 0, 0, { r: 0, g: 2, b: 3, a: 255 }, null), sample.count);
      const diff = historyPixelDiff("layer", before, after);
      assert.ok(diff);
      assert.equal(diff.cells.length, sample.count);
      assert.equal(diff.cells.byteLength, sample.count * 4);
      assert.equal(diff.before.byteLength, sample.count * 4);
      assert.equal(diff.after.byteLength, sample.count * 4);
      assert.equal(historyPixelDiffSize(diff), sample.count * 12);
      if (sample.count === 10) assert.equal(readPixel(after, width, 0, 0).a, 40);
    }
  });

  it("uses the full layer once a fill diff is at least as large as the canvas", () => {
    const cases = [
      { side: 128, keep: 5461, full: 5462 },
      { side: 256, keep: 21845, full: 21846 },
      { side: 512, keep: 87381, full: 87382 },
      { side: 1024, keep: 349525, full: 349526 },
    ];
    for (const item of cases) {
      const layer = item.side * item.side * 4;
      assert.equal(historyPixelDiffBytes(item.keep) < layer, true);
      assert.equal(historyPixelDiffBytes(item.full) >= layer, true);
      assert.equal(historyPixelDiffPrefersFull(item.keep, layer), false);
      assert.equal(historyPixelDiffPrefersFull(item.full, layer), true);
      assert.equal(historyPixelDiffPrefersFull(item.side * item.side, layer), true);
    }
  });
});

describe("overview raster", () => {
  const sizeOf = (width: number, height: number) => {
    const raster = overviewRasterSize(width, height);
    return { width: raster.width, height: raster.height };
  };

  it("keeps small canvases and caps the long side at 256", () => {
    assert.deepEqual(sizeOf(128, 128), { width: 128, height: 128 });
    assert.deepEqual(sizeOf(100, 50), { width: 100, height: 50 });
    assert.deepEqual(sizeOf(256, 256), { width: 256, height: 256 });
    assert.deepEqual(sizeOf(512, 512), { width: 256, height: 256 });
    assert.deepEqual(sizeOf(1024, 1024), { width: 256, height: 256 });
    assert.deepEqual(sizeOf(2048, 2048), { width: 256, height: 256 });
    assert.deepEqual(sizeOf(256, 512), { width: 128, height: 256 });
    assert.deepEqual(sizeOf(512, 256), { width: 256, height: 128 });
    assert.deepEqual(sizeOf(2048, 1024), { width: 256, height: 128 });
    assert.deepEqual(sizeOf(300, 100), { width: 256, height: 85 });
    for (const side of [128, 256, 512, 1024, 2048]) {
      const raster = overviewRasterSize(side, side);
      assert.equal(raster.scale <= 1, true);
      assert.equal(Math.max(raster.width, raster.height) <= 256, true);
    }
  });

  it("maps one logical cell onto the overview pixels that cover it", () => {
    assert.deepEqual(overviewDirtyRect({ x: 3, y: 4, w: 2, h: 1 }, 128, 128, 128, 128), { x: 3, y: 4, w: 2, h: 1 });
    assert.deepEqual(overviewDirtyRect({ x: 0, y: 0, w: 1, h: 1 }, 2048, 2048, 256, 256), { x: 0, y: 0, w: 1, h: 1 });
    assert.deepEqual(overviewDirtyRect({ x: 8, y: 0, w: 1, h: 1 }, 2048, 2048, 256, 256), { x: 1, y: 0, w: 1, h: 1 });
    assert.deepEqual(overviewDirtyRect({ x: 7, y: 15, w: 1, h: 1 }, 2048, 2048, 256, 256), { x: 0, y: 1, w: 1, h: 1 });
    assert.equal(overviewDirtyRect({ x: 0, y: 0, w: 0, h: 1 }, 64, 64, 64, 64), null);
  });

  it("reads the whole logical block behind an overview pixel", () => {
    assert.deepEqual(overviewSourceRect({ x: 1, y: 0, w: 1, h: 1 }, 2048, 2048, 256, 256), { x: 8, y: 0, w: 8, h: 8 });
    assert.deepEqual(overviewSourceRect({ x: 0, y: 0, w: 2, h: 1 }, 512, 256, 256, 128), { x: 0, y: 0, w: 4, h: 2 });
    assert.deepEqual(overviewSourceRect({ x: 4, y: 5, w: 1, h: 2 }, 32, 32, 32, 32), { x: 4, y: 5, w: 1, h: 2 });
    const sample = overviewSampleCell(1, 0, 2048, 2048, 256, 256);
    assert.deepEqual(sample, { x: 12, y: 4 });
    const block = overviewSourceRect({ x: 1, y: 0, w: 1, h: 1 }, 2048, 2048, 256, 256);
    assert.ok(block);
    assert.ok(sample);
    assert.equal(sample.x >= block.x && sample.x < block.x + block.w, true);
    assert.equal(sample.y >= block.y && sample.y < block.y + block.h, true);
  });

  it("copies a fitting canvas and samples the center of each coarser cell", () => {
    const small = createPixels(2);
    writePixel(small, 2, 1, 0, { r: 9, g: 8, b: 7, a: 255 });
    const same = scaleOverviewPixels(small, 2, 2);
    assert.ok(same);
    assert.deepEqual(same, small);
    assert.notEqual(same, small);

    const logical = createPixels(4);
    writePixel(logical, 4, 1, 1, { r: 20, g: 30, b: 40, a: 200 });
    writePixel(logical, 4, 0, 0, { r: 1, g: 2, b: 3, a: 255 });
    const scaled = sampleOverviewBlock(logical, { x: 0, y: 0, w: 4, h: 4 }, 4, 4, { x: 0, y: 0, w: 2, h: 2 }, 2, 2);
    assert.ok(scaled);
    assert.equal(scaled.length, 2 * 2 * 4);
    assert.deepEqual([...scaled.subarray(0, 4)], [20, 30, 40, 200]);
    assert.deepEqual([...scaled.subarray(4, 8)], [0, 0, 0, 0]);

    const source = overviewSourceRect({ x: 0, y: 0, w: 1, h: 1 }, 4, 4, 2, 2);
    assert.deepEqual(source, { x: 0, y: 0, w: 2, h: 2 });
    const block = new Uint8ClampedArray(2 * 2 * 4);
    for (let y = 0; y < 2; y += 1) block.set(logical.subarray(y * 16, y * 16 + 8), y * 8);
    const part = sampleOverviewBlock(block, source ?? { x: 0, y: 0, w: 2, h: 2 }, 4, 4, { x: 0, y: 0, w: 1, h: 1 }, 2, 2);
    assert.ok(part);
    assert.deepEqual([...part], [20, 30, 40, 200]);
    const cornerOnly = new Uint8ClampedArray(block);
    cornerOnly.fill(0);
    cornerOnly.set([1, 2, 3, 255], 0);
    const missed = sampleOverviewBlock(cornerOnly, { x: 0, y: 0, w: 2, h: 2 }, 4, 4, { x: 0, y: 0, w: 1, h: 1 }, 2, 2);
    assert.ok(missed);
    assert.deepEqual([...missed], [0, 0, 0, 0]);
    block[0] = 9;
    assert.equal(part[0], 20);
  });

  it("reuses one buffer per canvas until the size changes", () => {
    const make = () => {
      let created = 0;
      let current: { width: number; height: number } | null = null;
      const paint = (width: number, height: number) => {
        const held = reuseSizedBuffer(current, width, height, (nextW, nextH) => {
          created += 1;
          return { width: nextW, height: nextH };
        });
        current = held.buffer;
        return held;
      };
      return { paint, created: () => created, current: () => current };
    };
    const view = make();
    const overview = make();
    for (const side of [128, 128, 256, 256, 512, 512, 1024, 1024, 2048, 2048]) {
      const held = view.paint(side, side);
      assert.equal(held.buffer.width, side);
      assert.equal(held.buffer, view.current());
    }
    assert.equal(view.created(), 5);
    assert.equal(view.paint(2048, 2048).created, false);
    assert.equal(view.paint(2048, 1024).created, true);
    assert.equal(view.created(), 6);
    const firstOverview = overview.paint(256, 256);
    assert.equal(overview.paint(256, 256).created, false);
    assert.equal(overview.paint(256, 256).buffer, firstOverview.buffer);
    assert.notEqual(view.paint(256, 256).buffer, overview.current());
    assert.equal(overview.created(), 1);
    const wide = overviewRasterSize(256, 512);
    const tall = overview.paint(wide.width, wide.height);
    assert.equal(tall.created, true);
    assert.deepEqual(wide, { width: 128, height: 256, scale: 0.5 });
    assert.equal(Math.max(overviewRasterSize(2048, 2048).width, overviewRasterSize(2048, 2048).height) <= 256, true);
  });

  it("overwrites every overview pixel without keeping the previous picture", () => {
    const small = createPixels(8);
    writePixel(small, 8, 1, 1, { r: 4, g: 5, b: 6, a: 255 });
    const target = new Uint8ClampedArray(8 * 8 * 4);
    target.fill(9);
    assert.equal(writeOverviewPixels(small, 8, 8, target), true);
    assert.deepEqual(target, small);
    assert.equal(target.includes(9), false);

    const logicalW = 300;
    const logicalH = 100;
    const src = createPixels(logicalW, logicalH);
    writePixel(src, { width: logicalW, height: logicalH }, 1, 1, { r: 20, g: 30, b: 40, a: 200 });
    const raster = overviewRasterSize(logicalW, logicalH);
    assert.deepEqual({ width: raster.width, height: raster.height }, { width: 256, height: 85 });
    const scaled = new Uint8ClampedArray(raster.width * raster.height * 4);
    scaled.fill(7);
    assert.equal(writeOverviewPixels(src, logicalW, logicalH, scaled), true);
    assert.equal(scaled.includes(7), false);
    const copied = scaleOverviewPixels(src, logicalW, logicalH);
    assert.ok(copied);
    assert.deepEqual(scaled, copied);
    assert.equal(writeOverviewPixels(src, logicalW, logicalH, new Uint8ClampedArray(4)), false);
  });
});

describe("symmetry incremental stroke", () => {
  const axisAt = (x: number, y = 0): { x0: number; y0: number; x1: number; y1: number } => ({ x0: x, y0: y, x1: x, y1: y + 8 });
  const insideOf = (size: number, contains: ((x: number, y: number) => boolean) | null) => (point: { x: number; y: number }) =>
    point.x >= 0 && point.y >= 0 && point.x < size && point.y < size && (!contains || contains(point.x, point.y));

  const paintOne = (data: Uint8ClampedArray, size: number, x: number, y: number, mode: "rgb" | "clear" | "alpha") => {
    if (mode === "clear") writePixel(data, size, x, y, PIXEL_CLEAR);
    else if (mode === "alpha") writeAlpha(data, size, x, y, 128);
    else writeRgb(data, size, x, y, { r: 200, g: 10, b: 10 });
  };

  const replay = (
    steps: { x: number; y: number }[],
    options: {
      size: number;
      axis: { x0: number; y0: number; x1: number; y1: number };
      contains?: ((x: number, y: number) => boolean) | null;
      perfect?: boolean;
      mode?: "rgb" | "clear" | "alpha";
      seed?: Uint8ClampedArray;
    },
  ) => {
    const size = options.size;
    const contains = options.contains ?? null;
    const perfect = options.perfect ?? false;
    const mode = options.mode ?? "rgb";
    const axis = options.axis;
    const seed = options.seed ?? createPixels(size);
    const oldPoints: { x: number; y: number }[] = [];
    const newPoints: { x: number; y: number }[] = [];
    const oldData = new Uint8ClampedArray(seed);
    const fresh = new Uint8ClampedArray(seed);
    const cursor: { mirror: { x: number; y: number } | null } = { mirror: null };
    let cover: { x: number; y: number; w: number; h: number } | null = null;
    let dirty: { x: number; y: number; w: number; h: number } | null = null;
    let oldRestores = 0;
    let newRestores = 0;
    let oldStamps = 0;
    let newStamps = 0;
    let oldReflects = 0;
    let newReflects = 0;
    let oldLines = 0;
    let newLines = 0;
    const vanished: { x: number; y: number }[] = [];
    const accepted = insideOf(size, contains);
    const tally = (points: { x: number; y: number }[]) => {
      let reflects = 0;
      let lines = 0;
      let previous: { x: number; y: number } | null = null;
      for (const point of points) {
        if (!accepted(point)) {
          previous = null;
          continue;
        }
        reflects += 1;
        const mirror = reflectPixel(point.x, point.y, axis);
        if (!mirror) {
          previous = null;
          continue;
        }
        if (previous) lines += 1;
        previous = mirror;
      }
      return { reflects, lines };
    };
    for (const step of steps) {
      if (perfect) notePerfectStep(oldPoints, { x: step.x, y: step.y });
      else {
        const prev = oldPoints[oldPoints.length - 1];
        if (!prev || prev.x !== step.x || prev.y !== step.y) oldPoints.push({ x: step.x, y: step.y });
      }
      oldData.set(seed);
      oldRestores += 1;
      const oldWalk = tally(oldPoints);
      oldReflects += oldWalk.reflects;
      oldLines += oldWalk.lines;
      const oldCells = symmetricStampCells(oldPoints, axis, size, contains);
      oldStamps += oldCells.length;
      for (const cell of oldCells) paintOne(oldData, size, cell.x, cell.y, mode);

      let dropped: { x: number; y: number } | null = null;
      let appended = false;
      if (perfect) {
        const lengthBefore = newPoints.length;
        const beforeCells = symmetricStampCells(newPoints, axis, size, contains);
        dropped = notePerfectStep(newPoints, { x: step.x, y: step.y });
        appended = newPoints.length > lengthBefore;
        if (dropped) {
          dirty = unionPixelRect(dirty, dropped.x, dropped.y, 1, 1, size, size);
          cover = unionPixelRect(cover, dropped.x, dropped.y, 1, 1, size, size);
          const after = new Set(symmetricStampCells(newPoints, axis, size, contains).map((cell) => `${cell.x},${cell.y}`));
          for (const cell of beforeCells) {
            if (!after.has(`${cell.x},${cell.y}`)) vanished.push(cell);
          }
        }
      } else {
        const prev = newPoints[newPoints.length - 1];
        if (!prev || prev.x !== step.x || prev.y !== step.y) {
          newPoints.push({ x: step.x, y: step.y });
          appended = true;
        }
      }
      if (dropped) {
        fresh.set(seed);
        newRestores += 1;
        if (cover) dirty = unionPixelRect(dirty, cover.x, cover.y, cover.w, cover.h, size, size);
        const rebuilt = tally(newPoints);
        newReflects += rebuilt.reflects * 2;
        newLines += rebuilt.lines * 2;
        const cells = symmetricStampCells(newPoints, axis, size, contains);
        newStamps += cells.length;
        for (const cell of cells) {
          paintOne(fresh, size, cell.x, cell.y, mode);
          cover = unionPixelRect(cover, cell.x, cell.y, 1, 1, size, size);
          dirty = unionPixelRect(dirty, cell.x, cell.y, 1, 1, size, size);
        }
        cursor.mirror = symmetryCursorAfter(newPoints, axis, size, contains);
        continue;
      }
      if (!appended) continue;
      const hadMirror = cursor.mirror;
      if (accepted(step)) {
        newReflects += 1;
        if (hadMirror && reflectPixel(step.x, step.y, axis)) newLines += 1;
      }
      const cells = symmetryStepCells(step, cursor, axis, size, contains);
      newStamps += cells.length;
      for (const cell of cells) {
        paintOne(fresh, size, cell.x, cell.y, mode);
        cover = unionPixelRect(cover, cell.x, cell.y, 1, 1, size, size);
        dirty = unionPixelRect(dirty, cell.x, cell.y, 1, 1, size, size);
      }
    }
    return { oldData, fresh, seed, oldRestores, newRestores, oldStamps, newStamps, oldReflects, newReflects, oldLines, newLines, dirty, vanished };
  };

  const covers = (rect: { x: number; y: number; w: number; h: number } | null, x: number, y: number) =>
    rect != null && x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;

  it("keeps the same RGBA when a later stamp repeats a pixel", () => {
    const size = 4;
    const partial = createPixels(size);
    writePixel(partial, size, 1, 1, { r: 1, g: 2, b: 3, a: 90 });
    const once = new Uint8ClampedArray(partial);
    const twice = new Uint8ClampedArray(partial);
    writeRgb(once, size, 1, 1, { r: 200, g: 10, b: 10 });
    writeRgb(twice, size, 1, 1, { r: 200, g: 10, b: 10 });
    writeRgb(twice, size, 1, 1, { r: 200, g: 10, b: 10 });
    assert.deepEqual(twice, once);
    assert.equal(readPixel(once, size, 1, 1).a, 90);
    const clearOnce = createPixels(size);
    writePixel(clearOnce, size, 0, 0, { r: 8, g: 8, b: 8, a: 255 });
    const clearTwice = new Uint8ClampedArray(clearOnce);
    writePixel(clearOnce, size, 0, 0, PIXEL_CLEAR);
    writePixel(clearTwice, size, 0, 0, PIXEL_CLEAR);
    writePixel(clearTwice, size, 0, 0, PIXEL_CLEAR);
    assert.deepEqual(clearTwice, clearOnce);
    const alphaOnce = createPixels(size);
    writePixel(alphaOnce, size, 2, 2, { r: 4, g: 5, b: 6, a: 255 });
    const alphaTwice = new Uint8ClampedArray(alphaOnce);
    assert.equal(writeAlpha(alphaOnce, size, 2, 2, 128), true);
    assert.equal(writeAlpha(alphaTwice, size, 2, 2, 128), true);
    assert.equal(writeAlpha(alphaTwice, size, 2, 2, 128), false);
    assert.deepEqual(alphaTwice, alphaOnce);
  });

  it("matches a full restamp for straight, diagonal, crossing, and repeated points", () => {
    const size = 32;
    const axis = axisAt(15);
    const cases = [
      [{ x: 2, y: 4 }, { x: 3, y: 4 }, { x: 4, y: 4 }],
      Array.from({ length: 24 }, (_, index) => ({ x: 1 + index, y: 8 })),
      [{ x: 4, y: 4 }, { x: 6, y: 7 }, { x: 8, y: 5 }, { x: 11, y: 9 }],
      [{ x: 2, y: 6 }, { x: 8, y: 6 }, { x: 14, y: 6 }, { x: 20, y: 6 }],
      [{ x: 4, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 4 }, { x: 5, y: 4 }],
    ];
    for (const steps of cases) {
      const played = replay(steps, { size, axis });
      assert.deepEqual(played.fresh, played.oldData);
      assert.equal(played.newRestores, 0);
    }
    const edge = replay(
      [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
      { size: 8, axis: axisAt(3) },
    );
    assert.deepEqual(edge.fresh, edge.oldData);
    assert.equal(edge.newRestores, 0);
  });

  it("matches the eraser, partial alpha, and alpha edit without rebuilding the stroke", () => {
    const size = 24;
    const axis = axisAt(11);
    const steps = [
      { x: 2, y: 3 },
      { x: 3, y: 4 },
      { x: 4, y: 4 },
      { x: 5, y: 5 },
      { x: 6, y: 5 },
    ];
    const erasedSeed = createPixels(size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) writePixel(erasedSeed, size, x, y, { r: 20, g: 30, b: 40, a: 255 });
    }
    const erased = replay(steps, { size, axis, mode: "clear", seed: erasedSeed });
    assert.deepEqual(erased.fresh, erased.oldData);
    assert.equal(erased.newRestores, 0);

    const partial = createPixels(size);
    writePixel(partial, size, 2, 3, { r: 9, g: 8, b: 7, a: 90 });
    const mirror = reflectPixel(2, 3, axis);
    assert.ok(mirror);
    writePixel(partial, size, mirror.x, mirror.y, { r: 1, g: 2, b: 3, a: 70 });
    const kept = replay(steps, { size, axis, seed: partial });
    assert.deepEqual(kept.fresh, kept.oldData);
    assert.equal(readPixel(kept.fresh, size, 2, 3).a, 90);
    assert.equal(readPixel(kept.fresh, size, mirror.x, mirror.y).a, 70);

    const alphaSeed = createPixels(size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) writePixel(alphaSeed, size, x, y, { r: 4, g: 5, b: 6, a: 255 });
    }
    const faded = replay(steps, { size, axis, mode: "alpha", seed: alphaSeed });
    assert.deepEqual(faded.fresh, faded.oldData);
    assert.equal(faded.newRestores, 0);
    assert.equal(readPixel(faded.fresh, size, 2, 3).a, 128);
  });

  it("breaks the mirror line on a rejected cell and clips the canvas edge", () => {
    const size = 16;
    const axis = axisAt(7);
    const selected = replay(
      [
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 4, y: 2 },
        { x: 6, y: 2 },
        { x: 7, y: 3 },
      ],
      { size, axis, contains: (x) => x !== 4 && x < 12 },
    );
    assert.deepEqual(selected.fresh, selected.oldData);
    assert.equal(selected.newRestores, 0);
    const edge = replay(
      [
        { x: 0, y: 1 },
        { x: 1, y: 1 },
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 2, y: 0 },
      ],
      { size: 8, axis: axisAt(2) },
    );
    assert.deepEqual(edge.fresh, edge.oldData);
  });

  it("rebuilds only when pixel perfect removes a point, and clears the old mirror", () => {
    const size = 16;
    const axis = axisAt(7);
    const steady = replay(
      [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 3, y: 1 },
        { x: 4, y: 1 },
      ],
      { size, axis, perfect: true },
    );
    assert.deepEqual(steady.fresh, steady.oldData);
    assert.equal(steady.newRestores, 0);
    const jagged = replay(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 4, y: 2 },
      ],
      { size, axis, perfect: true },
    );
    assert.deepEqual(jagged.fresh, jagged.oldData);
    assert.ok(jagged.newRestores > 0);
    const cleared = jagged.vanished.filter((cell) => readPixel(jagged.oldData, size, cell.x, cell.y).a === readPixel(jagged.seed, size, cell.x, cell.y).a && readPixel(jagged.oldData, size, cell.x, cell.y).r === readPixel(jagged.seed, size, cell.x, cell.y).r);
    assert.ok(cleared.length > 0);
    for (const cell of cleared) {
      assert.deepEqual(readPixel(jagged.fresh, size, cell.x, cell.y), readPixel(jagged.seed, size, cell.x, cell.y));
      assert.equal(covers(jagged.dirty, cell.x, cell.y), true);
    }
    const diff = historyPixelDiff("layer", jagged.seed, jagged.fresh);
    assert.ok(diff);
    const oldDiff = historyPixelDiff("layer", jagged.seed, jagged.oldData);
    assert.ok(oldDiff);
    assert.equal(diff.cells.length, oldDiff.cells.length);
    const undone = new Uint8ClampedArray(jagged.fresh);
    assert.equal(applyHistoryPixelDiff(undone, diff, "before"), true);
    assert.deepEqual(undone, jagged.seed);
    const redo = invertHistoryPixelDiff(diff, jagged.fresh, "after");
    assert.ok(redo);
    const redone = new Uint8ClampedArray(undone);
    assert.equal(applyHistoryPixelDiff(redone, redo, "after"), true);
    assert.deepEqual(redone, jagged.fresh);
  });

  it("does not restore the whole layer on a long plain symmetry stroke", () => {
    const size = 96;
    const steps = Array.from({ length: 80 }, (_, index) => ({ x: 2 + index, y: 10 }));
    const played = replay(steps, { size, axis: axisAt(90, 0) });
    assert.deepEqual(played.fresh, played.oldData);
    assert.equal(played.newRestores, 0);
    assert.equal(played.oldRestores, 80);
    assert.equal(played.newReflects, 80);
    assert.equal(played.newLines, 79);
    assert.equal(played.oldReflects, (80 * 81) / 2);
    assert.equal(played.newStamps < played.oldStamps, true);
  });
});

describe("fill and replace edits", () => {
  const blue = { r: 0, g: 0, b: 220, a: 255 };
  const sameDiff = (before: Uint8ClampedArray, after: Uint8ClampedArray, log: ReturnType<typeof createPixelEditLog>) => {
    const scanned = historyPixelDiff("layer", before, after);
    const direct = historyPixelDiffFromLog("layer", log);
    if (!scanned) {
      assert.equal(direct, null);
      assert.equal(log.count, 0);
      return;
    }
    assert.ok(direct);
    assert.deepEqual(direct.cells, scanned.cells);
    assert.deepEqual(direct.before, scanned.before);
    assert.deepEqual(direct.after, scanned.after);
    const undone = new Uint8ClampedArray(after);
    assert.equal(applyHistoryPixelDiff(undone, direct, "before"), true);
    assert.deepEqual(undone, before);
    const redo = invertHistoryPixelDiff(direct, after, "after");
    assert.ok(redo);
    const redone = new Uint8ClampedArray(undone);
    assert.equal(applyHistoryPixelDiff(redone, redo, "after"), true);
    assert.deepEqual(redone, after);
  };

  it("limits the seen array and the replace scan to the selection box", () => {
    assert.equal(editScanLength(2048, 2048, null), 2048 * 2048);
    const box = { kind: "rect" as const, rect: { x: 10, y: 20, w: 100, h: 100 } };
    assert.equal(editScanLength(2048, 2048, box), 100 * 100);
    assert.equal(editScanLength(2048, 2048, { kind: "rect", rect: { x: 0, y: 0, w: 2048, h: 2048 } }), 2048 * 2048);
    const lassoMask = new Uint8Array(2048 * 2048);
    lassoMask[30 * 2048 + 40] = 1;
    assert.equal(editScanLength(2048, 2048, { kind: "lasso", mask: lassoMask, bounds: { x: 40, y: 30, w: 100, h: 100 } }), 100 * 100);
  });

  it("records only the flooded cells, including alpha, clear RGB, and selection holes", () => {
    const size = 8;
    const seed = createPixels(size);
    writePixel(seed, size, 0, 0, { r: 1, g: 2, b: 3, a: 0 });
    writePixel(seed, size, 1, 1, { r: 9, g: 9, b: 9, a: 0 });
    writePixel(seed, size, 2, 0, { r: 1, g: 2, b: 3, a: 80 });
    writePixel(seed, size, 3, 0, { r: 1, g: 2, b: 3, a: 80 });
    writePixel(seed, size, 4, 4, { r: 4, g: 5, b: 6, a: 255 });
    const one = new Uint8ClampedArray(seed);
    const oneLog = createPixelEditLog();
    assert.equal(floodRgb(one, size, 4, 4, blue, null, oneLog), 1);
    assert.equal(oneLog.count, 1);
    sameDiff(seed, one, oneLog);
    assert.equal(readPixel(one, size, 4, 4).a, 255);

    const partial = new Uint8ClampedArray(seed);
    const partialLog = createPixelEditLog();
    assert.equal(floodRgb(partial, size, 2, 0, { r: 7, g: 8, b: 9, a: 255 }, null, partialLog), 2);
    assert.equal(readPixel(partial, size, 2, 0).a, 80);
    assert.equal(readPixel(partial, size, 3, 0).a, 80);
    assert.deepEqual(readPixel(partial, size, 1, 1), { r: 9, g: 9, b: 9, a: 0 });
    sameDiff(seed, partial, partialLog);

    const clear = new Uint8ClampedArray(seed);
    const clearLog = createPixelEditLog();
    assert.equal(floodRgb(clear, size, 4, 4, { r: 0, g: 0, b: 0, a: 0 }, null, clearLog), 1);
    assert.deepEqual(readPixel(clear, size, 4, 4), PIXEL_CLEAR);
    sameDiff(seed, clear, clearLog);
    const clearMiss = createPixelEditLog();
    assert.equal(floodRgb(new Uint8ClampedArray(seed), size, 0, 0, { r: 0, g: 0, b: 0, a: 0 }, null, clearMiss), 0);
    assert.equal(clearMiss.count, 0);
    const clearRegion = new Uint8ClampedArray(seed);
    const clearRegionLog = createPixelEditLog();
    assert.equal(floodRgb(clearRegion, size, 0, 0, blue, null, clearRegionLog), 1);
    assert.deepEqual(readPixel(clearRegion, size, 0, 0), { r: 0, g: 0, b: 220, a: 255 });
    assert.deepEqual(readPixel(clearRegion, size, 1, 1), { r: 9, g: 9, b: 9, a: 0 });
    sameDiff(seed, clearRegion, clearRegionLog);

    const none = createPixelEditLog();
    assert.equal(floodRgb(new Uint8ClampedArray(one), size, 4, 4, blue, null, none), 0);
    assert.equal(none.count, 0);

    const alphaSeed = createPixels(size);
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 2; x += 1) writePixel(alphaSeed, size, x, y, { r: 3, g: 4, b: 5, a: 200 });
    }
    const faded = new Uint8ClampedArray(alphaSeed);
    const fadeLog = createPixelEditLog();
    assert.equal(floodAlpha(faded, size, 0, 0, 64, null, fadeLog), 4);
    assert.equal(readPixel(faded, size, 1, 1).r, 3);
    assert.equal(readPixel(faded, size, 1, 1).a, 64);
    sameDiff(alphaSeed, faded, fadeLog);

    const mask = new Uint8Array(size * size);
    mask[1] = 1;
    mask[size + 1] = 1;
    const lasso = { kind: "lasso" as const, mask, bounds: { x: 0, y: 0, w: 3, h: 2 } };
    const blocked = createPixels(size);
    for (let x = 0; x < 3; x += 1) writePixel(blocked, size, x, 0, { r: 8, g: 0, b: 0, a: 255 });
    writePixel(blocked, size, 1, 1, { r: 8, g: 0, b: 0, a: 255 });
    const clipped = new Uint8ClampedArray(blocked);
    const clipLog = createPixelEditLog();
    assert.equal(floodRgb(clipped, size, 1, 0, blue, lasso, clipLog), 2);
    assert.deepEqual(readPixel(clipped, size, 0, 0), { r: 8, g: 0, b: 0, a: 255 });
    assert.deepEqual(readPixel(clipped, size, 1, 0), blue);
    assert.deepEqual(readPixel(clipped, size, 1, 1), blue);
    assert.deepEqual(readPixel(clipped, size, 2, 0), { r: 8, g: 0, b: 0, a: 255 });
    sameDiff(blocked, clipped, clipLog);

    const edge = createPixels(size);
    writePixel(edge, size, 0, 0, { r: 1, g: 0, b: 0, a: 255 });
    writePixel(edge, size, size - 1, size - 1, { r: 1, g: 0, b: 0, a: 255 });
    const edgeLog = createPixelEditLog();
    assert.equal(floodRgb(edge, size, 0, 0, blue, null, edgeLog), 1);
    assert.deepEqual(readPixel(edge, size, size - 1, size - 1), { r: 1, g: 0, b: 0, a: 255 });
    assert.equal(edgeLog.count, 1);
    const diagonal = createPixels(size);
    writePixel(diagonal, size, 0, 1, { r: 5, g: 5, b: 5, a: 255 });
    writePixel(diagonal, size, 1, 0, { r: 5, g: 5, b: 5, a: 255 });
    const diagonalLog = createPixelEditLog();
    assert.equal(floodRgb(diagonal, size, 0, 1, blue, null, diagonalLog), 1);
    assert.deepEqual(readPixel(diagonal, size, 1, 0), { r: 5, g: 5, b: 5, a: 255 });
    assert.equal(diagonalLog.count, 1);
  });

  it("records a color replace without a full-buffer copy and skips holes", () => {
    const size = 6;
    const seed = createPixels(size);
    writePixel(seed, size, 0, 0, { r: 4, g: 0, b: 0, a: 255 });
    writePixel(seed, size, 2, 1, { r: 4, g: 0, b: 0, a: 90 });
    writePixel(seed, size, 3, 1, { r: 4, g: 0, b: 0, a: 0 });
    writePixel(seed, size, 4, 1, { r: 1, g: 1, b: 1, a: 255 });
    const changed = new Uint8ClampedArray(seed);
    const log = createPixelEditLog();
    assert.equal(replaceRgb(changed, size, 0, 0, { r: 9, g: 8, b: 7 }, null, log), 2);
    assert.equal(readPixel(changed, size, 2, 1).a, 90);
    assert.deepEqual(readPixel(changed, size, 3, 1), { r: 4, g: 0, b: 0, a: 0 });
    sameDiff(seed, changed, log);

    const untouched = createPixelEditLog();
    assert.equal(replaceRgb(new Uint8ClampedArray(seed), size, 3, 1, { r: 9, g: 8, b: 7 }, null, untouched), 0);
    assert.equal(untouched.count, 0);
    assert.equal(replaceRgb(new Uint8ClampedArray(seed), size, 0, 0, { r: 4, g: 0, b: 0 }, null, untouched), 0);
    assert.equal(untouched.count, 0);
    const absent = createPixelEditLog();
    assert.equal(replaceRgb(new Uint8ClampedArray(changed), size, 4, 1, { r: 9, g: 8, b: 7 }, { kind: "rect", rect: { x: 5, y: 5, w: 1, h: 1 } }, absent), 0);
    assert.equal(absent.count, 0);

    const mask = new Uint8Array(size * size);
    mask[0] = 1;
    const lasso = { kind: "lasso" as const, mask, bounds: { x: 0, y: 0, w: 3, h: 2 } };
    const picked = new Uint8ClampedArray(seed);
    const holeLog = createPixelEditLog();
    assert.equal(replaceRgb(picked, size, 0, 0, { r: 9, g: 8, b: 7 }, lasso, holeLog), 1);
    assert.deepEqual(readPixel(picked, size, 0, 0), { r: 9, g: 8, b: 7, a: 255 });
    assert.equal(readPixel(picked, size, 2, 1).a, 90);
    assert.equal(readPixel(picked, size, 2, 1).r, 4);
    sameDiff(seed, picked, holeLog);
  });

  it("rebuilds a full snapshot from the edit log when the diff is no smaller than the layer", () => {
    const size = 8;
    const before = createPixels(size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) writePixel(before, size, x, y, { r: 1, g: 2, b: 3, a: 255 });
    }
    const after = new Uint8ClampedArray(before);
    const log = createPixelEditLog();
    assert.equal(floodRgb(after, size, 0, 0, blue, null, log), size * size);
    assert.equal(historyPixelDiffPrefersFull(log.count, after.length), true);
    const restored = new Uint8ClampedArray(after);
    assert.equal(applyPixelEditLog(restored, log, "before"), true);
    assert.deepEqual(restored, before);
    const direct = historyPixelDiffFromLog("layer", log);
    assert.ok(direct);
    assert.equal(direct.cells.length, size * size);
  });
});

describe("reduce preview preparation cache", () => {
  type Rest = { x: number; y: number; width: number; height: number; pixels: Uint8ClampedArray };
  type Layer = { pixels: Uint8ClampedArray; rest: Rest | null };
  const sourcesOf = (layers: readonly Layer[]) => {
    const buffers: Uint8ClampedArray[] = [];
    for (const layer of layers) {
      buffers.push(layer.pixels);
      if (layer.rest) buffers.push(layer.rest.pixels);
    }
    return buffers;
  };
  const legacy = (
    layers: readonly Layer[],
    options: {
      brightness: number;
      contrast: number;
      count: 4 | 8 | 16 | 32;
      hue: { r: number; g: number; b: number } | null;
      value: boolean;
      dither: boolean;
      ditherStrength: number;
      edge: boolean;
      edgeStrength: number;
      width: number;
      height: number;
    },
  ) => {
    const view = layers.map((layer) => ({
      pixels: new Uint8ClampedArray(layer.pixels),
      rest: layer.rest ? { ...layer.rest, pixels: new Uint8ClampedArray(layer.rest.pixels) } : null,
    }));
    const buffers: Uint8ClampedArray[] = [];
    for (const layer of view) {
      buffers.push(layer.pixels);
      if (layer.rest) buffers.push(layer.rest.pixels);
    }
    if (options.brightness !== 0 || options.contrast !== 0) {
      for (const buffer of buffers) gradeReducePixels(buffer, options.brightness, options.contrast);
    }
    const graded = options.edge ? buffers.map((buffer) => new Uint8ClampedArray(buffer)) : [];
    const palette = planReducedImage(buffers, options.count, { hue: options.hue, value: options.value });
    if (options.dither) {
      for (const layer of view) {
        applyCheckerDither(layer.pixels, options.width, options.height, palette, 0, 0, options.ditherStrength);
        if (layer.rest) applyCheckerDither(layer.rest.pixels, layer.rest.width, layer.rest.height, palette, layer.rest.x, layer.rest.y, options.ditherStrength);
      }
    } else applyReducedImage(buffers, palette);
    if (options.edge) {
      let at = 0;
      for (const layer of view) {
        const layerSource = graded[at];
        at += 1;
        if (layerSource) applyEdgePreserve(layer.pixels, layerSource, options.width, options.height, palette, options.edgeStrength);
        if (!layer.rest) continue;
        const restSource = graded[at];
        at += 1;
        if (restSource) applyEdgePreserve(layer.rest.pixels, restSource, layer.rest.width, layer.rest.height, palette, options.edgeStrength);
      }
    }
    return view;
  };
  const cached = (
    layers: readonly Layer[],
    options: Parameters<typeof legacy>[1],
    cache: ReturnType<typeof prepareReduceWork>["prep"] | null,
    paletteCache: ReturnType<typeof prepareReducePalette>["cache"] | null = null,
    ditherPlans: (ReturnType<typeof prepareCheckerDither>["plan"] | null)[] | null = null,
    edgePlans: (ReturnType<typeof prepareEdgePreserve>["plan"] | null)[] | null = null,
  ) => {
    const prepared = prepareReduceWork(sourcesOf(layers), options.brightness, options.contrast, cache);
    let at = 0;
    const view = layers.map((layer) => {
      const pixels = new Uint8ClampedArray(prepared.prep.graded[at] ?? new Uint8ClampedArray());
      at += 1;
      const rest = layer.rest
        ? { ...layer.rest, pixels: new Uint8ClampedArray(prepared.prep.graded[at] ?? new Uint8ClampedArray()) }
        : null;
      if (layer.rest) at += 1;
      return { pixels, rest };
    });
    const buffers: Uint8ClampedArray[] = [];
    for (const layer of view) {
      buffers.push(layer.pixels);
      if (layer.rest) buffers.push(layer.rest.pixels);
    }
    const palettePlan = prepareReducePalette(prepared.prep, options.count, { hue: options.hue, value: options.value }, paletteCache);
    const palette = palettePlan.palette;
    let ditherBuilt = 0;
    let ditherReused = 0;
    if (options.dither) {
      let gradedIndex = 0;
      const paintDither = (pixels: Uint8ClampedArray, spanW: number, spanH: number, originX: number, originY: number) => {
        const source = prepared.prep.graded[gradedIndex];
        const previous = ditherPlans?.[gradedIndex] ?? null;
        gradedIndex += 1;
        if (!source) return;
        const ready = prepareCheckerDither(source, spanW, spanH, palettePlan.cache.palette, originX, originY, previous);
        if (ditherPlans) ditherPlans[gradedIndex - 1] = ready.plan;
        if (ready.reused) ditherReused += 1;
        else ditherBuilt += 1;
        if (ready.plan) applyCheckerDitherPlan(pixels, ready.plan, options.ditherStrength);
      };
      for (const layer of view) {
        paintDither(layer.pixels, options.width, options.height, 0, 0);
        if (layer.rest) paintDither(layer.rest.pixels, layer.rest.width, layer.rest.height, layer.rest.x, layer.rest.y);
      }
    } else applyReducedImage(buffers, palette);
    let edgeBuilt = 0;
    let edgeReused = 0;
    if (options.edge) {
      let edgeAt = 0;
      const paintEdge = (pixels: Uint8ClampedArray, spanW: number, spanH: number, originX: number, originY: number) => {
        const layerSource = prepared.prep.graded[edgeAt];
        const previous = edgePlans?.[edgeAt] ?? null;
        edgeAt += 1;
        if (!layerSource) return;
        const ready = prepareEdgePreserve(
          pixels,
          layerSource,
          spanW,
          spanH,
          palettePlan.cache.palette,
          options.dither,
          options.ditherStrength,
          originX,
          originY,
          previous,
        );
        if (edgePlans) edgePlans[edgeAt - 1] = ready.plan;
        if (ready.reused) edgeReused += 1;
        else edgeBuilt += 1;
        if (ready.plan) applyEdgePreservePlan(pixels, layerSource, ready.plan, options.edgeStrength);
      };
      for (const layer of view) {
        paintEdge(layer.pixels, options.width, options.height, 0, 0);
        if (layer.rest) paintEdge(layer.rest.pixels, layer.rest.width, layer.rest.height, layer.rest.x, layer.rest.y);
      }
    }
    return { view, prepared, palettePlan, ditherBuilt, ditherReused, edgeBuilt, edgeReused };
  };
  const sameView = (left: ReturnType<typeof legacy>, right: ReturnType<typeof legacy>) => {
    assert.equal(left.length, right.length);
    for (let index = 0; index < left.length; index += 1) {
      assert.deepEqual(left[index]?.pixels, right[index]?.pixels);
      assert.deepEqual(left[index]?.rest?.pixels ?? null, right[index]?.rest?.pixels ?? null);
    }
  };

  it("reuses the graded pixels and the color tally unless brightness, contrast, or the source changes", () => {
    const width = 16;
    const height = 16;
    const front = createPixels(width, height);
    const back = createPixels(width, height);
    const restPixels = createPixels(4, 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const shade = (x * 13 + y * 7) % 220;
        writePixel(front, { width, height }, x, y, { r: shade, g: (shade * 2) % 255, b: 40 + (x % 20), a: x === 0 && y === 0 ? 0 : x === 1 && y === 0 ? 80 : 255 });
        if ((x + y) % 5 === 0) writePixel(back, { width, height }, x, y, { r: 240, g: y * 8, b: x * 4, a: 255 });
      }
    }
    writePixel(front, { width, height }, 2, 2, { r: 9, g: 8, b: 7, a: 0 });
    writePixel(restPixels, 4, 1, 1, { r: 12, g: 13, b: 14, a: 200 });
    writePixel(restPixels, 4, 2, 2, { r: 12, g: 13, b: 14, a: 255 });
    const layers: Layer[] = [
      { pixels: front, rest: { x: 3, y: 4, width: 4, height: 4, pixels: restPixels } },
      { pixels: back, rest: null },
    ];
    const base: Parameters<typeof legacy>[1] = {
      brightness: 15,
      contrast: -10,
      count: 16 as const,
      hue: { r: 255, g: 255, b: 0 },
      value: true,
      dither: true,
      ditherStrength: 70,
      edge: true,
      edgeStrength: 80,
      width,
      height,
    };
    const originalFront = new Uint8ClampedArray(front);
    const originalBack = new Uint8ClampedArray(back);
    const originalRest = new Uint8ClampedArray(restPixels);
    let cache: ReturnType<typeof prepareReduceWork>["prep"] | null = null;
    let paletteCache: ReturnType<typeof prepareReducePalette>["cache"] | null = null;
    let collected = 0;
    let graded = 0;
    let reused = 0;
    const run = (options: typeof base) => {
      const next = cached(layers, options, cache, paletteCache);
      cache = next.prepared.prep;
      paletteCache = next.palettePlan.cache;
      if (next.prepared.collected) collected += 1;
      if (next.prepared.graded) graded += 1;
      if (next.prepared.reused) reused += 1;
      sameView(legacy(layers, options), next.view);
      return next;
    };
    const first = run(base);
    assert.equal(collected, 1);
    assert.equal(graded, 1);
    assert.equal(reused, 0);
    const gradedSnapshot = first.prepared.prep.graded.map((buffer) => new Uint8ClampedArray(buffer));
    run({ ...base, count: 8 });
    run({ ...base, hue: { r: 255, g: 0, b: 0 } });
    run({ ...base, hue: null, value: false, count: 32 });
    run({ ...base, dither: false, ditherStrength: 10 });
    run({ ...base, ditherStrength: 20, edgeStrength: 30 });
    run({ ...base, edge: false, edgeStrength: 100 });
    assert.equal(collected, 1);
    assert.equal(graded, 1);
    assert.equal(reused, 6);
    assert.deepEqual(first.prepared.prep.graded, gradedSnapshot);
    assert.deepEqual(front, originalFront);
    assert.deepEqual(back, originalBack);
    assert.deepEqual(restPixels, originalRest);

    const brighter = run({ ...base, brightness: 40 });
    assert.equal(collected, 2);
    assert.equal(graded, 2);
    assert.equal(brighter.prepared.reused, false);
    run({ ...base, brightness: 40, contrast: 25 });
    assert.equal(collected, 3);
    assert.equal(graded, 3);

    const replaced = front.slice();
    const freshLayers: Layer[] = [{ pixels: replaced, rest: layers[0]?.rest ?? null }, { pixels: back, rest: null }];
    const reopened = cached(freshLayers, { ...base, brightness: 40, contrast: 25 }, null);
    assert.equal(reopened.prepared.reused, false);
    sameView(legacy(freshLayers, { ...base, brightness: 40, contrast: 25 }), reopened.view);

    const plain = createPixels(4, 4);
    writePixel(plain, 4, 0, 0, { r: 10, g: 20, b: 30, a: 255 });
    writePixel(plain, 4, 1, 0, { r: 10, g: 20, b: 30, a: 80 });
    writePixel(plain, 4, 2, 0, { r: 10, g: 20, b: 30, a: 0 });
    const zero = prepareReduceWork([plain], 0, 0, null);
    assert.equal(zero.graded, false);
    assert.equal(zero.collected, true);
    assert.deepEqual(zero.prep.graded[0], plain);
    assert.equal(zero.prep.samples.length, 1);
    assert.equal(zero.prep.samples[0]?.w, 2);
    const again = prepareReduceWork([plain], 0, 0, zero.prep);
    assert.equal(again.reused, true);
    assert.equal(again.graded, false);
    assert.equal(again.collected, false);
  });

  it("reuses the palette unless the color count, hue, value, or graded samples change", () => {
    const width = 8;
    const height = 8;
    const front = createPixels(width, height);
    const back = createPixels(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        writePixel(front, { width, height }, x, y, { r: x * 20, g: y * 18, b: (x + y) * 9, a: x === 0 && y === 0 ? 0 : 255 });
        if (x < 3) writePixel(back, { width, height }, x, y, { r: 255 - y * 20, g: 30, b: 200, a: x === 1 ? 90 : 255 });
      }
    }
    const layers: Layer[] = [{ pixels: front, rest: null }, { pixels: back, rest: null }];
    const base: Parameters<typeof legacy>[1] = {
      brightness: 10,
      contrast: 5,
      count: 16,
      hue: { r: 255, g: 255, b: 0 },
      value: true,
      dither: false,
      ditherStrength: 100,
      edge: false,
      edgeStrength: 100,
      width,
      height,
    };
    let prep: ReturnType<typeof prepareReduceWork>["prep"] | null = null;
    let paletteCache: ReturnType<typeof prepareReducePalette>["cache"] | null = null;
    let paletteBuilds = 0;
    let paletteReuse = 0;
    const run = (options: typeof base) => {
      const next = cached(layers, options, prep, paletteCache);
      prep = next.prepared.prep;
      paletteCache = next.palettePlan.cache;
      if (next.palettePlan.reused) paletteReuse += 1;
      else paletteBuilds += 1;
      sameView(legacy(layers, options), next.view);
      const direct = planReducedImage(next.prepared.prep.graded, options.count, { hue: options.hue, value: options.value }, next.prepared.prep.samples);
      assert.deepEqual(next.palettePlan.palette.slots, direct.slots);
      assert.equal(next.palettePlan.palette.value ?? false, direct.value ?? false);
      return next;
    };
    const first = run(base);
    assert.equal(paletteBuilds, 1);
    assert.equal(paletteReuse, 0);
    const stored = first.palettePlan.cache.palette;
    const returned = first.palettePlan.palette;
    const slotIndex = returned.slots.findIndex((slot) => slot != null);
    assert.ok(slotIndex >= 0);
    const returnedSlot = returned.slots[slotIndex];
    const storedSlot = stored.slots[slotIndex];
    assert.ok(returnedSlot && storedSlot);
    returnedSlot.r = (returnedSlot.r + 1) & 255;
    assert.notEqual(storedSlot.r, returnedSlot.r);
    run({ ...base, dither: true, ditherStrength: 40 });
    run({ ...base, dither: true, ditherStrength: 80 });
    run({ ...base, dither: false });
    run({ ...base, edge: true, edgeStrength: 25 });
    run({ ...base, edge: true, edgeStrength: 90 });
    run({ ...base, edge: false, hue: { r: 255, g: 255, b: 0 } });
    assert.equal(paletteBuilds, 1);
    assert.equal(paletteReuse, 6);
    assert.equal(first.prepared.prep, prep);

    run({ ...base, count: 8 });
    run({ ...base, count: 4, value: true });
    run({ ...base, count: 4, value: false });
    run({ ...base, count: 32, value: true, hue: { r: 255, g: 0, b: 0 } });
    run({ ...base, count: 32, value: false, hue: null });
    assert.equal(paletteBuilds, 6);
    assert.equal(first.prepared.prep, prep);

    const shifted = run({ ...base, brightness: 0, contrast: 0 });
    assert.equal(shifted.prepared.reused, false);
    assert.equal(shifted.palettePlan.reused, false);
    assert.equal(paletteBuilds, 7);
    const dropped = cached(layers, { ...base, brightness: 0, contrast: 0 }, shifted.prepared.prep, null);
    assert.equal(dropped.prepared.reused, true);
    assert.equal(dropped.palettePlan.reused, false);
    sameView(legacy(layers, { ...base, brightness: 0, contrast: 0 }), dropped.view);
  });

  it("reuses dither partners when only the strength or the edge setting changes", () => {
    const width = 8;
    const height = 8;
    const front = createPixels(width, height);
    const back = createPixels(width, height);
    const restPixels = createPixels(3, 3);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = x === 0 && y === 0 ? 0 : x === 1 && y === 1 ? 70 : 255;
        writePixel(front, { width, height }, x, y, { r: 20 + x * 25, g: 30 + y * 20, b: 40 + (x + y) * 8, a: alpha });
        if (y < 4) writePixel(back, { width, height }, x, y, { r: 180, g: x * 10, b: 255 - y * 20, a: 255 });
      }
    }
    writePixel(restPixels, 3, 1, 1, { r: 90, g: 140, b: 200, a: 160 });
    const layers: Layer[] = [
      { pixels: front, rest: { x: 1, y: 2, width: 3, height: 3, pixels: restPixels } },
      { pixels: back, rest: null },
    ];
    const base: Parameters<typeof legacy>[1] = {
      brightness: 12,
      contrast: -8,
      count: 16,
      hue: { r: 255, g: 128, b: 0 },
      value: true,
      dither: true,
      ditherStrength: 100,
      edge: true,
      edgeStrength: 60,
      width,
      height,
    };
    let prep: ReturnType<typeof prepareReduceWork>["prep"] | null = null;
    let paletteCache: ReturnType<typeof prepareReducePalette>["cache"] | null = null;
    const ditherPlans: (ReturnType<typeof prepareCheckerDither>["plan"] | null)[] = [];
    let searches = 0;
    const run = (options: typeof base) => {
      const next = cached(layers, options, prep, paletteCache, ditherPlans);
      prep = next.prepared.prep;
      paletteCache = next.palettePlan.cache;
      if (next.ditherBuilt > 0) {
        searches = ditherPlans.reduce((sum, plan) => sum + (plan?.searches ?? 0), 0);
      }
      sameView(legacy(layers, options), next.view);
      return next;
    };
    const first = run(base);
    assert.equal(first.ditherBuilt, 3);
    assert.equal(first.ditherReused, 0);
    assert.ok(searches > 0);
    const again = run({ ...base, ditherStrength: 0 });
    assert.equal(again.ditherBuilt, 0);
    assert.equal(again.ditherReused, 3);
    for (const strength of [1, 25, 50, 70, 99, 100]) {
      const next = run({ ...base, ditherStrength: strength, edge: false, edgeStrength: 10 });
      assert.equal(next.ditherBuilt, 0);
      assert.equal(next.ditherReused, 3);
    }
    const edged = run({ ...base, ditherStrength: 40, edge: true, edgeStrength: 100 });
    assert.equal(edged.ditherBuilt, 0);
    assert.equal(edged.ditherReused, 3);
    const off = run({ ...base, dither: false, edge: true, edgeStrength: 20 });
    assert.equal(off.ditherBuilt, 0);
    assert.equal(off.ditherReused, 0);
    const backOn = run({ ...base, dither: true, ditherStrength: 15, edge: false });
    assert.equal(backOn.ditherBuilt, 0);
    assert.equal(backOn.ditherReused, 3);
    for (const count of [4, 8, 32] as const) {
      const next = run({ ...base, count, value: count === 32, hue: count === 4 ? null : { r: 0, g: 0, b: 255 }, ditherStrength: 80 });
      assert.equal(next.ditherBuilt, 3);
      assert.equal(next.ditherReused, 0);
    }
  });

  it("matches applyEdgePreserve from cached candidates", () => {
    const chip = (r: number, g: number, b: number) => ({ r, g, b });
    const makePalette = (slots: ({ r: number; g: number; b: number } | null)[]) => ({
      count: 4 as const,
      slots,
      generated: slots.map((slot) => (slot ? { ...slot } : null)),
    });
    const fill = (width: number, height: number, color: { r: number; g: number; b: number; a: number }) => {
      const data = createPixels(width, height);
      const span = { width, height };
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) writePixel(data, span, x, y, color);
      }
      return data;
    };
    const compare = (
      source: Uint8ClampedArray,
      reduced: Uint8ClampedArray,
      width: number,
      height: number,
      palette: Parameters<typeof applyEdgePreserve>[4],
      strengths: readonly number[],
    ) => {
      let plan: ReturnType<typeof prepareEdgePreserve>["plan"] = null;
      let built = 0;
      let reused = 0;
      for (const strength of strengths) {
        const direct = new Uint8ClampedArray(reduced);
        applyEdgePreserve(direct, source, width, height, palette, strength);
        const ready = prepareEdgePreserve(new Uint8ClampedArray(reduced), source, width, height, palette, false, 0, 0, 0, plan);
        if (ready.reused) reused += 1;
        else built += 1;
        plan = ready.plan;
        const through = new Uint8ClampedArray(reduced);
        if (ready.plan) applyEdgePreservePlan(through, source, ready.plan, strength);
        assert.deepEqual(through, direct);
        if (strength <= 0) assert.deepEqual(through, reduced);
      }
      return { built, reused, count: plan?.count ?? 0 };
    };
    const shared = chip(0, 0, 0);
    const palette = makePalette([shared, chip(100, 40, 0), chip(100, 0, 40), chip(255, 255, 255)]);
    const strengths = [0, 1, 25, 50, 75, 100];
    const horizontal = fill(3, 1, { r: 0, g: 0, b: 0, a: 255 });
    const horizontalSource = new Uint8ClampedArray(horizontal);
    writePixel(horizontalSource, 3, 0, 0, { r: 100, g: 0, b: 0, a: 255 });
    writePixel(horizontalSource, 3, 1, 0, { r: 10, g: 0, b: 0, a: 255 });
    writePixel(horizontalSource, 3, 2, 0, { r: 100, g: 0, b: 0, a: 0 });
    writePixel(horizontal, 3, 0, 0, { r: 0, g: 0, b: 0, a: 255 });
    const across = compare(horizontalSource, horizontal, 3, 1, palette, strengths);
    assert.equal(across.built, 1);
    assert.equal(across.reused, strengths.length - 1);
    assert.ok(across.count > 0);
    assert.equal(horizontalSource[2 * 4 + 3], 0);

    const verticalSource = fill(1, 3, { r: 0, g: 0, b: 0, a: 255 });
    const vertical = fill(1, 3, { r: 0, g: 0, b: 0, a: 255 });
    const column = { width: 1, height: 3 };
    writePixel(verticalSource, column, 0, 0, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(verticalSource, column, 0, 1, { r: 255, g: 255, b: 255, a: 180 });
    writePixel(vertical, column, 0, 1, { r: 0, g: 0, b: 0, a: 180 });
    writePixel(verticalSource, column, 0, 2, { r: 0, g: 0, b: 0, a: 255 });
    const down = compare(verticalSource, vertical, 1, 3, palette, strengths);
    assert.equal(vertical[1 * 4 + 3], 180);
    const kept = new Uint8ClampedArray(vertical);
    applyEdgePreserve(kept, verticalSource, 1, 3, palette, 100);
    assert.equal(kept[1 * 4 + 3], 180);
    assert.ok(down.count >= 0);

    const diagonalSource = fill(2, 2, { r: 0, g: 0, b: 0, a: 0 });
    const diagonal = fill(2, 2, { r: 0, g: 0, b: 0, a: 0 });
    writePixel(diagonalSource, 2, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(diagonalSource, 2, 1, 1, { r: 0, g: 0, b: 255, a: 255 });
    writePixel(diagonal, 2, 0, 0, { r: 0, g: 0, b: 0, a: 255 });
    writePixel(diagonal, 2, 1, 1, { r: 0, g: 0, b: 0, a: 255 });
    const slant = compare(diagonalSource, diagonal, 2, 2, palette, [100]);
    assert.equal(slant.count, 0);

    const nearSource = fill(2, 1, { r: 100, g: 100, b: 100, a: 255 });
    const near = fill(2, 1, { r: 100, g: 100, b: 100, a: 255 });
    writePixel(nearSource, 2, 1, 0, { r: 101, g: 100, b: 100, a: 255 });
    assert.equal(compare(nearSource, near, 2, 1, palette, [100]).count, 0);

    const tied = fill(3, 1, { r: 0, g: 0, b: 0, a: 255 });
    const tiedSource = new Uint8ClampedArray(tied);
    writePixel(tiedSource, 3, 0, 0, { r: 255, g: 0, b: 0, a: 255 });
    writePixel(tiedSource, 3, 1, 0, { r: 20, g: 0, b: 0, a: 255 });
    writePixel(tiedSource, 3, 2, 0, { r: 255, g: 0, b: 0, a: 255 });
    compare(tiedSource, tied, 3, 1, palette, [100]);

    const swapped = makePalette([shared, chip(100, 0, 40), chip(100, 40, 0), chip(255, 255, 255)]);
    compare(horizontalSource, horizontal, 3, 1, swapped, [100]);

    let seed = 0x123456;
    const roll = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed & 255;
    };
    const randomSource = createPixels(12, 12);
    for (let index = 0; index < randomSource.length; index += 4) {
      randomSource[index] = roll();
      randomSource[index + 1] = roll();
      randomSource[index + 2] = roll();
      const alphaByte = roll();
      randomSource[index + 3] = alphaByte < 30 ? 0 : alphaByte < 60 ? 90 : 255;
    }
    for (const count of [4, 8, 16, 32] as const) {
      for (const value of [false, true]) {
        for (const hue of [null, { r: 255, g: 255, b: 0 }]) {
          const samples = planReducedImage([randomSource], count, { hue, value });
          const reduced = new Uint8ClampedArray(randomSource);
          applyReducedImage([reduced], samples);
          compare(randomSource, reduced, 12, 12, { count: 4, slots: samples.slots.slice(0, 4), generated: samples.generated.slice(0, 4) }, [1, 100]);
          compare(randomSource, reduced, 12, 12, samples, [50]);
        }
      }
    }

    const width = 8;
    const height = 8;
    const front = createPixels(width, height);
    const back = createPixels(width, height);
    const restPixels = createPixels(3, 3);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        writePixel(front, { width, height }, x, y, { r: x * 30, g: y * 20, b: 40, a: x === 0 ? 0 : 255 });
        writePixel(back, { width, height }, x, y, { r: 255 - x * 20, g: 10, b: y * 25, a: 200 });
      }
    }
    writePixel(restPixels, 3, 0, 1, { r: 20, g: 200, b: 20, a: 255 });
    writePixel(restPixels, 3, 1, 1, { r: 200, g: 20, b: 20, a: 255 });
    const layers: Layer[] = [
      { pixels: front, rest: { x: 2, y: 1, width: 3, height: 3, pixels: restPixels } },
      { pixels: back, rest: null },
    ];
    const base: Parameters<typeof legacy>[1] = {
      brightness: 0,
      contrast: 0,
      count: 16,
      hue: null,
      value: false,
      dither: false,
      ditherStrength: 0,
      edge: true,
      edgeStrength: 100,
      width,
      height,
    };
    let prep: ReturnType<typeof prepareReduceWork>["prep"] | null = null;
    let paletteCache: ReturnType<typeof prepareReducePalette>["cache"] | null = null;
    const ditherPlans: (ReturnType<typeof prepareCheckerDither>["plan"] | null)[] = [];
    const edgePlans: (ReturnType<typeof prepareEdgePreserve>["plan"] | null)[] = [];
    const first = cached(layers, base, prep, paletteCache, ditherPlans, edgePlans);
    prep = first.prepared.prep;
    paletteCache = first.palettePlan.cache;
    sameView(legacy(layers, base), first.view);
    assert.equal(first.edgeBuilt, 3);
    assert.equal(first.edgeReused, 0);
    for (const edgeStrength of [1, 25, 50, 75]) {
      const next = cached(layers, { ...base, edgeStrength }, prep, paletteCache, ditherPlans, edgePlans);
      prep = next.prepared.prep;
      paletteCache = next.palettePlan.cache;
      sameView(legacy(layers, { ...base, edgeStrength }), next.view);
      assert.equal(next.edgeBuilt, 0);
      assert.equal(next.edgeReused, 3);
    }
    const quiet = cached(layers, { ...base, edge: false, edgeStrength: 0 }, prep, paletteCache, ditherPlans, edgePlans);
    sameView(legacy(layers, { ...base, edge: false, edgeStrength: 0 }), quiet.view);
    assert.equal(quiet.edgeBuilt, 0);
    const restored = cached(layers, { ...base, edgeStrength: 25 }, prep, paletteCache, ditherPlans, edgePlans);
    prep = restored.prepared.prep;
    paletteCache = restored.palettePlan.cache;
    sameView(legacy(layers, { ...base, edgeStrength: 25 }), restored.view);
    assert.equal(restored.edgeReused, 3);
    for (const ditherStrength of [0, 50, 100]) {
      const next = cached(layers, { ...base, dither: true, ditherStrength, edgeStrength: 80 }, prep, paletteCache, ditherPlans, edgePlans);
      prep = next.prepared.prep;
      paletteCache = next.palettePlan.cache;
      sameView(legacy(layers, { ...base, dither: true, ditherStrength, edgeStrength: 80 }), next.view);
      assert.equal(next.edgeBuilt, 3);
      assert.equal(next.edgeReused, 0);
    }
    const recolored = cached(layers, { ...base, count: 8, hue: { r: 0, g: 0, b: 255 }, value: false, dither: true, ditherStrength: 100 }, prep, paletteCache, ditherPlans, edgePlans);
    prep = recolored.prepared.prep;
    paletteCache = recolored.palettePlan.cache;
    sameView(legacy(layers, { ...base, count: 8, hue: { r: 0, g: 0, b: 255 }, value: false, dither: true, ditherStrength: 100 }), recolored.view);
    assert.equal(recolored.edgeBuilt, 3);
    const replaced = layers.map((layer) => ({
      pixels: new Uint8ClampedArray(layer.pixels),
      rest: layer.rest ? { ...layer.rest, pixels: new Uint8ClampedArray(layer.rest.pixels) } : null,
    }));
    const reopened = cached(replaced, base, null, null, [], []);
    sameView(legacy(replaced, base), reopened.view);
    assert.equal(reopened.edgeBuilt, 3);
    assert.equal(reopened.edgeReused, 0);

    const imported = createPixels(6, 4);
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 6; x += 1) writePixel(imported, 6, x, y, { r: x * 40, g: y * 60, b: 30, a: 255 });
    }
    const tune = { brightness: 10, contrast: -15, value: true, edge: true, edgeStrength: 75 };
    const dots = composeImportedDots(imported, 6, 4, 5, 3, tune);
    const graded = new Uint8ClampedArray(imported);
    gradeReducePixels(graded, 10, -15);
    const manual = blitContain(graded, 6, 4, 5, 3);
    const before = new Uint8ClampedArray(manual);
    const importedPalette = planReducedImage([manual], 32, { value: true });
    applyReducedImage([manual], importedPalette);
    applyEdgePreserve(manual, before, 5, 3, importedPalette, 75);
    assert.deepEqual(dots, manual);
    const reducedOnly = new Uint8ClampedArray(before);
    applyReducedImage([reducedOnly], importedPalette);
    assert.deepEqual(composeImportedDots(imported, 6, 4, 5, 3, { ...tune, edge: false, edgeStrength: 0 }), reducedOnly);
  });
});
