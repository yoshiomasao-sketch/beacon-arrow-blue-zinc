import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPickMarker } from "./dot-pick.ts";
import { createPixels } from "./pixel-board.ts";
import { gifFramePlan } from "./gif-record.ts";
import {
  compositeMarkerFrame,
  defaultMarkerGifScale,
  encodeMarkerGif,
  markerGifFileName,
  markerGifFrames,
  markerGifPlan,
  markerGifScaleFits,
  MARKER_GIF_FRAMES,
  type MarkerPlayLayer,
} from "./pixel-marker-play.ts";

function dot(data: Uint8ClampedArray, width: number, x: number, y: number, color: [number, number, number, number]) {
  const index = (y * width + x) * 4;
  data[index] = color[0];
  data[index + 1] = color[1];
  data[index + 2] = color[2];
  data[index + 3] = color[3];
}

function countColor(data: Uint8ClampedArray, color: [number, number, number]) {
  let count = 0;
  for (let index = 0; index < data.length; index += 4) {
    if (data[index] === color[0] && data[index + 1] === color[1] && data[index + 2] === color[2] && (data[index + 3] ?? 0) > 0) count += 1;
  }
  return count;
}

describe("pixel marker playback", () => {
  it("moves each layer on its own and does not write the layer buffers", () => {
    const width = 8;
    const height = 8;
    const back = createPixels(width, height);
    const front = createPixels(width, height);
    dot(back, width, 0, 0, [0, 0, 255, 255]);
    dot(front, width, 2, 2, [255, 0, 0, 255]);
    const backBefore = back.slice();
    const frontBefore = front.slice();
    const head = { ...createPickMarker(1), angle: 0, span: 0.5, cells: [{ x: 2, y: 2 }] };
    const body = { ...createPickMarker(1), angle: Math.PI / 2, span: 0.5, cells: [{ x: 0, y: 0 }] };
    const layers: MarkerPlayLayer[] = [
      { id: "front", visible: true, kind: "pixel", pixels: front, picks: [head] },
      { id: "back", visible: true, kind: "pixel", pixels: back, picks: [body] },
    ];
    const still = compositeMarkerFrame(layers, width, height, 0);
    assert.equal(countColor(still, [255, 0, 0]), 1);
    assert.equal(countColor(still, [0, 0, 255]), 1);
    let moved = false;
    for (let elapsed = 40; elapsed <= 1600; elapsed += 40) {
      const frame = compositeMarkerFrame(layers, width, height, elapsed);
      assert.equal(frame.length, width * height * 4);
      assert.ok(countColor(frame, [255, 0, 0]) >= 1);
      assert.ok(countColor(frame, [0, 0, 255]) >= 1);
      const redAt = (frame[(((2 * width + 2) * 4) + 0)] ?? 0) === 255 && (frame[(2 * width + 2) * 4 + 3] ?? 0) > 0;
      if (!redAt) moved = true;
    }
    assert.equal(moved, true);
    assert.deepEqual(front, frontBefore);
    assert.deepEqual(back, backBefore);
  });

  it("skips image guides and hidden layers", () => {
    const width = 4;
    const height = 4;
    const pixel = createPixels(width, height);
    const guide = createPixels(width, height);
    const hidden = createPixels(width, height);
    dot(pixel, width, 1, 1, [255, 0, 0, 255]);
    dot(guide, width, 0, 0, [0, 255, 0, 255]);
    dot(hidden, width, 3, 3, [0, 0, 255, 255]);
    const frame = compositeMarkerFrame(
      [
        { id: "guide", visible: true, kind: "image", pixels: guide, imgW: width, imgH: height },
        { id: "hidden", visible: false, kind: "pixel", pixels: hidden },
        { id: "pixel", visible: true, kind: "pixel", pixels: pixel },
      ],
      width,
      height,
      0,
    );
    assert.equal(countColor(frame, [255, 0, 0]), 1);
    assert.equal(countColor(frame, [0, 255, 0]), 0);
    assert.equal(countColor(frame, [0, 0, 255]), 0);
  });

  it("does not write the layer when a slide marker plays", () => {
    const width = 8;
    const height = 8;
    const pixels = createPixels(width, height);
    dot(pixels, width, 1, 2, [255, 0, 0, 255]);
    dot(pixels, width, 3, 2, [0, 255, 0, 255]);
    const before = pixels.slice();
    const slide = { ...createPickMarker(1), motion: "slide" as const, angle: 0, span: 0.5, cells: [{ x: 1, y: 2 }, { x: 3, y: 2 }] };
    const frame = compositeMarkerFrame([{ id: "pixel", visible: true, kind: "pixel", pixels, picks: [slide] }], width, height, 400);
    assert.equal(frame.length, width * height * 4);
    assert.deepEqual(pixels, before);
  });
});

describe("marker gif", () => {
  it("samples sixteen frames from the shared gif clock", () => {
    const plan = markerGifPlan();
    const full = gifFramePlan();
    assert.equal(plan.times.length, MARKER_GIF_FRAMES);
    assert.equal(plan.delays.length, MARKER_GIF_FRAMES);
    for (const time of plan.times) assert.equal(full.times.includes(time), true);
    assert.equal(plan.times[0], 0);
    assert.equal(plan.delays.reduce((sum, delay) => sum + delay, 0), plan.recordMs);
  });

  it("matches playback for the whole stack and keeps a solo layer to itself", () => {
    const width = 8;
    const height = 8;
    const back = createPixels(width, height);
    const front = createPixels(width, height);
    dot(back, width, 1, 1, [0, 0, 255, 255]);
    dot(front, width, 3, 3, [255, 0, 0, 255]);
    const backBefore = back.slice();
    const frontBefore = front.slice();
    const head = { ...createPickMarker(1), motion: "push" as const, angle: 0, span: 0.5, cells: [{ x: 3, y: 3 }] };
    const body = { ...createPickMarker(2), motion: "slide" as const, angle: Math.PI / 2, span: 0.5, cells: [{ x: 1, y: 1 }] };
    const layers: MarkerPlayLayer[] = [
      { id: "front", visible: true, kind: "pixel", pixels: front, picks: [head] },
      { id: "back", visible: false, kind: "pixel", pixels: back, picks: [body] },
    ];
    const frames = markerGifFrames(layers, width, height);
    assert.equal(frames.length, 16);
    const peak = frames.find((frame) => frame.time === 640) ?? frames[2];
    assert.ok(peak);
    assert.deepEqual(peak.rgba, compositeMarkerFrame(layers, width, height, peak.time));
    assert.equal(countColor(frames[0]!.rgba, [255, 0, 0]), 1);
    assert.equal(countColor(frames[0]!.rgba, [0, 0, 255]), 0);
    assert.equal(countColor(peak.rgba, [0, 0, 255]), 0);
    const solo = markerGifFrames([layers[1]!], width, height, true);
    assert.equal(countColor(solo[0]!.rgba, [0, 0, 255]), 1);
    assert.equal(countColor(solo[0]!.rgba, [255, 0, 0]), 0);
    assert.deepEqual(front, frontBefore);
    assert.deepEqual(back, backBefore);
  });

  it("exports one image guide without the other layers", () => {
    const width = 4;
    const height = 4;
    const guide = createPixels(2, 2);
    const pixel = createPixels(width, height);
    dot(guide, 2, 0, 0, [0, 255, 0, 255]);
    dot(pixel, width, 3, 3, [255, 0, 0, 255]);
    const guideBefore = guide.slice();
    const pixelBefore = pixel.slice();
    const frames = markerGifFrames(
      [{ id: "guide", visible: false, kind: "image", x: 1, y: 1, imgW: 2, imgH: 2, pixels: guide }],
      width,
      height,
      true,
    );
    assert.equal(countColor(frames[0]!.rgba, [0, 255, 0]), 1);
    assert.equal(countColor(frames[0]!.rgba, [255, 0, 0]), 0);
    assert.equal(frames[0]!.rgba[(1 * width + 1) * 4 + 1], 255);
    const mixed = markerGifFrames(
      [
        { id: "guide", visible: true, kind: "image", x: 1, y: 1, imgW: 2, imgH: 2, pixels: guide },
        { id: "pixel", visible: true, kind: "pixel", pixels: pixel },
      ],
      width,
      height,
      false,
    );
    assert.equal(countColor(mixed[0]!.rgba, [0, 255, 0]), 0);
    assert.equal(countColor(mixed[0]!.rgba, [255, 0, 0]), 1);
    assert.deepEqual(guide, guideBefore);
    assert.deepEqual(pixel, pixelBefore);
  });

  it("writes a nearest-neighbor gif and refuses a scale that does not fit", () => {
    const width = 2;
    const height = 1;
    const pixels = createPixels(width, height);
    dot(pixels, width, 0, 0, [255, 0, 0, 255]);
    const before = pixels.slice();
    return encodeMarkerGif({ layers: [{ id: "a", visible: true, kind: "pixel", pixels }], width, height, scale: 2 }).then((bytes) => {
      assert.ok(bytes);
      assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), "GIF89a");
      assert.equal(bytes[6]! + (bytes[7]! << 8), 4);
      assert.equal(bytes[8]! + (bytes[9]! << 8), 2);
      let controls = 0;
      for (let index = 0; index < bytes.length - 1; index += 1) {
        if (bytes[index] === 0x21 && bytes[index + 1] === 0xf9) controls += 1;
      }
      assert.equal(controls, 16);
      assert.deepEqual(pixels, before);
      assert.equal(markerGifScaleFits(512, 512, 16), false);
      assert.equal(markerGifScaleFits(64, 64, 8), true);
      assert.equal(defaultMarkerGifScale(64, 64), 8);
      assert.equal(markerGifFileName("キャンバス1", 2, []), "キャンバス1_マーカー_2x.gif");
      assert.equal(markerGifFileName("キャンバス1", 2, ["キャンバス1_マーカー_2x.gif"], "レイヤー1"), "キャンバス1_レイヤー1_2x.gif");
      assert.equal(markerGifFileName("キャンバス1", 2, ["キャンバス1_マーカー_2x.gif"]), "キャンバス1_マーカー_2x_2.gif");
    });
  });

  it("keeps a left-edge pixel on the left in every GIF frame", () => {
    const width = 6;
    const height = 4;
    const pixels = createPixels(width, height);
    dot(pixels, width, 0, 1, [12, 34, 56, 255]);
    const layer: MarkerPlayLayer = { visible: true, kind: "pixel", pixels };
    const frame = compositeMarkerFrame([layer], width, height, 0);
    assert.equal(frame[(1 * width + 0) * 4], 12);
    assert.equal(frame[(1 * width + 0) * 4 + 1], 34);
    assert.equal(frame[(1 * width + (width - 1)) * 4 + 3], 0);
    const frames = markerGifFrames([layer], width, height);
    assert.equal(frames.length, MARKER_GIF_FRAMES);
    for (const entry of frames) {
      assert.equal(entry.rgba[(1 * width + 0) * 4], 12);
      assert.equal(entry.rgba[(1 * width + (width - 1)) * 4 + 3], 0);
    }
    assert.equal(pixels[(1 * width + 0) * 4], 12);
  });
});
