import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { paintDotDeform } from "./dot-deform.ts";
import { normalizeMeta } from "./logic.ts";
import { PURU_GRID } from "./purupuru.ts";
import { vectorCycle, vectorMotion } from "./vector-marker.ts";
import {
  DOT_PICK_TRAIL,
  PICK_SPAN_DEFAULT,
  brushCells,
  cellsAlong,
  clampPickSpan,
  combinePickShifts,
  createPickMarker,
  createPickArrow,
  duplicatePickMarker,
  floodPickCells,
  markerCellShifts,
  normalizeDotPicks,
  opaquePickCells,
  pickDirectionLabel,
  pickDirectionMark,
  pickMotion,
  pickShiftOverride,
  selectionTravel,
  stepPickSpan,
  withPickCells,
  type DotPickMarker,
} from "./dot-pick.ts";

const PEAK = vectorCycle("push", "normal") / 2;

function marker(partial: Partial<DotPickMarker> & Pick<DotPickMarker, "cells">): DotPickMarker {
  return {
    ...createPickMarker(partial.id ?? 1),
    kind: "push",
    pace: "normal",
    angle: 0,
    span: 1,
    radius: 0.2,
    ...partial,
  };
}

function blank(width: number, height: number): Uint8ClampedArray {
  return new Uint8ClampedArray(width * height * 4);
}

function paint(image: Uint8ClampedArray, x: number, y: number, width: number, color: [number, number, number, number]) {
  const index = (y * width + x) * 4;
  image[index] = color[0];
  image[index + 1] = color[1];
  image[index + 2] = color[2];
  image[index + 3] = color[3];
}

function read(image: Uint8ClampedArray, x: number, y: number, width: number): [number, number, number, number] {
  const index = (y * width + x) * 4;
  return [image[index] ?? 0, image[index + 1] ?? 0, image[index + 2] ?? 0, image[index + 3] ?? 0];
}

describe("dot pick travel", () => {
  it("moves the tail less than the front, both in the vector direction", () => {
    const row = marker({ cells: [{ x: 0, y: 2 }, { x: 4, y: 2 }] });
    const drawn = 0.2 * 100;
    const pose = vectorMotion(row, PEAK, drawn);
    const shifts = markerCellShifts(row, PEAK, 100, 100);
    const tail = shifts.get("0,2");
    const lead = shifts.get("4,2");
    assert.ok(tail && lead);
    assert.equal(tail.x, pose.x * DOT_PICK_TRAIL);
    assert.equal(lead.x, pose.x);
    assert.equal(tail.y, 0);
    assert.ok(tail.x > 0 && tail.x < lead.x);
    assert.equal(selectionTravel(0.5), DOT_PICK_TRAIL + (1 - DOT_PICK_TRAIL) * 0.5);
  });

  it("ignores a hole when measuring the selection", () => {
    const gapped = marker({ cells: [{ x: 0, y: 0 }, { x: 4, y: 0 }] });
    const shifts = markerCellShifts(gapped, PEAK, 100, 100);
    assert.equal(shifts.has("2,0"), false);
    assert.ok((shifts.get("0,0")?.x ?? 0) < (shifts.get("4,0")?.x ?? 0));
  });

  it("gives a single dot the full travel", () => {
    const one = marker({ cells: [{ x: 3, y: 3 }] });
    const pose = vectorMotion(one, PEAK, 20);
    const shifts = markerCellShifts(one, PEAK, 100, 100);
    assert.equal(shifts.get("3,3")?.x, pose.x);
  });

  it("averages overlapping markers and leaves the other dots alone", () => {
    const left = marker({ id: 1, radius: 0.2, cells: [{ x: 1, y: 1 }, { x: 2, y: 1 }] });
    const right = marker({ id: 2, radius: 0.12, cells: [{ x: 2, y: 1 }] });
    const mixed = combinePickShifts([markerCellShifts(left, PEAK, 100, 100), markerCellShifts(right, PEAK, 100, 100)]);
    const only = markerCellShifts(left, PEAK, 100, 100).get("1,1");
    const sharedLeft = markerCellShifts(left, PEAK, 100, 100).get("2,1");
    const sharedRight = markerCellShifts(right, PEAK, 100, 100).get("2,1");
    assert.equal(mixed.get("1,1")?.x, only?.x);
    assert.equal(mixed.get("2,1")?.x, ((sharedLeft?.x ?? 0) + (sharedRight?.x ?? 0)) / 2);
    assert.notEqual(mixed.get("2,1")?.x, (sharedLeft?.x ?? 0) + (sharedRight?.x ?? 0));
  });

  it("uses a 0.1 span instead of the vector marker floor", () => {
    const row = marker({ span: 0.1, cells: [{ x: 2, y: 2 }] });
    const full = vectorMotion({ ...row, span: 1 }, PEAK, 20);
    const shifts = markerCellShifts(row, PEAK, 100, 100);
    assert.equal(shifts.get("2,2")?.x, full.x * 0.1);
  });
});

describe("dot pick editing controls", () => {
  it("clamps saved strength and steps by 0.05 inside 0.1 to 0.5", () => {
    assert.equal(clampPickSpan(1), 0.5);
    assert.equal(clampPickSpan(0.01), 0.1);
    assert.equal(clampPickSpan(0.33), 0.33);
    assert.equal(clampPickSpan(Number.NaN), PICK_SPAN_DEFAULT);
    assert.equal(stepPickSpan(0.2, 1), 0.25);
    assert.equal(stepPickSpan(0.2, -1), 0.15);
    assert.equal(stepPickSpan(0.1, -1), 0.1);
    assert.equal(stepPickSpan(0.5, 1), 0.5);
    assert.equal(createPickMarker(1).span, 0.1);
  });

  it("shows each saved direction and stamps the shared brush in logical cells", () => {
    assert.equal(pickDirectionMark(0), "→");
    assert.equal(pickDirectionMark(Math.PI / 2), "↓");
    assert.equal(pickDirectionMark(Math.PI), "←");
    assert.equal(pickDirectionMark(Math.PI * 1.5), "↑");
    assert.deepEqual(brushCells(2, 2, 1, 8, 8), [{ x: 2, y: 2 }]);
    assert.equal(brushCells(1, 1, 3, 8, 8).length, 9);
    assert.deepEqual(brushCells(0, 0, 3, 8, 8).map((cell) => `${cell.x},${cell.y}`), ["0,0", "1,0", "0,1", "1,1"]);
    const kept = normalizeDotPicks({
      markers: [{ id: 8, kind: "push", pace: "normal", u: 0.5, v: 0.5, radius: 0.22, angle: 0, span: 0.25, cells: [{ x: 2, y: 2 }] }],
    });
    assert.equal(kept?.[0]?.span, 0.25);
  });

  it("lights the saved direction and keeps a pen stroke continuous", () => {
    assert.equal(pickDirectionLabel(0), "右");
    assert.equal(pickDirectionLabel(Math.PI / 2), "下");
    assert.equal(pickDirectionLabel(Math.PI), "左");
    assert.equal(pickDirectionLabel(Math.PI * 1.5), "上");
    const stroke = cellsAlong(0, 0, 3, 1);
    assert.deepEqual(stroke[0], { x: 0, y: 0 });
    assert.deepEqual(stroke[stroke.length - 1], { x: 3, y: 1 });
    assert.ok(stroke.length >= 4);
  });

  it("loads an old strength of 1 as 0.5 without dropping the marker", () => {
    const loaded = normalizeDotPicks({
      markers: [{ id: 4, kind: "push", pace: "normal", u: 0.5, v: 0.5, radius: 0.22, angle: Math.PI, span: 1, cells: [{ x: 1, y: 1 }] }],
    });
    assert.equal(loaded?.[0]?.span, 0.5);
    assert.equal(pickDirectionLabel(loaded?.[0]?.angle ?? 0), "左");
    assert.deepEqual(loaded?.[0]?.cells, [{ x: 1, y: 1 }]);
  });

  it("copies a marker without sharing its cells or arrows", () => {
    const source = marker({
      id: 2,
      angle: Math.PI / 2,
      span: 0.3,
      cells: [{ x: 1, y: 1 }],
      arrows: [{ id: 4, u: 0.2, v: 0.3, angle: Math.PI / 2, span: 0.3 }],
    });
    const copy = duplicatePickMarker([source], 2);
    assert.ok(copy);
    assert.notEqual(copy.id, source.id);
    assert.deepEqual(copy.cells, source.cells);
    assert.equal(copy.angle, source.angle);
    assert.equal(copy.span, source.span);
    assert.equal(copy.arrows?.[0]?.angle, Math.PI / 2);
    assert.notEqual(copy.arrows, source.arrows);
    copy.cells.push({ x: 9, y: 9 });
    if (copy.arrows?.[0]) copy.arrows[0].span = 0.5;
    assert.deepEqual(source.cells, [{ x: 1, y: 1 }]);
    assert.equal(source.arrows?.[0]?.span, 0.3);
  });

  it("lets an arrow move only its own marker and averages two arrows", () => {
    const aimed = marker({
      id: 1,
      span: 1,
      angle: Math.PI,
      cells: [{ x: 2, y: 2 }],
      arrows: [{ id: 1, u: 0.2, v: 0.2, angle: 0, span: 0.1 }],
    });
    const other = marker({ id: 2, span: 1, angle: 0, cells: [{ x: 5, y: 2 }] });
    const alone = markerCellShifts({ ...aimed, angle: 0, span: 0.1 }, PEAK, 100, 100, 8, 8);
    const otherShift = markerCellShifts(other, PEAK, 100, 100, 8, 8);
    const mixed = pickShiftOverride([aimed, other], PEAK, 8, 8, 100, 100);
    assert.equal(mixed?.shifts[(2 * 8 + 2) * 2], alone.get("2,2")?.x);
    assert.equal(mixed?.shifts[(2 * 8 + 5) * 2], otherShift.get("5,2")?.x);
    const pair = marker({
      id: 3,
      span: 1,
      cells: [{ x: 3, y: 3 }],
      arrows: [
        { id: 1, u: 0.2, v: 0.2, angle: 0, span: 1 },
        { id: 2, u: 0.8, v: 0.2, angle: Math.PI, span: 1 },
      ],
    });
    const right = markerCellShifts({ ...pair, angle: 0, span: 1 }, PEAK, 100, 100, 8, 8).get("3,3");
    const left = markerCellShifts({ ...pair, angle: Math.PI, span: 1 }, PEAK, 100, 100, 8, 8).get("3,3");
    const both = pickShiftOverride([pair], PEAK, 8, 8, 100, 100);
    assert.equal(both?.shifts[(3 * 8 + 3) * 2], ((right?.x ?? 0) + (left?.x ?? 0)) / 2);
    const born = createPickArrow(aimed, 0.4, 0.6);
    assert.equal(born.angle, aimed.angle);
    assert.equal(born.span, 0.5);
    const stored = normalizeDotPicks({
      markers: [{ id: 1, kind: "push", pace: "normal", u: 0.5, v: 0.5, radius: 0.2, angle: 0, span: 0.2, cells: [{ x: 1, y: 1 }], arrows: [born] }],
    });
    assert.equal(stored?.[0]?.arrows?.[0]?.u, 0.4);
    assert.equal(stored?.[0]?.arrows?.[0]?.span, 0.5);
  });

  it("moves one logical cell at span 0.1 and keeps the 45 percent tail", () => {
    const weak = marker({ span: 0.1, radius: 0.22, angle: 0, cells: [{ x: 2, y: 2 }, { x: 8, y: 2 }] });
    const shifts = pickShiftOverride([weak], PEAK, 32, 32, 256, 256);
    assert.ok(shifts);
    const cell = 256 / 32;
    const lead = (shifts.shifts[(2 * 32 + 8) * 2] ?? 0) / cell;
    const tail = (shifts.shifts[(2 * 32 + 2) * 2] ?? 0) / cell;
    assert.ok(lead > 0.99 && lead < 1.01);
    assert.ok(Math.abs(tail / lead - DOT_PICK_TRAIL) < 0.02);
    const strong = marker({ span: 0.5, radius: 0.05, angle: 0, cells: [{ x: 4, y: 4 }] });
    const big = pickShiftOverride([strong], PEAK, 16, 16, 400, 200);
    assert.ok(big);
    const moved = (big.shifts[(4 * 16 + 4) * 2] ?? 0) / (400 / 16);
    assert.ok(moved > 4.9 && moved < 5.1);
    assert.equal(big.shifts[(4 * 16 + 4) * 2 + 1] ?? 0, 0);
  });
});

describe("dot pick paint", () => {
  const disp = new Float32Array(PURU_GRID * PURU_GRID * 2);

  it("draws a moved dot over an unselected dot and restores it on the next frame", () => {
    const image = blank(8, 8);
    paint(image, 0, 0, 8, [255, 0, 0, 255]);
    paint(image, 1, 0, 8, [0, 0, 255, 255]);
    const source = image.slice();
    const picks = [marker({ radius: 0.25, span: 0.1, cells: [{ x: 0, y: 0 }] })];
    const moved = paintDotDeform(image, 8, 8, 8, 8, disp, 8, 8, pickShiftOverride(picks, PEAK, 8, 8, 8, 8));
    assert.deepEqual(read(moved.rgba, 1, 0, 8), [255, 0, 0, 255]);
    assert.equal(read(moved.rgba, 0, 0, 8)[3], 0);
    assert.deepEqual(Array.from(image), Array.from(source));
    const back = paintDotDeform(image, 8, 8, 8, 8, disp, 8, 8, pickShiftOverride(picks, 0, 8, 8, 8, 8));
    assert.deepEqual(read(back.rgba, 0, 0, 8), [255, 0, 0, 255]);
    assert.deepEqual(read(back.rgba, 1, 0, 8), [0, 0, 255, 255]);
  });

  it("keeps one source color when two selected dots land together", () => {
    const image = blank(8, 8);
    paint(image, 0, 0, 8, [255, 0, 0, 255]);
    paint(image, 2, 0, 8, [0, 255, 0, 255]);
    const picks = [
      marker({ id: 1, radius: 0.25, span: 0.1, angle: 0, cells: [{ x: 0, y: 0 }] }),
      marker({ id: 2, radius: 0.25, span: 0.1, angle: Math.PI, cells: [{ x: 2, y: 0 }] }),
    ];
    const moved = paintDotDeform(image, 8, 8, 8, 8, disp, 8, 8, pickShiftOverride(picks, PEAK, 8, 8, 8, 8));
    const landed = read(moved.rgba, 1, 0, 8);
    assert.deepEqual(landed, [255, 0, 0, 255]);
    assert.equal(read(moved.rgba, 0, 0, 8)[3], 0);
    assert.equal(read(moved.rgba, 2, 0, 8)[3], 0);
  });

  it("bridges a 2-cell split and does not close a 4-cell split", () => {
    const width = 16;
    const image = blank(width, width);
    paint(image, 0, 0, width, [10, 0, 0, 255]);
    paint(image, 1, 0, width, [80, 0, 0, 255]);
    const run = (span: number) => {
      const picks = [marker({ span, cells: [{ x: 1, y: 0 }] })];
      return paintDotDeform(image, width, width, width, width, disp, width, width, pickShiftOverride(picks, PEAK, width, width, width, width));
    };
    const short = run(0.2);
    assert.deepEqual(read(short.rgba, 0, 0, width), [10, 0, 0, 255]);
    assert.ok(read(short.rgba, 1, 0, width)[3] > 0);
    assert.ok(read(short.rgba, 2, 0, width)[3] > 0);
    assert.deepEqual(read(short.rgba, 3, 0, width), [80, 0, 0, 255]);
    const long = run(0.4);
    assert.deepEqual(read(long.rgba, 0, 0, width), [10, 0, 0, 255]);
    assert.equal(read(long.rgba, 2, 0, width)[3], 0);
    assert.equal(read(long.rgba, 3, 0, width)[3], 0);
    assert.equal(read(long.rgba, 4, 0, width)[3], 0);
    assert.deepEqual(read(long.rgba, 5, 0, width), [80, 0, 0, 255]);
  });

  it("leaves an unselected dot where it started", () => {
    const image = blank(80, 80);
    paint(image, 4, 4, 80, [9, 8, 7, 255]);
    paint(image, 6, 4, 80, [1, 2, 3, 255]);
    const picks = [marker({ radius: 0.2, span: 0.8, cells: [{ x: 6, y: 4 }] })];
    const moved = paintDotDeform(image, 80, 80, 80, 80, disp, 80, 80, pickShiftOverride(picks, PEAK, 80, 80, 80, 80));
    assert.deepEqual(read(moved.rgba, 4, 4, 80), [9, 8, 7, 255]);
    assert.deepEqual(read(moved.rgba, 14, 4, 80), [1, 2, 3, 255]);
  });
});

describe("dot pick slide", () => {
  it("moves every selected cell by the push lead, and keeps an old marker on the push spread", () => {
    const cells = [
      { x: 0, y: 2 },
      { x: 4, y: 2 },
    ];
    const push = marker({ cells, span: 0.2, angle: 0 });
    const slide = marker({ cells, span: 0.2, angle: 0, motion: "slide" });
    const drawn = 0.2 * 100;
    const pose = vectorMotion({ ...push, span: 1 }, PEAK, drawn);
    const pushed = markerCellShifts(push, PEAK, 100, 100);
    const slid = markerCellShifts(slide, PEAK, 100, 100);
    const lead = pushed.get("4,2");
    const tail = pushed.get("0,2");
    assert.ok(lead && tail && tail.x < lead.x);
    assert.equal(slid.get("0,2")?.x, pose.x * 0.2);
    assert.equal(slid.get("4,2")?.x, slid.get("0,2")?.x);
    assert.equal(slid.get("0,2")?.y, 0);
    assert.equal(slid.get("0,2")?.x, lead.x);
    assert.equal(pickMotion(push), "push");
  });

  it("slides along an arbitrary angle without changing the push math", () => {
    const cells = [
      { x: 1, y: 1 },
      { x: 5, y: 4 },
    ];
    const angle = Math.PI / 5;
    const push = marker({ cells, span: 0.3, angle });
    const slide = marker({ cells, span: 0.3, angle, motion: "slide" });
    const pushed = markerCellShifts(push, PEAK, 100, 100);
    const slid = markerCellShifts(slide, PEAK, 100, 100, 8, 8);
    assert.notEqual(pushed.get("1,1")?.x, pushed.get("5,4")?.x);
    assert.equal(slid.get("1,1")?.x, slid.get("5,4")?.x);
    assert.equal(slid.get("1,1")?.y, slid.get("5,4")?.y);
    assert.ok((slid.get("1,1")?.x ?? 0) !== 0 || (slid.get("1,1")?.y ?? 0) !== 0);
    const override = pickShiftOverride([slide], PEAK, 8, 8, 100, 100);
    const ax = (1 * 8 + 1) * 2;
    const bx = (4 * 8 + 5) * 2;
    assert.equal(override?.shifts[ax], override?.shifts[bx]);
    assert.equal(override?.shifts[ax + 1], override?.shifts[bx + 1]);
    assert.ok(Math.abs((override?.shifts[ax] ?? 0) - (slid.get("1,1")?.x ?? 0)) < 1e-4);
    assert.ok(Math.abs((override?.shifts[ax + 1] ?? 0) - (slid.get("1,1")?.y ?? 0)) < 1e-4);
  });

  it("reads a missing motion as push and keeps slide when it was saved", () => {
    const legacy = normalizeDotPicks({
      markers: [{ id: 1, kind: "push", pace: "normal", u: 0.2, v: 0.8, radius: 0.22, angle: 0.4, span: 0.25, cells: [{ x: 1, y: 1 }] }],
    });
    assert.equal(legacy?.[0]?.motion, undefined);
    assert.equal(pickMotion(legacy?.[0]), "push");
    const saved = normalizeDotPicks({
      markers: [{ id: 2, kind: "push", pace: "normal", u: 0.2, v: 0.8, radius: 0.22, angle: 0.4, span: 0.25, motion: "slide", cells: [{ x: 2, y: 3 }] }],
    });
    assert.equal(saved?.[0]?.motion, "slide");
    assert.equal(saved?.[0]?.u, 0.2);
    const junk = normalizeDotPicks({
      markers: [{ id: 3, kind: "push", pace: "normal", u: 0.5, v: 0.5, radius: 0.22, angle: 0, span: 0.2, motion: "orbit", cells: [] }],
    });
    assert.equal(junk?.[0]?.motion, undefined);
    assert.equal(pickMotion(junk?.[0]), "push");
  });

  it("fills only the connected opaque cells and selects every painted dot", () => {
    const opaque = (x: number, y: number) => (x === 0 && y === 0) || (x === 1 && y === 0) || (x === 0 && y === 1) || (x === 2 && y === 2);
    assert.deepEqual(
      floodPickCells(0, 0, 3, 3, opaque).map((cell) => `${cell.x},${cell.y}`),
      ["0,0", "1,0", "0,1"],
    );
    assert.deepEqual(floodPickCells(2, 2, 3, 3, opaque), [{ x: 2, y: 2 }]);
    assert.deepEqual(floodPickCells(1, 1, 3, 3, opaque), []);
    assert.deepEqual(
      opaquePickCells(3, 3, opaque).map((cell) => `${cell.x},${cell.y}`),
      ["0,0", "1,0", "0,1", "2,2"],
    );
  });
});

describe("dot pick storage", () => {
  it("keeps each image's selection separate from vector markers", () => {
    const picks = withPickCells(createPickMarker(3), [{ x: 1, y: 2 }, { x: 1, y: 2 }, { x: 4, y: 2 }], "add");
    const first = normalizeMeta({
      id: "a",
      mime: "image/png",
      vectors: { markers: [{ id: 1, kind: "push", pace: "normal", u: 0.2, v: 0.2, radius: 0.2, angle: 0 }] },
      dotPicks: { markers: [picks] },
    });
    const second = normalizeMeta({ id: "b", mime: "image/png" });
    assert.equal(first?.dotPicks?.markers.length, 1);
    assert.deepEqual(first?.dotPicks?.markers[0]?.cells, [
      { x: 1, y: 2 },
      { x: 4, y: 2 },
    ]);
    assert.equal(first?.vectors?.markers.length, 1);
    assert.equal(second?.dotPicks, undefined);
    assert.equal(normalizeDotPicks({ markers: [{ id: 1, kind: "nope", u: 0, v: 0, radius: 0.2 }] })?.length, 0);
  });
});
