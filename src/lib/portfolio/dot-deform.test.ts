import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PURU_GRID, fillDisplacement, restBody, sampleShift } from "./purupuru.ts";
import { mergeDot } from "./dot-recipe.ts";
import { normalizeMeta } from "./logic.ts";
import { vectorOnMesh } from "./vector-marker.ts";
import {
  DOT_BOTH_MARK,
  DOT_BRIDGE_COLOR,
  DOT_COPY_MARK,
  DOT_DEBUG_GAP,
  DOT_DEBUG_SCALE,
  DOT_GAP_COLOR,
  DOT_HIT_COLOR,
  DOT_LOGIC,
  DOT_LOST_COLOR,
  continuityBridgeCells,
  chooseThinBridge,
  deformLogicalDots,
  detectShapeGaps,
  estimateFlowColor,
  extrapolateDotColor,
  dotDeformDebugSheet,
  dotFixtureCurve,
  dotFixtureFlat,
  dotFixtureBend,
  dotFixtureLine,
  dotFixtureRect,
  dotFixtureRegions,
  dotFixtureTail,
  dotsShouldStayContinuous,
  fillRatio,
  meshDisp,
  meshVertex,
  mixDotColor,
  opaqueCount,
  reviewShapeLinks,
  reviewDeformHoles,
  reviewLocalSplits,
  reviewSpanLinks,
  paintShapeGaps,
  paintLocalSplits,
  paintReviewedGaps,
  paintSpanGaps,
  paintDotDeform,
  pickCollisionWinner,
  resolveLogicalDots,
  logicalGridFromCols,
  dotWarpPaint,
  sampleMeshDisp,
  scaleMeshDisp,
  type DotDeformReport,
  type DotFillReport,
  type DotMove,
  type MeshDisp,
} from "./dot-deform.ts";

function fieldMesh(width: number, height: number, shift: (x: number, y: number) => { x: number; y: number }): MeshDisp {
  const cols = PURU_GRID;
  const data = new Float32Array(cols * cols * 2);
  for (let row = 0; row < cols; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const at = meshVertex({ cols, width, height, data }, col, row);
      const next = shift(at.x, at.y);
      const index = (row * cols + col) * 2;
      data[index] = next.x;
      data[index + 1] = next.y;
    }
  }
  return meshDisp(width, height, data, cols);
}

function colorAt(rgba: Uint8ClampedArray, width: number, x: number, y: number) {
  const index = (y * width + x) * 4;
  return { r: rgba[index], g: rgba[index + 1], b: rgba[index + 2], a: rgba[index + 3] };
}

describe("dot deform", () => {
  it("follows the photo mesh triangles and matches stored vertices", () => {
    const cols = 4;
    const data = new Float32Array(cols * cols * 2);
    const set = (col: number, row: number, x: number, y: number) => {
      const index = (row * cols + col) * 2;
      data[index] = x;
      data[index + 1] = y;
    };
    set(0, 0, 0, 0);
    set(1, 0, 0, 0);
    set(0, 1, 0, 0);
    set(1, 1, 10, 0);
    const mesh = meshDisp(30, 30, data, cols);
    const corner = meshVertex(mesh, 1, 1);
    assert.deepEqual(sampleMeshDisp(mesh, corner.x, corner.y), { x: 10, y: 0 });
    const inside = sampleMeshDisp(mesh, corner.x * 0.8, corner.y * 0.8);
    assert.ok(Math.abs(inside.x - 6) < 1e-9);
    const bilinear = 0.8 * 0.8 * 10;
    assert.notEqual(inside.x, bilinear);
  });

  it("reads a puru displacement grid without changing the dot color", () => {
    const width = 32;
    const height = 32;
    const marker = { id: 1, kind: "soft" as const, u: 0.5, v: 0.5, radius: 0.45, view: 1 };
    const body = { ...restBody(), ox: 8, oy: -4, os: 0 };
    const data = new Float32Array(PURU_GRID * PURU_GRID * 2);
    fillDisplacement([marker], [body], width, height, data);
    const mesh = meshDisp(width, height, data);
    const x = (10 / (PURU_GRID - 1)) * width;
    const y = (12 / (PURU_GRID - 1)) * height;
    const direct = sampleShift([marker], [body], x, y, width, height);
    const stored = data[(12 * PURU_GRID + 10) * 2] ?? 0;
    assert.ok(Math.abs(stored - direct.x) < 1e-5);
    assert.equal(sampleMeshDisp(mesh, x, y).x, stored);
    assert.equal(sampleMeshDisp(mesh, x, y).y, data[(12 * PURU_GRID + 10) * 2 + 1]);
    const vector = { id: 2, kind: "push" as const, pace: "normal" as const, angle: 0, span: 1, u: 0.5, v: 0.5, radius: 0.4, view: 1 };
    const extra = vectorOnMesh([vector], [marker], 0, x, y, width, height);
    data[(12 * PURU_GRID + 10) * 2] = stored + extra.x;
    data[(12 * PURU_GRID + 10) * 2 + 1] = (data[(12 * PURU_GRID + 10) * 2 + 1] ?? 0) + extra.y;
    const withVector = sampleMeshDisp(mesh, x, y);
    assert.equal(withVector.x, stored + extra.x);
  });

  it("slides a solid block by one cell and leaves a trailing gap", () => {
    const source = dotFixtureRect();
    const mesh = fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 1, y: 0 }));
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, mesh);
    assert.equal(report.counts.sourceOpaque, 80);
    assert.equal(report.counts.placed, 80);
    assert.equal(report.counts.outside, 0);
    assert.equal(report.counts.occupied, 80);
    assert.equal(report.counts.collisions, 0);
    assert.equal(report.counts.newGaps, 8);
    assert.equal(report.counts.originalClear, DOT_LOGIC * DOT_LOGIC - 80);
    assert.equal(report.moves.length, report.counts.sourceOpaque);
    assert.deepEqual(colorAt(report.image, DOT_LOGIC, 9, 12), colorAt(source, DOT_LOGIC, 8, 12));
    assert.equal(colorAt(report.image, DOT_LOGIC, 8, 12).a, 0);
    assert.equal(report.newGap[12 * DOT_LOGIC + 8], 1);
    assert.equal(report.originalClear[12 * DOT_LOGIC + 8], 0);
    assert.equal(report.originalClear[12 * DOT_LOGIC + 7], 1);
    assert.equal(report.newGap[12 * DOT_LOGIC + 7], 0);
    const gap = report.gaps.find((cell) => cell.x === 8 && cell.y === 12);
    assert.ok(gap);
    assert.deepEqual(gap.source.color, { r: 220, g: 48, b: 72, a: 255 });
    assert.equal(gap.dirX, 1);
    assert.equal(gap.dirY, 0);
    assert.deepEqual(gap.after, { r: 220, g: 48, b: 72, a: 255 });
    assert.equal(gap.touchesOriginalClear, true);
    for (const move of report.moves) {
      assert.equal(move.dx, move.sx + 1);
      assert.equal(move.dy, move.sy);
      assert.deepEqual(move.color, colorAt(source, DOT_LOGIC, move.sx, move.sy));
    }
  });

  it("keeps one logical dot when the bitmap is a nearest-neighbor enlargement", () => {
    const logical = dotFixtureRect();
    const scale = 2;
    const image = new Uint8ClampedArray(DOT_LOGIC * scale * DOT_LOGIC * scale * 4);
    for (let y = 0; y < DOT_LOGIC; y += 1) {
      for (let x = 0; x < DOT_LOGIC; x += 1) {
        const color = colorAt(logical, DOT_LOGIC, x, y);
        for (let py = 0; py < scale; py += 1) {
          for (let px = 0; px < scale; px += 1) {
            const index = ((y * scale + py) * DOT_LOGIC * scale + (x * scale + px)) * 4;
            image[index] = color.r ?? 0;
            image[index + 1] = color.g ?? 0;
            image[index + 2] = color.b ?? 0;
            image[index + 3] = color.a ?? 0;
          }
        }
      }
    }
    const mesh = fieldMesh(DOT_LOGIC * scale, DOT_LOGIC * scale, () => ({ x: scale, y: 0 }));
    const report = deformLogicalDots(image, DOT_LOGIC * scale, DOT_LOGIC * scale, DOT_LOGIC, DOT_LOGIC, mesh);
    assert.equal(report.counts.sourceOpaque, 80);
    assert.equal(report.counts.occupied, 80);
    assert.equal(report.counts.collisions, 0);
    assert.deepEqual(colorAt(report.image, DOT_LOGIC, 9, 12), { r: 220, g: 48, b: 72, a: 255 });
  });

  it("records a pile-up without dropping the source dots", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    const colors = [
      { x: 10, y: 10, r: 200, g: 20, b: 20 },
      { x: 11, y: 10, r: 20, g: 180, b: 40 },
      { x: 10, y: 11, r: 20, g: 40, b: 200 },
      { x: 11, y: 11, r: 230, g: 210, b: 40 },
    ];
    for (const color of colors) {
      const index = (color.y * DOT_LOGIC + color.x) * 4;
      source[index] = color.r;
      source[index + 1] = color.g;
      source[index + 2] = color.b;
      source[index + 3] = 255;
    }
    const mesh = fieldMesh(DOT_LOGIC, DOT_LOGIC, (x, y) => ({ x: 10.5 - x, y: 10.5 - y }));
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, mesh);
    assert.equal(report.counts.sourceOpaque, 4);
    assert.equal(report.counts.collisions, 1);
    assert.equal(report.counts.collisionDots, 4);
    assert.equal(report.counts.occupied, 1);
    assert.equal(report.counts.newGaps, 3);
    const hit = report.collisions[0];
    assert.ok(hit);
    assert.equal(hit.x, 10);
    assert.equal(hit.y, 10);
    assert.equal(hit.dots.length, 4);
    assert.equal(hit.dots[hit.winner]?.sx, 10);
    assert.equal(hit.dots[hit.winner]?.sy, 10);
    assert.deepEqual(colorAt(report.image, DOT_LOGIC, 10, 10), { r: 200, g: 20, b: 20, a: 255 });
    assert.equal(report.originalClear[10 * DOT_LOGIC + 10], 0);
    assert.equal(report.newGap[10 * DOT_LOGIC + 11], 1);
  });

  it("prefers the dot nearest the cell center", () => {
    const near = { sx: 0, sy: 2, lx: 3.1, ly: 4.1, dx: 3, dy: 4, inside: true, color: { r: 1, g: 0, b: 0, a: 10 }, shiftX: 0, shiftY: 0 };
    const far = { sx: 0, sy: 0, lx: 3.8, ly: 4.8, dx: 3, dy: 4, inside: true, color: { r: 0, g: 1, b: 0, a: 255 }, shiftX: 0, shiftY: 0 };
    assert.equal(pickCollisionWinner([far, near] as DotMove[]), 1);
  });

  it("opens gaps in a stretched color line and keeps each source color", () => {
    const source = dotFixtureLine();
    const mesh = fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 16) * 0.45, y: 0 }));
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, mesh);
    assert.equal(report.counts.sourceOpaque, 20);
    assert.equal(report.moves.length, 20);
    assert.ok(report.counts.newGaps > 0);
    assert.equal(report.counts.collisions, 0);
    const left = report.moves.find((move) => move.sx === 6 && move.sy === 16);
    const right = report.moves.find((move) => move.sx === 25 && move.sy === 16);
    assert.ok(left && right);
    assert.ok(left.dx < left.sx);
    assert.ok(right.dx > right.sx);
    for (const move of report.moves) assert.deepEqual(move.color, colorAt(source, DOT_LOGIC, move.sx, move.sy));
    const gap = report.gaps.find((cell) => cell.after && cell.before);
    assert.ok(gap);
    assert.notEqual(gap.before?.r, gap.after?.r);
    assert.equal(gap.touchesOriginalClear, true);
  });

  it("tracks a curve and a tapered limb without splitting dots", () => {
    const curve = deformLogicalDots(
      dotFixtureCurve(),
      DOT_LOGIC,
      DOT_LOGIC,
      DOT_LOGIC,
      DOT_LOGIC,
      fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: 0, y: (x - 16) * 0.2 })),
    );
    const tail = deformLogicalDots(
      dotFixtureTail(),
      DOT_LOGIC,
      DOT_LOGIC,
      DOT_LOGIC,
      DOT_LOGIC,
      fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: ((x - 3.5) * 4) / 23, y: 0 })),
    );
    for (const report of [curve, tail]) {
      assert.equal(report.moves.length, report.counts.sourceOpaque);
      assert.equal(report.counts.placed + report.counts.outside, report.counts.sourceOpaque);
      assert.ok(report.counts.occupied <= report.counts.placed);
      const sources = new Set(report.moves.map((move) => `${move.sx},${move.sy}`));
      assert.equal(sources.size, report.moves.length);
    }
    assert.equal(opaqueCount(dotFixtureCurve()), curve.counts.sourceOpaque);
    assert.equal(opaqueCount(dotFixtureTail()), 24);
    const root = tail.moves.find((move) => move.sx === 3);
    const tip = tail.moves.find((move) => move.sx === 26);
    assert.ok(root && tip);
    assert.equal(root.dx, 3);
    assert.ok(tip.dx > root.dx);
    assert.ok(tail.counts.newGaps > 0 || tail.counts.collisions > 0);
    const sheet = dotDeformDebugSheet(dotFixtureRect(), deformLogicalDots(dotFixtureRect(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 1, y: 0 }))));
    const gapPanel = 3 * (DOT_LOGIC * DOT_DEBUG_SCALE + DOT_DEBUG_GAP);
    assert.deepEqual(colorAt(sheet.rgba, sheet.width, gapPanel + 8 * DOT_DEBUG_SCALE, 12 * DOT_DEBUG_SCALE), DOT_GAP_COLOR);
    const hitSource = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    hitSource[(10 * DOT_LOGIC + 10) * 4 + 3] = 255;
    hitSource[(10 * DOT_LOGIC + 11) * 4 + 3] = 255;
    const hit = deformLogicalDots(hitSource, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: 10.5 - x, y: 0 })));
    const hitSheet = dotDeformDebugSheet(hitSource, hit);
    const hitPanel = 4 * (DOT_LOGIC * DOT_DEBUG_SCALE + DOT_DEBUG_GAP);
    assert.equal(hit.counts.collisions, 1);
    assert.deepEqual(colorAt(hitSheet.rgba, hitSheet.width, hitPanel + 10 * DOT_DEBUG_SCALE, 10 * DOT_DEBUG_SCALE), DOT_HIT_COLOR);
  });
});

function stamp(report: DotDeformReport) {
  return report.moves.map((move) => [move.sx, move.sy, move.dx, move.dy, move.inside, move.color.r, move.color.g, move.color.b, move.color.a]);
}

function paintDot(rgba: Uint8ClampedArray, x: number, y: number, color: { r: number; g: number; b: number; a: number }) {
  const index = (y * DOT_LOGIC + x) * 4;
  rgba[index] = color.r;
  rgba[index + 1] = color.g;
  rgba[index + 2] = color.b;
  rgba[index + 3] = color.a;
}

describe("dot deform gaps", () => {
  it("links an edge and a thin diagonal, but not a solid corner", () => {
    const solid = (x: number, y: number) => x >= 0 && x <= 1 && y >= 0 && y <= 1;
    assert.equal(dotsShouldStayContinuous({ sx: 0, sy: 0 }, { sx: 1, sy: 0 }, solid), true);
    assert.equal(dotsShouldStayContinuous({ sx: 0, sy: 0 }, { sx: 1, sy: 1 }, solid), false);
    const thin = (x: number, y: number) => (x === 0 && y === 0) || (x === 1 && y === 1);
    assert.equal(dotsShouldStayContinuous({ sx: 0, sy: 0 }, { sx: 1, sy: 1 }, thin), true);
    const kissing = (x: number, y: number) => (x <= 1 && y <= 1) || (x >= 2 && y >= 2);
    assert.equal(dotsShouldStayContinuous({ sx: 1, sy: 1 }, { sx: 2, sy: 2 }, kissing), false);
    assert.equal(dotsShouldStayContinuous({ sx: 0, sy: 0 }, { sx: 4, sy: 0 }, () => true), false);
  });

  it("asks for the cells between destinations, and only one elbow", () => {
    const open = () => true;
    assert.deepEqual(continuityBridgeCells({ x: 2, y: 4 }, { x: 6, y: 4 }, "ortho", open), [
      { x: 3, y: 4 },
      { x: 4, y: 4 },
      { x: 5, y: 4 },
    ]);
    assert.deepEqual(continuityBridgeCells({ x: 2, y: 4 }, { x: 3, y: 4 }, "ortho", open), []);
    assert.deepEqual(continuityBridgeCells({ x: 0, y: 0 }, { x: 1, y: 1 }, "diag", open), []);
    assert.deepEqual(continuityBridgeCells({ x: 0, y: 0 }, { x: 1, y: 1 }, "ortho", open), [{ x: 1, y: 0 }]);
    assert.deepEqual(continuityBridgeCells({ x: 0, y: 0 }, { x: 1, y: 1 }, "ortho", open, (x, y) => x === 1 && y === 0), []);
    assert.deepEqual(continuityBridgeCells({ x: 0, y: 0 }, { x: 1, y: 1 }, "ortho", (x, y) => y === 1, () => false), [{ x: 0, y: 1 }]);
  });

  it("keeps the stage-1 slide and does not treat the clear sea as a fill", () => {
    const source = dotFixtureRect();
    const mesh = fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 1, y: 0 }));
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, mesh);
    const moves = stamp(report);
    const image = new Uint8ClampedArray(report.image);
    const fills = detectShapeGaps(report);
    assert.deepEqual(stamp(report), moves);
    assert.deepEqual(report.image, image);
    assert.equal(report.counts.newGaps, 8);
    assert.equal(fills.counts.originalDots, 80);
    assert.equal(fills.counts.A, 8);
    assert.equal(fills.counts.B, 0);
    assert.equal(fills.counts.C, 0);
    assert.equal(fills.candidates.every((cell) => cell.originallyOpaque), true);
    assert.equal(fills.candidates.some((cell) => cell.x === 0 && cell.y === 0), false);
    const gap = fills.candidates.find((cell) => cell.x === 8 && cell.y === 12);
    assert.ok(gap);
    assert.equal(gap.kind, "A");
    assert.equal(gap.dirX, 1);
    assert.equal(gap.dirY, 0);
    assert.equal(gap.before, null);
    assert.deepEqual(gap.after, { r: 220, g: 48, b: 72, a: 255 });
    assert.equal(report.image[(12 * DOT_LOGIC + 8) * 4 + 3], 0);
  });

  it("separates a vacated cell from the transparent cell between two dots", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(source, 10, 8, { r: 200, g: 20, b: 20, a: 255 });
    paintDot(source, 11, 8, { r: 20, g: 80, b: 220, a: 255 });
    const mesh = fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 10.5) * 2, y: 0 }));
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, mesh);
    const fills = detectShapeGaps(report);
    assert.equal(fills.counts.A, 1);
    assert.equal(fills.counts.B, 1);
    assert.equal(fills.counts.C, 0);
    const vacated = fills.candidates.find((cell) => cell.kind === "A");
    const bridge = fills.candidates.find((cell) => cell.kind === "B");
    assert.ok(vacated && bridge);
    assert.equal(vacated.originallyOpaque, true);
    assert.equal(bridge.originallyOpaque, false);
    assert.deepEqual(bridge.colors.map((color) => color.r).sort((a, b) => a - b), [20, 200]);
    assert.equal(bridge.anchors.length, 2);
    assert.deepEqual(bridge.anchors.map((anchor) => anchor.sx).sort((a, b) => a - b), [10, 11]);
    assert.equal(report.image[(bridge.y * DOT_LOGIC + bridge.x) * 4 + 3], 0);
    assert.equal(fills.candidates.some((cell) => cell.x === 0 && cell.y === 0), false);
  });

  it("records both colors on a stretched line without filling the clear sea", () => {
    const source = dotFixtureLine();
    const mesh = fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 16) * 0.45, y: 0 }));
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, mesh);
    const fills = detectShapeGaps(report);
    assert.equal(fills.counts.A + fills.counts.C, report.counts.newGaps);
    assert.equal(fills.counts.C, 0);
    assert.ok(fills.counts.B > 0);
    assert.ok(fills.candidates.filter((cell) => cell.kind === "B").every((cell) => cell.originallyOpaque === false));
    const flanked = fills.candidates.find((cell) => cell.before && cell.after && cell.before.r !== cell.after.r);
    assert.ok(flanked);
    assert.ok(flanked.anchors.length >= 2);
    assert.equal(fills.counts.total < report.counts.originalClear, true);
    assert.equal(fills.candidates.some((cell) => cell.y !== 16), false);
  });

  it("keeps a one-sided curve gap and does not fill distant clear cells", () => {
    const report = deformLogicalDots(
      dotFixtureCurve(),
      DOT_LOGIC,
      DOT_LOGIC,
      DOT_LOGIC,
      DOT_LOGIC,
      fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: 0, y: (x - 16) * 0.2 })),
    );
    const fills = detectShapeGaps(report);
    assert.equal(fills.counts.A + fills.counts.C, report.counts.newGaps);
    assert.equal(fills.counts.originalDots, report.moves.length);
    const sided = fills.candidates.find((cell) => (cell.before === null) !== (cell.after === null));
    assert.ok(sided);
    assert.equal(fills.candidates.some((cell) => cell.x === 0 && cell.y === 0), false);
    assert.ok(fills.counts.total < report.counts.originalClear);
    for (const cell of fills.candidates) assert.equal(report.image[(cell.y * DOT_LOGIC + cell.x) * 4 + 3], 0);
  });

  it("keeps the root and tip colors on a tapered limb", () => {
    const source = dotFixtureTail();
    const report = deformLogicalDots(
      source,
      DOT_LOGIC,
      DOT_LOGIC,
      DOT_LOGIC,
      DOT_LOGIC,
      fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: ((x - 3.5) * 4) / 23, y: 0 })),
    );
    const root = report.moves.find((move) => move.sx === 3);
    const tip = report.moves.find((move) => move.sx === 26);
    assert.ok(root && tip);
    assert.equal(root.dx, 3);
    const fills = detectShapeGaps(report);
    assert.equal(root.dx, 3);
    assert.equal(fills.counts.A + fills.counts.C, report.counts.newGaps);
    const flanked = fills.candidates.find((cell) => cell.colors.length >= 2 && cell.colors[0] && cell.colors[1] && cell.colors[0].r !== cell.colors[1].r);
    assert.ok(flanked);
    const sources = flanked.anchors.map((anchor) => anchor.sx);
    assert.ok(Math.min(...sources) < Math.max(...sources));
    assert.equal(fills.candidates.some((cell) => cell.y !== 18), false);
  });

  it("counts the puru tears separately from bridges outside the old block", () => {
    const source = dotFixtureRect();
    const marker = { id: 1, kind: "soft" as const, u: 0.5, v: 0.5, radius: 0.4, view: 1 };
    const body = { ...restBody(), ox: 6, oy: 2, os: 0 };
    const data = new Float32Array(PURU_GRID * PURU_GRID * 2);
    fillDisplacement([marker], [body], DOT_LOGIC, DOT_LOGIC, data);
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, meshDisp(DOT_LOGIC, DOT_LOGIC, data));
    const moves = stamp(report);
    const fills = detectShapeGaps(report);
    assert.deepEqual(stamp(report), moves);
    assert.equal(report.counts.sourceOpaque, 80);
    assert.equal(report.counts.collisions, 0);
    assert.equal(report.counts.newGaps, 54);
    assert.equal(fills.counts.A, 54);
    assert.equal(fills.counts.C, 0);
    assert.equal(fills.counts.originalDots, 80);
    assert.ok(fills.candidates.filter((cell) => cell.kind === "B").every((cell) => cell.originallyOpaque === false));
    assert.equal(fills.counts.total, fills.counts.A + fills.counts.B);
    assert.ok(fills.counts.total < report.counts.originalClear);
    for (const cell of fills.candidates) assert.equal(report.image[(cell.y * DOT_LOGIC + cell.x) * 4 + 3], 0);
  });

  it("marks an undrawn collision dot as its own kind of gap", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    const colors = [
      { x: 10, y: 10, r: 200, g: 20, b: 20 },
      { x: 11, y: 10, r: 20, g: 180, b: 40 },
      { x: 10, y: 11, r: 20, g: 40, b: 200 },
      { x: 11, y: 11, r: 230, g: 210, b: 40 },
    ];
    for (const color of colors) paintDot(source, color.x, color.y, { r: color.r, g: color.g, b: color.b, a: 255 });
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x, y) => ({ x: 10.5 - x, y: 10.5 - y })));
    const fills = detectShapeGaps(report);
    assert.equal(report.counts.collisions, 1);
    assert.equal(fills.counts.A, 0);
    assert.equal(fills.counts.B, 0);
    assert.equal(fills.counts.C, 3);
    assert.equal(report.image[(10 * DOT_LOGIC + 10) * 4], 200);
    const lost = fills.candidates.find((cell) => cell.x === 11 && cell.y === 10);
    assert.ok(lost);
    assert.equal(lost.kind, "C");
    assert.equal(lost.originallyOpaque, true);
    assert.equal(lost.colors.some((color) => color.r === 20 && color.g === 180), true);
    assert.equal(lost.colors.some((color) => color.r === 200 && color.g === 20), true);
    assert.equal(lost.anchors.some((anchor) => anchor.sx === 11 && anchor.sy === 10 && anchor.placed === false), true);
    const covered = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(covered, 10, 10, { r: 255, g: 0, b: 0, a: 255 });
    paintDot(covered, 11, 10, { r: 0, g: 0, b: 255, a: 255 });
    const pile = deformLogicalDots(covered, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: 11.5 - x, y: 0 })));
    const pileFills = detectShapeGaps(pile);
    assert.equal(pile.counts.collisions, 1);
    assert.equal(pile.image[(10 * DOT_LOGIC + 11) * 4], 255);
    assert.equal(pileFills.counts.C, 0);
    assert.equal(pileFills.counts.A, 1);
  });

  it("leaves a dot that rounded off the canvas recorded but not filled outside", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(source, 0, 0, { r: 10, g: 20, b: 30, a: 255 });
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: -8, y: 0 })));
    const fills = detectShapeGaps(report);
    assert.equal(report.counts.outside, 1);
    assert.equal(report.counts.placed, 0);
    assert.equal(report.moves[0]?.dx, -8);
    assert.equal(fills.counts.A, 1);
    assert.equal(fills.counts.B, 0);
    assert.equal(fills.counts.C, 0);
    assert.equal(fills.candidates[0]?.x, 0);
    assert.equal(fills.candidates[0]?.y, 0);
    assert.equal(fills.candidates.every((cell) => cell.x >= 0 && cell.y >= 0 && cell.x < DOT_LOGIC && cell.y < DOT_LOGIC), true);
    assert.equal(opaqueCount(report.image), 0);
  });

  it("does not bridge two dots that were never neighbors", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(source, 2, 4, { r: 255, g: 0, b: 0, a: 255 });
    paintDot(source, 14, 4, { r: 0, g: 0, b: 255, a: 255 });
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 8) * 0.8, y: 0 })));
    const fills = detectShapeGaps(report);
    assert.equal(fills.counts.B, 0);
    assert.equal(fills.candidates.some((cell) => cell.x === 8 && cell.y === 4), false);
  });

  it("paints bridge, collision-gap, and overlay panels without recoloring the moved dots", () => {
    const pair = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(pair, 10, 8, { r: 200, g: 20, b: 20, a: 255 });
    paintDot(pair, 11, 8, { r: 20, g: 80, b: 220, a: 255 });
    const report = deformLogicalDots(pair, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 10.5) * 2, y: 0 })));
    const fills = detectShapeGaps(report);
    const bridge = fills.candidates.find((cell) => cell.kind === "B");
    assert.ok(bridge);
    const sheet = dotDeformDebugSheet(pair, report);
    const stride = DOT_LOGIC * DOT_DEBUG_SCALE + DOT_DEBUG_GAP;
    assert.deepEqual(colorAt(sheet.rgba, sheet.width, 5 * stride + bridge.x * DOT_DEBUG_SCALE, bridge.y * DOT_DEBUG_SCALE), DOT_BRIDGE_COLOR);
    assert.deepEqual(colorAt(sheet.rgba, sheet.width, 7 * stride + bridge.x * DOT_DEBUG_SCALE, bridge.y * DOT_DEBUG_SCALE), DOT_BRIDGE_COLOR);
    assert.notDeepEqual(colorAt(sheet.rgba, sheet.width, 1 * stride + bridge.x * DOT_DEBUG_SCALE, bridge.y * DOT_DEBUG_SCALE), DOT_BRIDGE_COLOR);
    const pile = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(pile, 10, 10, { r: 200, g: 20, b: 20, a: 255 });
    paintDot(pile, 11, 10, { r: 20, g: 180, b: 40, a: 255 });
    paintDot(pile, 10, 11, { r: 20, g: 40, b: 200, a: 255 });
    paintDot(pile, 11, 11, { r: 230, g: 210, b: 40, a: 255 });
    const lost = deformLogicalDots(pile, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x, y) => ({ x: 10.5 - x, y: 10.5 - y })));
    const lostSheet = dotDeformDebugSheet(pile, lost);
    assert.deepEqual(colorAt(lostSheet.rgba, lostSheet.width, 6 * stride + 11 * DOT_DEBUG_SCALE, 10 * DOT_DEBUG_SCALE), DOT_LOST_COLOR);
    assert.deepEqual(colorAt(lostSheet.rgba, lostSheet.width, 7 * stride + 11 * DOT_DEBUG_SCALE, 10 * DOT_DEBUG_SCALE), DOT_LOST_COLOR);
  });
});

function between(value: number, left: number, right: number) {
  return value >= Math.min(left, right) && value <= Math.max(left, right);
}

describe("dot deform paint", () => {
  it("mixes each channel, including alpha, and clamps the ratio", () => {
    const red = { r: 255, g: 0, b: 0, a: 255 };
    const blue = { r: 0, g: 0, b: 255, a: 0 };
    assert.deepEqual(mixDotColor(red, blue, 0), red);
    assert.deepEqual(mixDotColor(red, blue, 1), blue);
    assert.deepEqual(mixDotColor(red, blue, 0.5), { r: 128, g: 0, b: 128, a: 128 });
    assert.deepEqual(mixDotColor(red, blue, 0.25), { r: 191, g: 0, b: 64, a: 191 });
    assert.deepEqual(mixDotColor(red, blue, 2), blue);
    assert.equal(fillRatio({ x: 4, y: 1 }, { x: 2, y: 1 }, { x: 6, y: 1 }), 0.5);
    assert.equal(fillRatio({ x: 3, y: 1 }, { x: 2, y: 1 }, { x: 6, y: 1 }), 0.25);
  });

  it("leaves the moved square's old column empty", () => {
    const source = dotFixtureRect();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 1, y: 0 })));
    const moves = stamp(report);
    const image = new Uint8ClampedArray(report.image);
    const painted = paintShapeGaps(report, detectShapeGaps(report));
    const stage3 = paintShapeGaps(report, detectShapeGaps(report), { trailCopy: true });
    assert.deepEqual(stamp(report), moves);
    assert.deepEqual(report.image, image);
    assert.deepEqual(painted.original, image);
    assert.equal(painted.counts.painted, 0);
    assert.equal(painted.counts.skippedTrail, 8);
    assert.equal(opaqueCount(painted.composite), 80);
    assert.equal(colorAt(painted.composite, DOT_LOGIC, 8, 12).a, 0);
    assert.deepEqual(colorAt(painted.composite, DOT_LOGIC, 9, 12), { r: 220, g: 48, b: 72, a: 255 });
    assert.equal(stage3.counts.copy, 8);
    assert.equal(opaqueCount(stage3.composite), 88);
  });

  it("builds stepwise colors between two landed dots", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(source, 10, 8, { r: 200, g: 20, b: 20, a: 255 });
    paintDot(source, 11, 8, { r: 20, g: 80, b: 220, a: 255 });
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 10.5) * 2, y: 0 })));
    const painted = paintShapeGaps(report, detectShapeGaps(report));
    const both = painted.dots.filter((dot) => dot.method === "both");
    assert.ok(both.length >= 1);
    for (const dot of both) {
      const from = dot.sources[0]?.color;
      const to = dot.sources[1]?.color;
      assert.ok(from && to);
      assert.deepEqual(dot.color, mixDotColor(from, to, dot.ratio));
      assert.ok(dot.ratio > 0 && dot.ratio < 1);
      assert.ok(between(dot.color.r, from.r, to.r));
    }
    const ordered = [...both].sort((left, right) => left.x - right.x);
    if (ordered.length >= 2) assert.ok((ordered[0]?.ratio ?? 0) < (ordered[1]?.ratio ?? 0));
    assert.equal(new Set(painted.dots.map((dot) => `${dot.x},${dot.y}`)).size, painted.dots.length);
    for (const move of report.moves) assert.deepEqual(move.color, colorAt(report.image, DOT_LOGIC, move.dx, move.dy));
  });

  it("interpolates the stretched line without painting off the candidate row", () => {
    const source = dotFixtureLine();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 16) * 0.45, y: 0 })));
    const fills = detectShapeGaps(report);
    const before = stamp(report);
    const painted = paintShapeGaps(report, fills);
    assert.deepEqual(stamp(report), before);
    assert.equal(painted.counts.both, fills.counts.total);
    assert.equal(painted.counts.copy, 0);
    assert.equal(painted.counts.extrapolate, 0);
    assert.equal(painted.counts.unpainted, 0);
    const stage3 = paintShapeGaps(report, fills, { trailCopy: true });
    for (const dot of painted.dots) {
      const older = stage3.dots.find((item) => item.x === dot.x && item.y === dot.y);
      assert.deepEqual(dot.color, older?.color);
    }
    const candidates = new Set(fills.candidates.map((cell) => `${cell.x},${cell.y}`));
    for (const dot of painted.dots) {
      assert.equal(candidates.has(`${dot.x},${dot.y}`), true);
      assert.equal(dot.y, 16);
      const from = dot.sources[0]?.color;
      const to = dot.sources[1]?.color;
      assert.ok(from && to);
      assert.deepEqual(dot.color, mixDotColor(from, to, dot.ratio));
      assert.notEqual(from.r, to.r);
      assert.ok(dot.color.r !== from.r || dot.color.b !== from.b);
      assert.ok(between(dot.color.r, from.r, to.r));
      assert.ok(between(dot.color.g, from.g, to.g));
      assert.ok(between(dot.color.b, from.b, to.b));
    }
    for (const move of report.moves) assert.deepEqual(move.color, colorAt(source, DOT_LOGIC, move.sx, move.sy));
  });

  it("does not paint the curve's vacated cells back into a thicker stroke", () => {
    const source = dotFixtureCurve();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: 0, y: (x - 16) * 0.2 })));
    const fills = detectShapeGaps(report);
    const painted = paintShapeGaps(report, fills);
    const trails = fills.candidates.filter((cell) => cell.kind === "A" && !(cell.before && cell.after));
    assert.ok(trails.length > 0);
    assert.equal(painted.counts.skippedTrail, trails.length);
    for (const cell of trails) assert.equal(colorAt(painted.composite, DOT_LOGIC, cell.x, cell.y).a, 0);
    for (const dot of painted.dots) {
      assert.equal(dot.gapKind === "A" && dot.method !== "both", false);
      assert.equal(colorAt(report.image, DOT_LOGIC, dot.x, dot.y).a, 0);
    }
    assert.equal(opaqueCount(painted.composite), report.counts.occupied + painted.counts.painted);
  });

  it("keeps the limb gradient between the root color and the tip color", () => {
    const source = dotFixtureTail();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: ((x - 3.5) * 4) / 23, y: 0 })));
    const root = report.moves.find((move) => move.sx === 3);
    const tip = report.moves.find((move) => move.sx === 26);
    const painted = paintShapeGaps(report, detectShapeGaps(report));
    assert.equal(root?.dx, 3);
    assert.deepEqual(root?.color, colorAt(source, DOT_LOGIC, 3, 18));
    assert.deepEqual(tip?.color, colorAt(source, DOT_LOGIC, 26, 18));
    const blended = painted.dots.find((dot) => dot.method === "both" && dot.sources[0] && dot.sources[1] && dot.sources[0].color.r !== dot.sources[1].color.r);
    assert.ok(blended);
    const from = blended.sources[0]?.color;
    const to = blended.sources[1]?.color;
    assert.ok(from && to);
    assert.deepEqual(blended.color, mixDotColor(from, to, blended.ratio));
    assert.ok(blended.color.r > Math.min(from.r, to.r) && blended.color.r < Math.max(from.r, to.r));
    assert.equal(painted.dots.every((dot) => dot.y === 18), true);
  });

  it("fills the puru candidates without covering a moved dot", () => {
    const source = dotFixtureRect();
    const marker = { id: 1, kind: "soft" as const, u: 0.5, v: 0.5, radius: 0.4, view: 1 };
    const body = { ...restBody(), ox: 6, oy: 2, os: 0 };
    const data = new Float32Array(PURU_GRID * PURU_GRID * 2);
    fillDisplacement([marker], [body], DOT_LOGIC, DOT_LOGIC, data);
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, meshDisp(DOT_LOGIC, DOT_LOGIC, data));
    const fills = detectShapeGaps(report);
    const moves = stamp(report);
    const painted = paintShapeGaps(report, fills);
    assert.deepEqual(stamp(report), moves);
    assert.equal(fills.counts.A, 54);
    assert.equal(fills.counts.B, 4);
    assert.equal(painted.counts.painted + painted.counts.unpainted, fills.counts.total);
    assert.equal(painted.counts.skippedCollision, 0);
    assert.equal(opaqueCount(painted.composite), report.counts.occupied + painted.counts.painted);
    const candidates = new Set(fills.candidates.map((cell) => `${cell.x},${cell.y}`));
    for (const dot of painted.dots) {
      assert.equal(candidates.has(`${dot.x},${dot.y}`), true);
      assert.equal(colorAt(report.image, DOT_LOGIC, dot.x, dot.y).a, 0);
      assert.ok(dot.gapKind === "A" || dot.gapKind === "B");
    }
  });

  it("does not restore a collision, invent a color, or overwrite a dot", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(source, 10, 10, { r: 200, g: 20, b: 20, a: 255 });
    paintDot(source, 11, 10, { r: 20, g: 180, b: 40, a: 255 });
    paintDot(source, 10, 11, { r: 20, g: 40, b: 200, a: 255 });
    paintDot(source, 11, 11, { r: 230, g: 210, b: 40, a: 255 });
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x, y) => ({ x: 10.5 - x, y: 10.5 - y })));
    const fills = detectShapeGaps(report);
    const painted = paintShapeGaps(report, fills);
    assert.equal(painted.counts.painted, 0);
    assert.equal(painted.counts.skippedCollision, 3);
    assert.deepEqual(colorAt(painted.composite, DOT_LOGIC, 10, 10), colorAt(report.image, DOT_LOGIC, 10, 10));
    const blank = fills.candidates[0];
    assert.ok(blank);
    const emptySides: DotFillReport = { ...fills, candidates: [{ ...blank, kind: "A", before: null, after: null, beforeAt: null, afterAt: null, colors: [] }] };
    assert.equal(paintShapeGaps(report, emptySides).counts.skippedNone, 1);
    const blockedImage = new Uint8ClampedArray(report.image);
    paintDot(blockedImage, blank.x, blank.y, { r: 1, g: 2, b: 3, a: 255 });
    const blocked = paintShapeGaps({ ...report, image: blockedImage }, { ...fills, candidates: [{ ...blank, kind: "A" }] });
    assert.equal(blocked.counts.skippedOccupied, 1);
    assert.equal(blocked.counts.painted, 0);
    assert.deepEqual(colorAt(blocked.composite, DOT_LOGIC, blank.x, blank.y), { r: 1, g: 2, b: 3, a: 255 });
    const doubled = paintShapeGaps(report, {
      ...fills,
      candidates: [
        { ...blank, kind: "B", before: { r: 9, g: 9, b: 9, a: 255 }, after: { r: 40, g: 10, b: 10, a: 255 }, beforeAt: { x: blank.x - 1, y: blank.y }, afterAt: { x: blank.x + 1, y: blank.y } },
        { ...blank, kind: "B", before: { r: 9, g: 9, b: 9, a: 255 }, after: { r: 40, g: 10, b: 10, a: 255 }, beforeAt: { x: blank.x - 1, y: blank.y }, afterAt: { x: blank.x + 1, y: blank.y } },
      ],
    });
    assert.equal(doubled.counts.painted, 1);
    assert.equal(doubled.counts.both, 1);
    assert.equal(doubled.counts.skippedDuplicate, 1);
  });

  it("shows the fill, the composite, and the two methods on later panels", () => {
    const source = dotFixtureRect();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 1, y: 0 })));
    const sheet = dotDeformDebugSheet(source, report);
    const stride = DOT_LOGIC * DOT_DEBUG_SCALE + DOT_DEBUG_GAP;
    const at = (panel: number, x: number, y: number, ox = 0, oy = 0) => colorAt(sheet.rgba, sheet.width, panel * stride + x * DOT_DEBUG_SCALE + ox, y * DOT_DEBUG_SCALE + oy);
    assert.equal(at(1, 8, 12).r, 22);
    assert.equal(at(9, 8, 12).r, 22);
    assert.deepEqual(at(14, 8, 12), { r: 220, g: 48, b: 72, a: 255 });
    assert.deepEqual(at(9, 9, 12), { r: 220, g: 48, b: 72, a: 255 });
    assert.deepEqual(at(13, 8, 12), DOT_GAP_COLOR);
    const line = deformLogicalDots(dotFixtureLine(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 16) * 0.45, y: 0 })));
    const linePaint = paintShapeGaps(line, detectShapeGaps(line));
    const both = linePaint.dots.find((dot) => dot.method === "both");
    assert.ok(both);
    const lineSheet = dotDeformDebugSheet(dotFixtureLine(), line);
    const bothAt = (ox: number, oy: number) => colorAt(lineSheet.rgba, lineSheet.width, 10 * stride + both.x * DOT_DEBUG_SCALE + ox, both.y * DOT_DEBUG_SCALE + oy);
    assert.deepEqual(bothAt(0, 0), DOT_BOTH_MARK);
    assert.deepEqual(bothAt(1, 1), both.color);
  });
});

describe("dot deform extend", () => {
  it("copies a flat or single run and extends a steady change inside 0..255", () => {
    const flat = extrapolateDotColor([
      { color: { r: 80, g: 20, b: 20, a: 255 }, steps: 1 },
      { color: { r: 80, g: 20, b: 20, a: 255 }, steps: 2 },
    ]);
    assert.equal(flat.method, "copy");
    assert.equal(flat.reason, "flat");
    assert.deepEqual(flat.color, { r: 80, g: 20, b: 20, a: 255 });
    const single = extrapolateDotColor([{ color: { r: 10, g: 20, b: 30, a: 128 }, steps: 1 }]);
    assert.equal(single.method, "copy");
    assert.equal(single.reason, "single");
    assert.deepEqual(single.color, { r: 10, g: 20, b: 30, a: 128 });
    const extended = extrapolateDotColor([
      { color: { r: 160, g: 80, b: 40, a: 255 }, steps: 1 },
      { color: { r: 120, g: 60, b: 30, a: 200 }, steps: 2 },
      { color: { r: 80, g: 40, b: 20, a: 145 }, steps: 3 },
    ]);
    assert.equal(extended.method, "extrapolate");
    assert.equal(extended.reason, "extrapolate");
    assert.deepEqual(extended.color, { r: 200, g: 100, b: 50, a: 255 });
    assert.deepEqual(extended.delta, { r: 40, g: 20, b: 10, a: 55 });
    const clamped = extrapolateDotColor([
      { color: { r: 250, g: 0, b: 10, a: 255 }, steps: 1 },
      { color: { r: 200, g: 40, b: 0, a: 255 }, steps: 2 },
    ]);
    assert.equal(clamped.color.r, 255);
    assert.equal(clamped.color.g, 0);
    assert.ok(clamped.color.b <= 255 && clamped.color.a <= 255);
    const reversed = extrapolateDotColor([
      { color: { r: 180, g: 40, b: 40, a: 255 }, steps: 1 },
      { color: { r: 140, g: 40, b: 40, a: 255 }, steps: 2 },
      { color: { r: 200, g: 40, b: 40, a: 255 }, steps: 3 },
    ]);
    assert.equal(reversed.reason, "sudden");
    assert.deepEqual(reversed.color, { r: 220, g: 40, b: 40, a: 255 });
  });

  it("extends a one-sided bridge from original dots and ignores movement trails", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    const ramp = [40, 80, 120, 160];
    ramp.forEach((red, index) => paintDot(source, 4 + index, 10, { r: red, g: 30, b: 70, a: 255 }));
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 0, y: 0 })));
    const known = colorAt(source, DOT_LOGIC, 7, 10);
    const bridge = {
      x: 8,
      y: 10,
      kind: "B" as const,
      dirX: 1,
      dirY: 0,
      originallyOpaque: false,
      anchors: [],
      neighbors4: [],
      neighbors8: [],
      colors: [known],
      before: known,
      beforeAt: { x: 7, y: 10 },
      after: null,
      afterAt: null,
    };
    const painted = paintShapeGaps(report, detectShapeGaps(report));
    const extended = paintShapeGaps(report, { ...detectShapeGaps(report), candidates: [bridge] });
    assert.equal(painted.counts.painted, 0);
    assert.equal(extended.counts.extrapolate, 1);
    assert.equal(extended.counts.copy, 0);
    assert.deepEqual(extended.dots[0]?.color, { r: 200, g: 30, b: 70, a: 255 });
    assert.equal(extended.dots[0]?.reason, "extrapolate");
    assert.deepEqual(extended.dots[0]?.sources.map((item) => item.sx), [7, 6]);
    assert.equal(colorAt(report.image, DOT_LOGIC, 7, 10).r, 160);
    const trail = { ...bridge, x: 3, kind: "A" as const, before: colorAt(source, DOT_LOGIC, 4, 10), beforeAt: { x: 4, y: 10 } };
    const kept = paintShapeGaps(report, { ...detectShapeGaps(report), candidates: [trail] });
    assert.equal(kept.counts.skippedTrail, 1);
    assert.equal(kept.counts.painted, 0);
  });
});

function outsideCandidate(report: DotDeformReport, x: number, y: number, toward: { x: number; y: number }, color: { r: number; g: number; b: number; a: number }): DotFillReport {
  const fills = detectShapeGaps(report);
  const kindB = new Uint8Array(fills.kindB);
  kindB[y * report.width + x] = 1;
  return {
    ...fills,
    kindB,
    candidates: [{
      x,
      y,
      kind: "B",
      dirX: toward.x - x,
      dirY: toward.y - y,
      originallyOpaque: false,
      anchors: [],
      neighbors4: [],
      neighbors8: [],
      colors: [color],
      before: color,
      beforeAt: toward,
      after: null,
      afterAt: null,
    }],
  };
}

describe("dot deform flow", () => {
  it("follows a bent ramp that the straight ray cannot see", () => {
    const source = dotFixtureBend();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 0, y: 0 })));
    const image = new Uint8ClampedArray(report.image);
    const moves = stamp(report);
    const fills = outsideCandidate(report, 11, 12, { x: 10, y: 12 }, colorAt(source, DOT_LOGIC, 10, 12));
    const line = paintShapeGaps(report, fills);
    const around = paintShapeGaps(report, fills, { flow: "around" });
    assert.deepEqual(report.image, image);
    assert.deepEqual(stamp(report), moves);
    assert.equal(line.counts.copy, 1);
    assert.deepEqual(line.dots[0]?.color, { r: 250, g: 200, b: 40, a: 255 });
    assert.equal(around.counts.extrapolate, 1);
    assert.equal(around.dots[0]?.reason, "flow");
    assert.deepEqual(around.dots[0]?.color, { r: 255, g: 240, b: 46, a: 255 });
    assert.deepEqual(around.dots[0]?.sources.map((item) => [item.x, item.y]), [[10, 12], [10, 11]]);
    const rejected = around.dots[0]?.flow?.rejected ?? [];
    assert.equal(rejected.some((dot) => dot.x === 11 && dot.y === 10 && dot.reason === "opposite"), true);
    assert.equal(rejected.some((dot) => dot.x === 8 && dot.y === 14 && dot.reason === "disconnected"), true);
    assert.equal(colorAt(around.composite, DOT_LOGIC, 12, 12).a, 0);
    assert.deepEqual(colorAt(report.image, DOT_LOGIC, 10, 12), { r: 250, g: 200, b: 40, a: 255 });
  });

  it("does not borrow the neighboring blue region", () => {
    const source = dotFixtureRegions();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 0, y: 0 })));
    const fills = outsideCandidate(report, 12, 15, { x: 11, y: 15 }, { r: 220, g: 48, b: 72, a: 255 });
    const around = paintShapeGaps(report, fills, { flow: "around" });
    assert.equal(around.counts.copy, 1);
    assert.deepEqual(around.dots[0]?.color, { r: 220, g: 48, b: 72, a: 255 });
    assert.equal(around.dots[0]?.sources.every((item) => item.color.b < 100), true);
    const rejected = around.dots[0]?.flow?.rejected ?? [];
    assert.equal(rejected.some((dot) => dot.color.b > 180 && dot.reason === "opposite"), true);
    assert.equal(around.dots[0]?.flow?.used.every((dot) => dot.color.r === 220), true);
  });

  it("keeps a flat region flat", () => {
    const source = dotFixtureFlat();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 0, y: 0 })));
    const fills = outsideCandidate(report, 14, 14, { x: 13, y: 14 }, { r: 220, g: 48, b: 72, a: 255 });
    const around = paintShapeGaps(report, fills, { flow: "around" });
    assert.equal(around.counts.copy, 1);
    assert.equal(around.counts.extrapolate, 0);
    assert.equal(around.dots[0]?.reason, "flat");
    assert.deepEqual(around.dots[0]?.color, { r: 220, g: 48, b: 72, a: 255 });
    assert.deepEqual(around.dots[0]?.delta, { r: 0, g: 0, b: 0, a: 0 });
  });

  it("copies when the nearby colors reverse", () => {
    const dots = [200, 160, 200].map((red, index) => ({ x: 5 - index, y: 8, sx: 5 - index, sy: 8, color: { r: red, g: 40, b: 40, a: 255 } }));
    const estimated = estimateFlowColor({ x: 6, y: 8 }, { x: 5, y: 8 }, dots, dots[0]?.color);
    assert.equal(estimated.reason, "unclear");
    assert.equal(estimated.method, "copy");
    assert.deepEqual(estimated.color, { r: 200, g: 40, b: 40, a: 255 });
  });

  it("reproduces a straight extrapolation and leaves both-side colors alone", () => {
    const source = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    [40, 80, 120, 160].forEach((red, index) => paintDot(source, 4 + index, 10, { r: red, g: 30, b: 70, a: 255 }));
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 0, y: 0 })));
    const fills = outsideCandidate(report, 8, 10, { x: 7, y: 10 }, colorAt(source, DOT_LOGIC, 7, 10));
    const line = paintShapeGaps(report, fills);
    const around = paintShapeGaps(report, fills, { flow: "around" });
    assert.deepEqual(line.dots[0]?.color, { r: 200, g: 30, b: 70, a: 255 });
    assert.deepEqual(around.dots[0]?.color, line.dots[0]?.color);
    const stretched = deformLogicalDots(dotFixtureLine(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 16) * 0.45, y: 0 })));
    const gaps = detectShapeGaps(stretched);
    const before = paintShapeGaps(stretched, gaps);
    const after = paintShapeGaps(stretched, gaps, { flow: "around" });
    assert.deepEqual(after.dots.filter((dot) => dot.method === "both").map((dot) => dot.color), before.dots.filter((dot) => dot.method === "both").map((dot) => dot.color));
    const slide = deformLogicalDots(dotFixtureRect(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 1, y: 0 })));
    const trailed = paintShapeGaps(slide, detectShapeGaps(slide), { flow: "around" });
    assert.equal(trailed.counts.skippedTrail, 8);
    assert.equal(trailed.counts.painted, 0);
    const pinch = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(pinch, 10, 10, { r: 200, g: 20, b: 20, a: 255 });
    paintDot(pinch, 11, 10, { r: 20, g: 180, b: 40, a: 255 });
    paintDot(pinch, 10, 11, { r: 20, g: 40, b: 200, a: 255 });
    paintDot(pinch, 11, 11, { r: 230, g: 210, b: 40, a: 255 });
    const piled = deformLogicalDots(pinch, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x, y) => ({ x: 10.5 - x, y: 10.5 - y })));
    const kept = paintShapeGaps(piled, detectShapeGaps(piled), { flow: "around" });
    assert.equal(kept.counts.painted, 0);
    assert.equal(kept.counts.skippedCollision, 3);
  });
});

function linkScene(dots: { sx: number; sy: number; dx: number; dy: number }[], gaps: { x: number; y: number }[]) {
  const color = { r: 220, g: 48, b: 72, a: 255 };
  const image = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
  const originalClear = new Uint8Array(DOT_LOGIC * DOT_LOGIC).fill(1);
  const moves = dots.map((dot) => {
    originalClear[dot.sy * DOT_LOGIC + dot.sx] = 0;
    paintDot(image, dot.dx, dot.dy, color);
    return { sx: dot.sx, sy: dot.sy, lx: dot.dx, ly: dot.dy, dx: dot.dx, dy: dot.dy, inside: true, color, shiftX: dot.dx - dot.sx, shiftY: dot.dy - dot.sy };
  });
  const kindA = new Uint8Array(DOT_LOGIC * DOT_LOGIC);
  const kindB = new Uint8Array(DOT_LOGIC * DOT_LOGIC);
  const kindC = new Uint8Array(DOT_LOGIC * DOT_LOGIC);
  for (const gap of gaps) kindA[gap.y * DOT_LOGIC + gap.x] = 1;
  const report: DotDeformReport = {
    width: DOT_LOGIC,
    height: DOT_LOGIC,
    image,
    moves,
    collisions: [],
    gaps: [],
    originalClear,
    newGap: kindA,
    collision: kindC,
    counts: {
      logical: DOT_LOGIC,
      sourceOpaque: dots.length,
      sourceClear: 0,
      placed: dots.length,
      outside: 0,
      occupied: opaqueCount(image),
      collisions: 0,
      collisionDots: 0,
      newGaps: gaps.length,
      originalClear: 0,
    },
  };
  const fills: DotFillReport = {
    width: DOT_LOGIC,
    height: DOT_LOGIC,
    candidates: gaps.map((gap) => ({
      x: gap.x,
      y: gap.y,
      kind: "A" as const,
      dirX: 1,
      dirY: 0,
      originallyOpaque: true,
      anchors: [],
      neighbors4: [],
      neighbors8: [],
      colors: [color],
      before: null,
      beforeAt: null,
      after: color,
      afterAt: { x: gap.x + 1, y: gap.y },
    })),
    kindA,
    kindB,
    kindC,
    counts: { originalDots: dots.length, A: gaps.length, B: 0, C: 0, total: gaps.length, originallyClear: 0 },
  };
  return { report, fills };
}

describe("dot deform links", () => {
  it("keeps one bridge and leaves the outer trail empty", () => {
    const { report, fills } = linkScene(
      [
        { sx: 10, sy: 10, dx: 10, dy: 10 },
        { sx: 11, sy: 10, dx: 12, dy: 10 },
      ],
      [
        { x: 11, y: 10 },
        { x: 9, y: 10 },
      ],
    );
    const review = reviewShapeLinks(report, fills);
    assert.equal(review.components, 2);
    assert.equal(review.counts.needed, 1);
    assert.deepEqual(review.cells.find((cell) => cell.needed), { x: 11, y: 10, needed: true, reason: "bridge", joins: [0, 1] });
    assert.equal(review.cells.find((cell) => cell.x === 9)?.reason, "outer");
    const painted = paintReviewedGaps(report, fills, review);
    assert.equal(painted.dots.length, 1);
    assert.equal(painted.dots[0]?.x, 11);
    assert.equal(colorAt(report.image, DOT_LOGIC, 10, 10).r, 220);
  });

  it("does not fill an enclosed hole that still belongs to one piece", () => {
    const dots: { sx: number; sy: number; dx: number; dy: number }[] = [];
    for (let y = 10; y <= 12; y += 1) {
      for (let x = 10; x <= 12; x += 1) {
        if (x === 11 && y === 11) dots.push({ sx: 11, sy: 11, dx: 11, dy: 13 });
        else dots.push({ sx: x, sy: y, dx: x, dy: y });
      }
    }
    const { report, fills } = linkScene(dots, [{ x: 11, y: 11 }, { x: 9, y: 11 }]);
    const review = reviewShapeLinks(report, fills);
    assert.equal(review.components, 1);
    assert.equal(review.counts.needed, 0);
    assert.equal(review.cells.find((cell) => cell.x === 11 && cell.y === 11)?.reason, "enclosed");
    assert.equal(review.cells.find((cell) => cell.x === 9)?.reason, "outer");
    assert.equal(paintReviewedGaps(report, fills, review).counts.painted, 0);
  });

  it("does not widen the shifted square and keeps the line colors", () => {
    const slide = deformLogicalDots(dotFixtureRect(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 1, y: 0 })));
    const slideFills = detectShapeGaps(slide);
    const slideReview = reviewShapeLinks(slide, slideFills);
    const before = new Uint8ClampedArray(slide.image);
    const reviewed = paintReviewedGaps(slide, slideFills, slideReview);
    assert.deepEqual(slide.image, before);
    assert.equal(slideReview.components, 1);
    assert.equal(slideReview.counts.needed, 0);
    assert.equal(slideReview.counts.outer, 8);
    assert.equal(opaqueCount(reviewed.composite), 80);
    const stretched = deformLogicalDots(dotFixtureLine(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: (x - 16) * 0.45, y: 0 })));
    const gaps = detectShapeGaps(stretched);
    const base = paintShapeGaps(stretched, gaps);
    const again = paintReviewedGaps(stretched, gaps);
    for (const dot of base.dots) assert.deepEqual(colorAt(again.composite, DOT_LOGIC, dot.x, dot.y), dot.color);
    assert.equal(again.dots.filter((dot) => dot.method === "both").length, base.counts.both);
  });

  it("joins the torn puru pieces without restoring every trail", () => {
    const source = dotFixtureRect();
    const marker = { id: 1, kind: "soft" as const, u: 0.5, v: 0.5, radius: 0.4, view: 1 };
    const body = { ...restBody(), ox: 6, oy: 2, os: 0 };
    const data = new Float32Array(PURU_GRID * PURU_GRID * 2);
    fillDisplacement([marker], [body], DOT_LOGIC, DOT_LOGIC, data);
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, meshDisp(DOT_LOGIC, DOT_LOGIC, data));
    const fills = detectShapeGaps(report);
    const moves = stamp(report);
    const review = reviewShapeLinks(report, fills);
    const painted = paintReviewedGaps(report, fills, review);
    assert.deepEqual(stamp(report), moves);
    assert.equal(review.components >= 2, true);
    assert.equal(review.counts.needed > 0, true);
    assert.equal(review.counts.needed < fills.counts.A, true);
    assert.equal(review.counts.outer > 0, true);
    assert.equal(review.counts.needed + review.counts.outer + review.counts.spare + review.counts.enclosed, fills.counts.A);
    assert.equal(painted.counts.skippedCollision, 0);
    assert.equal(new Set(painted.dots.map((dot) => `${dot.x},${dot.y}`)).size, painted.dots.length);
    for (const dot of painted.dots) assert.equal(colorAt(report.image, DOT_LOGIC, dot.x, dot.y).a, 0);
    const curve = deformLogicalDots(dotFixtureCurve(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: 0, y: (x - 16) * 0.2 })));
    const curveReview = reviewShapeLinks(curve, detectShapeGaps(curve));
    assert.equal(curveReview.counts.needed < 17, true);
    assert.equal(curveReview.counts.outer > 0, true);
  });

  it("leaves the stage-5 bend color and collision gaps unchanged", () => {
    const source = dotFixtureBend();
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 0, y: 0 })));
    const fills = outsideCandidate(report, 11, 12, { x: 10, y: 12 }, colorAt(source, DOT_LOGIC, 10, 12));
    const around = paintShapeGaps(report, fills, { flow: "around" });
    assert.deepEqual(around.dots[0]?.color, { r: 255, g: 240, b: 46, a: 255 });
    const pinch = new Uint8ClampedArray(DOT_LOGIC * DOT_LOGIC * 4);
    paintDot(pinch, 10, 10, { r: 200, g: 20, b: 20, a: 255 });
    paintDot(pinch, 11, 10, { r: 20, g: 180, b: 40, a: 255 });
    paintDot(pinch, 10, 11, { r: 20, g: 40, b: 200, a: 255 });
    paintDot(pinch, 11, 11, { r: 230, g: 210, b: 40, a: 255 });
    const piled = deformLogicalDots(pinch, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x, y) => ({ x: 10.5 - x, y: 10.5 - y })));
    const kept = paintReviewedGaps(piled, detectShapeGaps(piled));
    assert.equal(kept.counts.skippedCollision, 3);
    assert.equal(kept.dots.some((dot) => dot.gapKind === "A" && dot.x === 11 && dot.y === 11), false);
  });
});

describe("dot deform spans", () => {
  it("keeps one elbow and refuses a bridge longer than five", () => {
    const occupied = (x: number, y: number) => (x === 2 && y === 1) || (x === 1 && y === 2);
    const walkable = (x: number, y: number) => (x === 1 && y === 1) || (x === 2 && y === 2);
    const thin = chooseThinBridge(5, 5, [{ x: 1, y: 1 }, { x: 2, y: 2 }], (x, y) => x === 1 && y === 2, walkable, occupied, 5);
    assert.equal(thin?.path.length, 1);
    const gap = chooseThinBridge(10, 3, [{ x: 1, y: 1 }], (x, y) => x === 7 && y === 1, (x, y) => y === 1 && x > 0 && x < 7, (x, y) => (x === 0 || x === 7) && y === 1, 5);
    const shorter = chooseThinBridge(10, 3, [{ x: 1, y: 1 }], (x, y) => x === 5 && y === 1, (x, y) => y === 1 && x > 0 && x < 5, (x, y) => (x === 0 || x === 5) && y === 1, 3);
    const wider = chooseThinBridge(10, 3, [{ x: 1, y: 1 }], (x, y) => x === 5 && y === 1, (x, y) => y === 1 && x > 0 && x < 5, (x, y) => (x === 0 || x === 5) && y === 1, 5);
    assert.equal(gap, null);
    assert.equal(shorter, null);
    assert.equal(wider?.path.length, 4);
  });

  it("does not fill a clear hole or widen the shifted square", () => {
    const dots: { sx: number; sy: number; dx: number; dy: number }[] = [];
    for (let y = 10; y <= 12; y += 1) for (let x = 10; x <= 12; x += 1) if (x !== 11 || y !== 11) dots.push({ sx: x, sy: y, dx: x, dy: y });
    const { report, fills } = linkScene(dots, []);
    report.originalClear[11 * DOT_LOGIC + 11] = 1;
    const holes = reviewDeformHoles(report, fills);
    assert.equal(holes.cells.some((cell) => cell.x === 11 && cell.y === 11 && cell.kind === "clear"), true);
    const span = reviewSpanLinks(report, fills, 5);
    assert.equal(span.cells.some((cell) => cell.x === 11 && cell.y === 11), false);
    const slide = deformLogicalDots(dotFixtureRect(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 1, y: 0 })));
    const slideFills = detectShapeGaps(slide);
    const before = new Uint8ClampedArray(slide.image);
    const painted = paintSpanGaps(slide, slideFills, 5);
    assert.deepEqual(slide.image, before);
    assert.equal(opaqueCount(painted.composite), 80);
    assert.equal(reviewSpanLinks(slide, slideFills, 9).reach, 5);
  });

  it("finds a deformed hole and compares a 3-cell reach with a 5-cell reach", () => {
    const source = dotFixtureRect();
    const marker = { id: 1, kind: "soft" as const, u: 0.5, v: 0.5, radius: 0.4, view: 1 };
    const body = { ...restBody(), ox: 6, oy: 2, os: 0 };
    const data = new Float32Array(PURU_GRID * PURU_GRID * 2);
    fillDisplacement([marker], [body], DOT_LOGIC, DOT_LOGIC, data);
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, meshDisp(DOT_LOGIC, DOT_LOGIC, data));
    const fills = detectShapeGaps(report);
    const stage6 = reviewShapeLinks(report, fills);
    const holes = reviewDeformHoles(report, fills);
    const enclosed = new Set(stage6.cells.filter((cell) => cell.reason === "enclosed").map((cell) => `${cell.x},${cell.y}`));
    const deformed = holes.cells.filter((cell) => enclosed.has(`${cell.x},${cell.y}`) && cell.kind === "between");
    assert.equal(deformed.length > 0, true);
    assert.equal(holes.cells.some((cell) => cell.kind === "clear" && cell.bridged), false);
    const near = reviewSpanLinks(report, fills, 3);
    const far = reviewSpanLinks(report, fills, 5);
    assert.equal(near.reach, 3);
    assert.equal(far.reach, 5);
    assert.equal(near.cells.every((cell) => cell.length <= 3), true);
    assert.equal(far.cells.every((cell) => cell.length <= 5), true);
    const curve = deformLogicalDots(dotFixtureCurve(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: 0, y: (x - 16) * 0.2 })));
    const curveFills = detectShapeGaps(curve);
    const oldLinks = reviewShapeLinks(curve, curveFills).counts.needed;
    const thin = reviewSpanLinks(curve, curveFills, 3);
    assert.equal(thin.counts.thick < oldLinks, true);
    const bend = deformLogicalDots(dotFixtureBend(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 0, y: 0 })));
    const around = paintShapeGaps(bend, outsideCandidate(bend, 11, 12, { x: 10, y: 12 }, colorAt(dotFixtureBend(), DOT_LOGIC, 10, 12)), { flow: "around" });
    assert.deepEqual(around.dots[0]?.color, { r: 255, g: 240, b: 46, a: 255 });
  });
});

describe("dot deform local splits", () => {
  it("bridges a 2-cell gap and refuses a 4-cell gap", () => {
    const near = linkScene(
      [
        { sx: 10, sy: 10, dx: 10, dy: 10 },
        { sx: 11, sy: 10, dx: 13, dy: 10 },
      ],
      [
        { x: 11, y: 10 },
        { x: 12, y: 10 },
        { x: 9, y: 10 },
      ],
    );
    for (const gap of near.fills.candidates) near.report.originalClear[gap.y * DOT_LOGIC + gap.x] = 0;
    const review = reviewLocalSplits(near.report, near.fills);
    assert.deepEqual(review.cells.map((cell) => `${cell.x},${cell.y}`), ["11,10", "12,10"]);
    assert.equal(review.cells.every((cell) => cell.length <= 3), true);
    const far = linkScene(
      [
        { sx: 10, sy: 10, dx: 10, dy: 10 },
        { sx: 11, sy: 10, dx: 15, dy: 10 },
      ],
      [11, 12, 13, 14].map((x) => ({ x, y: 10 })),
    );
    for (const gap of far.fills.candidates) far.report.originalClear[gap.y * DOT_LOGIC + gap.x] = 0;
    const wide = reviewLocalSplits(far.report, far.fills);
    assert.equal(wide.cells.length, 0);
    assert.equal(wide.skippedFar, 1);
  });

  it("stitches the puru crack without filling the vacated field or a clear cell", () => {
    const source = dotFixtureRect();
    const marker = { id: 1, kind: "soft" as const, u: 0.5, v: 0.5, radius: 0.4, view: 1 };
    const body = { ...restBody(), ox: 6, oy: 2, os: 0 };
    const data = new Float32Array(PURU_GRID * PURU_GRID * 2);
    fillDisplacement([marker], [body], DOT_LOGIC, DOT_LOGIC, data);
    const report = deformLogicalDots(source, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, meshDisp(DOT_LOGIC, DOT_LOGIC, data));
    const fills = detectShapeGaps(report);
    const before = new Uint8ClampedArray(report.image);
    const stage6 = reviewShapeLinks(report, fills);
    const local = reviewLocalSplits(report, fills);
    const painted = paintLocalSplits(report, fills, local);
    assert.deepEqual(report.image, before);
    assert.equal(local.cells.length > stage6.counts.needed, true);
    assert.equal(local.cells.length < fills.counts.A, true);
    assert.equal(local.cells.every((cell) => cell.length <= 3), true);
    assert.equal(painted.dots.filter((dot) => report.originalClear[dot.y * DOT_LOGIC + dot.x] === 1 && dot.gapKind === "A").length, 0);
    assert.equal(new Set(painted.dots.map((dot) => `${dot.x},${dot.y}`)).size, painted.dots.length);
    const curve = deformLogicalDots(dotFixtureCurve(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, (x) => ({ x: 0, y: (x - 16) * 0.2 })));
    const curveLocal = reviewLocalSplits(curve, detectShapeGaps(curve));
    assert.equal(curveLocal.skippedThin > 0, true);
    assert.equal(curveLocal.cells.length < 6, true);
    const bend = deformLogicalDots(dotFixtureBend(), DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, DOT_LOGIC, fieldMesh(DOT_LOGIC, DOT_LOGIC, () => ({ x: 0, y: 0 })));
    const around = paintShapeGaps(bend, outsideCandidate(bend, 11, 12, { x: 10, y: 12 }, colorAt(dotFixtureBend(), DOT_LOGIC, 10, 12)), { flow: "around" });
    assert.deepEqual(around.dots[0]?.color, { r: 255, g: 240, b: 46, a: 255 });
  });
});

describe("dot deform wiring", () => {
  const enlarge = (src: Uint8ClampedArray, srcW: number, srcH: number, scale: number) => {
    const image = new Uint8ClampedArray(srcW * scale * srcH * scale * 4);
    for (let y = 0; y < srcH; y += 1) {
      for (let x = 0; x < srcW; x += 1) {
        const color = colorAt(src, srcW, x, y);
        for (let py = 0; py < scale; py += 1) {
          for (let px = 0; px < scale; px += 1) {
            const index = ((y * scale + py) * srcW * scale + (x * scale + px)) * 4;
            image[index] = color.r ?? 0;
            image[index + 1] = color.g ?? 0;
            image[index + 2] = color.b ?? 0;
            image[index + 3] = color.a ?? 0;
          }
        }
      }
    }
    return image;
  };

  it("scales each axis of the mesh into image pixels and does not treat the grid as logical steps", () => {
    const small = new Float32Array(PURU_GRID * PURU_GRID * 2);
    for (let index = 0; index < small.length; index += 2) {
      small[index] = 1;
      small[index + 1] = 2;
    }
    const scaled = scaleMeshDisp(small, 4, 4, 8, 4);
    assert.equal(scaled[0], 2);
    assert.equal(scaled[1], 2);
    const image = enlarge(dotFixtureRect(), DOT_LOGIC, DOT_LOGIC, 2);
    const logical = resolveLogicalDots(DOT_LOGIC * 2, DOT_LOGIC * 2, image, null);
    assert.equal(logical.ok, true);
    if (!logical.ok) return;
    assert.equal(logical.source, "block");
    assert.equal(logical.width * logical.scaleX, DOT_LOGIC * 2);
    assert.equal(logical.scaleX, logical.scaleY);
    assert.equal(logical.scaleX >= 2, true);
    const shift = new Float32Array(PURU_GRID * PURU_GRID * 2);
    for (let index = 0; index < shift.length; index += 2) shift[index] = logical.scaleX;
    const painted = paintDotDeform(image, DOT_LOGIC * 2, DOT_LOGIC * 2, logical.width, logical.height, shift, DOT_LOGIC * 2, DOT_LOGIC * 2);
    const again = paintDotDeform(image, DOT_LOGIC * 2, DOT_LOGIC * 2, logical.width, logical.height, shift, DOT_LOGIC * 2, DOT_LOGIC * 2);
    assert.equal(painted.report.counts.sourceOpaque, painted.report.counts.occupied);
    assert.equal(painted.report.moves.every((move) => move.dx === move.sx + 1 && move.dy === move.sy), true);
    assert.deepEqual(painted.rgba, again.rgba);
    assert.equal(painted.width, logical.width);
    assert.equal(painted.paint.dots.some((dot) => painted.report.originalClear[dot.y * logical.width + dot.x] === 1), false);
  });

  it("uses the saved mosaic on a wide picture and refuses a large picture with no grid", () => {
    const wide = new Uint8ClampedArray(64 * 32 * 4);
    wide[3] = 255;
    wide[(31 * 64 + 63) * 4 + 3] = 255;
    const mosaic = resolveLogicalDots(64, 32, wide, 16);
    assert.equal(mosaic.ok, true);
    if (!mosaic.ok) return;
    assert.equal(mosaic.source, "mosaic");
    assert.equal(mosaic.width, 16);
    assert.equal(mosaic.height, 8);
    assert.equal(mosaic.scaleX, 4);
    assert.equal(mosaic.scaleY, 4);
    const photo = new Uint8ClampedArray(300 * 200 * 4);
    for (let index = 0; index < photo.length; index += 4) {
      photo[index] = index % 251;
      photo[index + 3] = 255;
    }
    const missing = resolveLogicalDots(300, 200, photo, null);
    assert.deepEqual(missing, { ok: false, reason: "needs-logical-size" });
    const manual = resolveLogicalDots(300, 200, photo, 16, 40);
    assert.equal(manual.ok, true);
    if (!manual.ok) return;
    assert.equal(manual.source, "manual");
    assert.equal(manual.width, 40);
    assert.equal(manual.height, Math.round((200 * 40) / 300));
    const cleared = resolveLogicalDots(300, 200, photo, 16, null);
    assert.equal(cleared.ok, true);
    if (!cleared.ok) return;
    assert.equal(cleared.source, "mosaic");
    assert.equal(logicalGridFromCols(100, 10, 3), null);
    assert.equal(logicalGridFromCols(64, 32, 0), null);
    assert.equal(logicalGridFromCols(64, 32, 65), null);
    assert.equal(logicalGridFromCols(64, 32, 10.5), null);
    const grid = logicalGridFromCols(64, 32, 10);
    assert.equal(grid?.width, 10);
    assert.equal(grid?.height, 5);
    assert.equal(dotWarpPaint(false, false), "mesh");
    assert.equal(dotWarpPaint(true, true), "dots");
    assert.equal(dotWarpPaint(true, false), "still");
    const moved = paintDotDeform(photo, 300, 200, manual.width, manual.height, new Float32Array(PURU_GRID * PURU_GRID * 2), 300, 200);
    assert.equal(moved.report.counts.sourceOpaque > 0, true);
    assert.equal(moved.width, 40);
  });

  it("keeps a manual width on one image and clears it without touching the mosaic", () => {
    const first = mergeDot({ on: true, cols: 32, colors: 64 }, { logicCols: 40 });
    const second = mergeDot({ on: true, cols: 48, colors: 64 }, {});
    assert.equal(first.logicCols, 40);
    assert.equal(first.cols, 32);
    assert.equal(second.logicCols, undefined);
    const kept = mergeDot(first, { cols: 64 });
    assert.equal(kept.logicCols, 40);
    assert.equal(kept.cols, 64);
    const auto = mergeDot(first, { logicCols: null });
    assert.equal(auto.logicCols, undefined);
    assert.equal(auto.cols, 32);
    const metaA = normalizeMeta({ id: "a", mime: "image/png", dot: { on: true, cols: 32, logicCols: 40 } });
    const metaB = normalizeMeta({ id: "b", mime: "image/png", dot: { on: true, cols: 32 } });
    assert.equal(metaA?.dot?.logicCols, 40);
    assert.equal(metaB?.dot?.logicCols, undefined);
    assert.equal(metaA?.dot?.cols, 32);
  });
});

describe("dot deform limits", () => {
  function put(buf: Uint8ClampedArray, width: number, x: number, y: number) {
    const index = (y * width + x) * 4;
    buf[index] = x * 20;
    buf[index + 1] = 40;
    buf[index + 2] = 200;
    buf[index + 3] = 255;
  }

  function stretchPair(gap: number) {
    const width = DOT_LOGIC;
    const height = DOT_LOGIC;
    const source = new Uint8ClampedArray(width * height * 4);
    const spread = gap;
    const even = (1 + spread) % 2 === 0;
    const slope = even ? spread : spread;
    const offset = (1 + slope) % 2 === 0 ? 0.5 : 0;
    put(source, width, 2, 8);
    put(source, width, 3, 8);
    const report = deformLogicalDots(source, width, height, width, height, fieldMesh(width, height, (x) => ({ x: offset + slope * x, y: 0 })));
    const fills = detectShapeGaps(report);
    const painted = paintLocalSplits(report, fills);
    return { report, fills, painted };
  }

  it("connects one to three empty cells and leaves four or five open", () => {
    for (const gap of [1, 2, 3, 4, 5]) {
      const { report, fills, painted } = stretchPair(gap);
      const landed = report.moves.map((move) => move.dx).sort((a, b) => a - b);
      assert.equal(landed[1]! - landed[0]!, gap + 1, `gap ${gap} destinations`);
      const bridges = fills.candidates.filter((cell) => cell.kind === "B");
      const paintedBridges = painted.dots.filter((dot) => dot.gapKind === "B");
      if (gap <= 3) {
        assert.equal(bridges.length, gap, `kind B for gap ${gap}`);
        assert.equal(paintedBridges.length, gap, `painted B for gap ${gap}`);
      } else {
        assert.equal(bridges.length, 0, `kind B for gap ${gap}`);
        assert.equal(paintedBridges.length, 0, `painted B for gap ${gap}`);
        assert.equal(painted.dots.some((dot) => dot.gapKind === "B"), false);
      }
    }
  });

  it("does not paint a kind B candidate whose ends are more than three cells apart", () => {
    const { report, fills } = stretchPair(1);
    const bridge = fills.candidates.find((cell) => cell.kind === "B");
    assert.ok(bridge?.beforeAt && bridge.afterAt);
    const far = {
      ...fills,
      candidates: [{ ...bridge, beforeAt: { x: 1, y: 8 }, afterAt: { x: 7, y: 8 } }],
    };
    const painted = paintShapeGaps(report, far);
    assert.equal(painted.dots.length, 0);
    assert.equal(painted.counts.skippedReach, 1);
  });

  it("rounds half a cell away from zero on both axes", () => {
    const width = 11;
    const height = 11;
    const shifted = (x: number, y: number) => {
      const source = new Uint8ClampedArray(width * height * 4);
      source[(5 * width + 5) * 4 + 3] = 255;
      const report = deformLogicalDots(source, width, height, width, height, fieldMesh(width, height, () => ({ x, y })));
      const move = report.moves[0];
      assert.ok(move);
      return [move.dx - move.sx, move.dy - move.sy];
    };
    for (const [x, y, dx, dy] of [
      [0.5, 0, 1, 0],
      [-0.5, 0, -1, 0],
      [0.49, 0, 0, 0],
      [-0.49, 0, 0, 0],
      [1.5, 0, 2, 0],
      [-1.5, 0, -2, 0],
      [0, 0.5, 0, 1],
      [0, -0.5, 0, -1],
      [0, 0.49, 0, 0],
      [0, -0.49, 0, 0],
      [0, 1.5, 0, 2],
      [0, -1.5, 0, -2],
    ] as const) {
      assert.deepEqual(shifted(x, y), [dx, dy], `${x},${y}`);
    }
    const positive = shifted(0.5, 0.5);
    const negative = shifted(-0.5, -0.5);
    assert.deepEqual(positive, [1, 1]);
    assert.deepEqual(negative, [-positive[0], -positive[1]]);
  });

  it("drops the leaving edge dot for both directions of a half-cell shift", () => {
    const width = 8;
    const height = 5;
    const run = (shift: number) => {
      const source = new Uint8ClampedArray(width * height * 4);
      source[(2 * width + 0) * 4 + 3] = 255;
      source[(2 * width + 7) * 4 + 3] = 255;
      const report = deformLogicalDots(source, width, height, width, height, fieldMesh(width, height, () => ({ x: shift, y: 0 })));
      return {
        outside: report.counts.outside,
        placed: report.moves.filter((move) => move.inside).map((move) => move.dx),
      };
    };
    const right = run(0.5);
    const left = run(-0.5);
    assert.equal(right.outside, 1);
    assert.equal(left.outside, 1);
    assert.deepEqual(right.placed, [1]);
    assert.deepEqual(left.placed, [6]);
  });
});
