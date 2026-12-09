import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { readKvString, readPixels, writeKv } from "@/lib/portfolio/db";
import { createEdgeScroller } from "@/lib/portfolio/drag-scroll";
import { placeOpacityPanel } from "@/lib/portfolio/canvas";
import { isDotStillName } from "@/lib/portfolio/display-copy";
import { PALETTE_PRESETS, presetPalette, type PresetCount } from "@/lib/portfolio/pixel-presets";
import { GIF_FRAME_DRAG, openGifFrameSession, readGifFrameDrag } from "@/lib/portfolio/gif-frame-session";
import { browserFramePainter } from "@/lib/portfolio/gif-frame-paint";
import { OWN_FILE_DRAG, SHOT_DRAG } from "@/lib/portfolio/export-file";
import { fetchBrowserMedia } from "@/lib/portfolio/browser-fetch";
import { chooseDroppedPayload, fileFromDataUrl } from "@/lib/portfolio/image-sniff";
import {
  ALPHA_PERCENTS,
  PIXEL_BACKDROP_KEY,
  PIXEL_CLEAR,
  PIXEL_DEFAULT_INDEX,
  PIXEL_PALETTE,
  PIXEL_PNG_KEY,
  PIXEL_SIZE_KEY,
  PIXEL_TABS_KEY,
  PIXEL_TAB_LAYOUT_KEY,
  PIXEL_INK_KEY,
  PIXEL_STAMPS_KEY,
  PIXEL_PALETTE_BANK_KEY,
  PIXEL_ZOOM_MAX,
  PIXEL_ZOOM_MIN,
  alphaByte,
  alphaSwatch,
  bakeOpaque,
  blitContain,
  bresenham,
  commitPerfectPixel,
  clearTransparencyEdits,
  canvasHasInk,
  canvasAnchorOffset,
  canvasPreviewFrame,
  canvasSizeChoices,
  clampCanvasEdge,
  newCanvasSize,
  newTabEdge,
  PIXEL_CANVAS_MIN,
  clampZoom,
  clearPixels,
  clearSelection,
  clipHas,
  clonePixelSelection,
  historyRedoChangedIds,
  restoreHistoryLayerPixels,
  historyPixelDiff,
  historyPixelDiffPrefersFull,
  countChangedPixels,
  applyHistoryPixelDiff,
  historyPixelDiffFits,
  invertHistoryPixelDiff,
  PIXEL_HISTORY_LIMIT,
  rgbKey,
  clampWarpScale,
  collectUsedColors,
  colorCss,
  approxColorBands,
  compositePixelLayers,
  compositePixelRect,
  unionPixelRect,
  overviewRasterSize,
  overviewDirtyRect,
  overviewSourceRect,
  sampleOverviewBlock,
  reuseSizedBuffer,
  writeOverviewPixels,
  singleOpaquePixelBuffer,
  createPixels,
  cropPixelCanvas,
  duplicatePixelTabName,
  PIXEL_TAB_NAME_MAX,
  fillRect,
  fillSelection,
  flipSelectionHorizontal,
  invertPixelSelection,
  selectDrawnPixels,
  clampFollowMenu,
  commitFloatMove,
  encodePixelInk,
  fitPixelHeight,
  fitPixelSquare,
  importCanvasSize,
  fitPixelZoom,
  floodAlpha,
  floodRgb,
  createPixelEditLog,
  historyPixelDiffFromLog,
  applyPixelEditLog,
  type PixelEditLog,
  hasPartialAlpha,
  isPixelSize,
  inkKey,
  colorSelectMask,
  copyPixelSelection,
  lassoMask,
  magicWandMask,
  applyPixelGradient,
  gradientSpanCells,
  scalePixelsNearest,
  PIXEL_EXPORT_SCALES,
  encodeRgbaPng,
  decodeRgbaPng,
  isPixelExportScale,
  clampLayerOpacity,
  projectImagePlane,
  pixelLayerPlane,
  shiftContentPlane,
  rebasePixelRest,
  stampGuideBrush,
  moveImageSelection,
  commitCanvasDiff,
  GUIDE_PEN_SIZES,
  type ImagePlane,
  type HistoryLayerPixels,
  type HistoryPixelDiff,
  type PixelDirtyRect,
  type PixelLayerKind,
  type PixelTabDrop,
  type PixelTabFolder,
  type PixelTabSlot,
  mergeVisiblePair,
  movePixels,
  moveSelectionPixels,
  moveLayerIndex,
  duplicateLayerBelow,
  moveTabOrder,
  movePixelTab,
  nextPixelFolderName,
  normalizePixelTabs,
  orderedPixelTabIds,
  placeNewPixelTab,
  readPixelTabLayout,
  nearestAlphaPercent,
  nextPixelLayerName,
  pixelOutline,
  nextOutlineLayerName,
  blendPixelOver,
  replaceRgb,
  replaceExactRgb,
  restoreRemappedRgb,
  applyRgbSwaps,
  encodePaletteBank,
  emptyPaletteBank,
  paletteSlotSwaps,
  parsePaletteBank,
  putPaletteBank,
  paletteIndex,
  cloneReducedPalette,
  nearestReducedRgb,
  parseReducedPalette,
  prepareReduceWork,
  prepareReducePalette,
  type ReducePrep,
  type ReducePaletteCache,
  applyReducedImage,
  prepareCheckerDither,
  applyCheckerDitherPlan,
  applyEdgePreservePlan,
  prepareEdgePreserve,
  type CheckerDitherPlan,
  type EdgePreservePlan,
  composeImportedDots,
  type ImportDotTune,
  trimStampPixels,
  paintStamp,
  stampOrigin,
  nextStampName,
  parseStampList,
  encodeStampList,
  type StampCut,
  fitReducedGradient,
  constrainChangedRgb,
  reducedCustomized,
  initialPaletteReady,
  emptyRecolorTrail,
  noteRecolorTrail,
  redoRecolorTrail,
  resetRecolorTrail,
  undoRecolorTrail,
  type RecolorTrail,
  REDUCED_COUNTS,
  sameReducedSlot,
  type ReducedCount,
  type ReducedPalette,
  type ReducedSlot,
  type PaletteBank,
  pastedSelection,
  panAfterZoom,
  viewCellToLogical,
  viewPointToLogical,
  viewSpanLeft,
  pixelBackdrop,
  pixelRect,
  parsePixelInk,
  paintShape,
  type ShapeStamp,
  notePerfectStep,
  symmetryGuidePath,
  symmetricStampCells,
  symmetryStepCells,
  symmetryCursorAfter,
  symmetryAxisOf,
  placeSlice,
  previewAlpha,
  readPixel,
  rememberColor,
  rememberUsedColor,
  selectionBox,
  selectionHas,
  selectionGridEdges,
  slideLasso,
  slideRect,
  stampLayerPixels,
  stampPixelClip,
  shiftPixelSelection,
  unionOpaqueBounds,
  usesOffCube,
  warpCorners,
  warpRotateHandles,
  warpHandleAtPoint,
  warpLockedScales,
  warpEdge,
  warpPixels,
  flipPixelClip,
  warpSetHeight,
  warpSetWidth,
  warpSinCos,
  resizePixelCanvas,
  writeAlpha,
  writePixel,
  writeRgb,
  type PixelBackdrop,
  type PixelClip,
  type PixelColor,
  type InkPick,
  type PixelSelection,
  type PixelGrid,
  type PixelSize,
  type CanvasAnchor,
  type TrimBounds,
  type SymmetryAxis,
} from "@/lib/portfolio/pixel-board";
import { clonePickMarker, readLayerPicks, readPickBasis, syncPixelPicks, type PixelPickBasis } from "@/lib/portfolio/pixel-picks";
import { DotPickOverlay, type DotPickTool } from "@/components/portfolio/dot-pick-overlay";
import { HoverTip } from "@/components/portfolio/hover-tip";
import { PixelMotionArrows } from "@/components/portfolio/dot-pick-arrows";
import {
  PICK_BRUSH_MAX,
  PICK_BRUSH_MIN,
  PICK_MOTIONS,
  PICK_SPAN_DEFAULT,
  PICK_SPAN_MAX,
  PICK_SPAN_MIN,
  clampPickBrush,
  clampPickSpan,
  createPickMarker,
  duplicatePickMarker,
  nextPickId,
  opaquePickCells,
  pickMarkersMove,
  pickMotion,
  stepPickSpan,
  withPickCells,
  type DotPickCell,
  type DotPickMarker,
  type PickMotion,
} from "@/lib/portfolio/dot-pick";
import { compositeMarkerFrame, defaultMarkerGifScale, encodeMarkerGif, markerGifFileName, markerGifScaleFits, MARKER_GIF_FRAMES } from "@/lib/portfolio/pixel-marker-play";
import { markerSaveCancel, openMarkerGifDestination, writeGifIntoDirectory, writeGifOnDesktop, writeGifToHandle } from "@/lib/portfolio/marker-gif-save";
import { pointerIsClick } from "@/lib/portfolio/purupuru";
import { wrapAngle } from "@/lib/portfolio/vector-marker";
import {
  PixelProjectError,
  decodePixelProject,
  encodePixelProject,
  pixelProjectFileName,
  pixelProjectTabName,
  PIXEL_PROJECT_MAX_BYTES,
  type PixelProject,
} from "@/lib/portfolio/pixel-project";
import { composeSheet, integerPixelFit, sliceFrame, splitPlan } from "@/lib/portfolio/sprite-sheet";
import { notify, addPixelScaled, addPixelDots, addMarkerGif, getPortfolioState } from "@/lib/portfolio/store";
import { TAG_DRAG } from "@/lib/portfolio/types";

type PixelTool = "pen" | "eraser" | "fill" | "grad" | "line" | "ellipse" | "ellipseFill" | "rect" | "rectFill" | "symmetry" | "dropper" | "replace" | "select" | "move" | "hand" | "paste" | "warp" | "stamp";
type WarpHandle = "nw" | "ne" | "se" | "sw" | "n" | "e" | "s" | "w" | "move" | "rotate";

type WarpPeer = { id: string; base: Uint8ClampedArray; image: boolean; clip: PixelClip; ox: number; oy: number };
type FloatPeer = { id: string; base: Uint8ClampedArray; clip: PixelClip; image: boolean; rest: ImagePlane | null };
type MovePeer = { id: string; kind: "pixel" | "image"; plane: ImagePlane | null };

type WarpLive = {
  tabId: string;
  base: Uint8ClampedArray;
  beforeSelect: PixelSelection | null;
  clip: PixelClip;
  ox: number;
  oy: number;
  cx: number;
  cy: number;
  scaleX: number;
  scaleY: number;
  degrees: number;
  filter: "nearest" | "bilinear" | "dot";
  lock: boolean;
  scope: "selection" | "canvas";
  peers: WarpPeer[];
};

type FloatLive = {
  mode: "menu" | "tool";
  layerId: string;
  base: Uint8ClampedArray;
  beforeSelect: PixelSelection;
  clip: PixelClip;
  x: number;
  y: number;
  image: boolean;
  peers: FloatPeer[];
};

type ColorPick = InkPick;

type CanvasLive = {
  tabId: string;
  base: Uint8ClampedArray;
  width: number;
  height: number;
  nextW: number;
  nextH: number;
  ax: CanvasAnchor;
  ay: CanvasAnchor;
  beforeSelect: PixelSelection | null;
};

type CanvasDraft = {
  widthText: string;
  heightText: string;
  nextW: number;
  nextH: number;
  ax: CanvasAnchor;
  ay: CanvasAnchor;
};

type TrimLive = {
  tabId: string;
  base: Uint8ClampedArray;
  width: number;
  height: number;
  bounds: TrimBounds;
  beforeSelect: PixelSelection | null;
};

type CanvasDim = { width: number; height: number };
type SheetDraft = {
  name: string;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  cols: number;
  rows: number;
};
type PixelStamp = StampCut & { id: string; name: string; png: string };
type PixelOrigin = { id: string | null; name: string } | null;
type PixelAsk =
  | { kind: "blank"; size: PixelSize }
  | { kind: "import"; width: number; height: number; rgba: Uint8ClampedArray; dotFit: boolean; origin: PixelOrigin }
  | { kind: "close"; id: string; last: boolean }
  | { kind: "project"; name: string };

type PixelLayer = {
  id: string;
  name: string;
  visible: boolean;
  /** 0–100. Display only. The pixel buffer stays as it was painted. */
  opacity: number;
  kind: PixelLayerKind;
  /** Canvas cell of an image plane's top-left. Pixel layers stay at 0. */
  x: number;
  y: number;
  imgW: number;
  imgH: number;
  pixels: Uint8ClampedArray;
  png: string;
  /** Pixel-layer picture that sticks out of the canvas. Null when `pixels` is the whole layer. */
  rest: ImagePlane | null;
  restPng: string;
  picks?: DotPickMarker[];
};

type TabLive = {
  id: string;
  name: string;
  size: PixelSize;
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  layers: PixelLayer[];
  activeLayerId: string;
  alphaOn: boolean;
  alphaUsed: boolean;
  extracted: boolean;
  used: PixelColor[];
  color: ColorPick;
  zoom: number | null;
  panX: number;
  panY: number;
  png: string;
  pngDirty: boolean;
  select: PixelSelection | null;
  symmetry: SymmetryAxis | null;
  /** Library image this canvas was opened from. Null when the canvas has no source image. */
  origin: PixelOrigin;
  /** Last project file name. The writable handle stays in memory and is not stored here. */
  projectName: string;
  /** Canvas size last saved from marker mode. Null until that mode records one. */
  picksBasis: PixelPickBasis | null;
  /** Reduced palette for this canvas. Null until one is generated. Independent of the 512-color cube. */
  reduced: ReducedPalette | null;
  /** True while the reduced palette is the one used for drawing. */
  reducedOn: boolean;
  /** Palette frozen when the last reduction finished. Edits and saved slots do not replace it. */
  reducedInitial: ReducedPalette | null;
};

type LayerRow = { id: string; name: string; visible: boolean; opacity: number; kind: PixelLayerKind };
type PixelSheetRow =
  | { kind: "tab"; id: string; name: string; nested: boolean }
  | { kind: "folder"; id: string; name: string; collapsed: boolean; count: number };
/** Transparency-edit controls only. Absent on ordinary pixel edits, so those undos leave the mode alone. */
type AlphaUiSnap = { edit: boolean; step: number; on: boolean };
/** Reduce-mode chrome only. Absent on ordinary edits, so those undos leave the mode alone. */
type PaletteUiSnap = { reduceMode: boolean; palettePick: "normal" | PresetCount };
/** Layer fields that are not RGBA. Every history entry stores these for the whole stack. */
type LayerSnapMeta = {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  kind: PixelLayerKind;
  x: number;
  y: number;
  imgW: number;
  imgH: number;
  picks?: DotPickMarker[];
};
type DocSnap = {
  activeLayerId: string;
  /** Stack order at the time of the snapshot. No pixel buffers. */
  layers: LayerSnapMeta[];
  /** Before-image of layers whose RGBA actually changed. Looked up by id, not by index. */
  changed: HistoryLayerPixels[];
  /**
   * Pen, eraser, and stamp only.
   * Absent means this entry stores whole layers in `changed`.
   * `before` writes the earlier RGBA. `after` writes the later RGBA.
   */
  diffs?: HistoryPixelDiff[];
  diffSide?: "before" | "after";
  origin: PixelOrigin;
  /** Canvas size the markers belonged to when this snapshot was taken. */
  picksBasis: PixelPickBasis | null;
  reduced: ReducedPalette | null;
  reducedOn: boolean;
  alphaUi?: AlphaUiSnap;
  paletteUi?: PaletteUiSnap;
};
type DocHistory = { undo: DocSnap[]; redo: DocSnap[] };

const TOOLS: { id: PixelTool; label: string }[] = [
  { id: "pen", label: "ペン" },
  { id: "eraser", label: "消しゴム" },
  { id: "dropper", label: "スポイト" },
  { id: "fill", label: "塗りつぶし" },
  { id: "grad", label: "グラデ" },
  { id: "line", label: "直線" },
  { id: "ellipse", label: "円・楕円" },
  { id: "ellipseFill", label: "円・楕円塗り" },
  { id: "rect", label: "四角形" },
  { id: "rectFill", label: "四角形塗り" },
  { id: "symmetry", label: "対称定規" },
  { id: "replace", label: "色置換" },
  { id: "select", label: "範囲選択" },
  { id: "move", label: "移動" },
];

const SELECT_KIND_LABEL = { rect: "四角形", lasso: "投げ縄", wand: "自動選択", color: "色指定選択" } as const;

/** Nine anchors. The extra odd pixel stays on the right and the bottom. */
const CANVAS_ANCHORS: { ax: CanvasAnchor; ay: CanvasAnchor; label: string }[] = [
  { ax: 0, ay: 0, label: "左上" },
  { ax: 1, ay: 0, label: "上中央" },
  { ax: 2, ay: 0, label: "右上" },
  { ax: 0, ay: 1, label: "左中央" },
  { ax: 1, ay: 1, label: "中央" },
  { ax: 2, ay: 1, label: "右中央" },
  { ax: 0, ay: 2, label: "左下" },
  { ax: 1, ay: 2, label: "下中央" },
  { ax: 2, ay: 2, label: "右下" },
];

function readCanvasEdge(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  return clampCanvasEdge(Number(text));
}

/** View shared by every tab, and kept when pixel mode is closed and opened again. */
const pixelView = { zoom: null as number | null, panX: 0, panY: 0, dock: null as number | null };
/** Layer list width. Kept when pixel mode is closed and opened again. */
let pixelLayerWidth = 216;
/** Pen color and eyedropper history. Shared across tabs, and kept when pixel mode closes. */
const pixelInk = { color: PIXEL_DEFAULT_INDEX as ColorPick, drops: [] as ColorPick[] };
let pixelInkLoaded = false;
let pixelTail: Promise<void> = Promise.resolve();
let pixelLayoutTail: Promise<void> = Promise.resolve();

function writePixelLayout(folders: readonly PixelTabFolder[], order: readonly PixelTabSlot[]): Promise<void> {
  const payload = JSON.stringify({ folders, order });
  const job = pixelLayoutTail.catch(() => undefined).then(() => writeKv(PIXEL_TAB_LAYOUT_KEY, payload));
  pixelLayoutTail = job.then(
    () => undefined,
    () => undefined,
  );
  return job;
}
let inkTail: Promise<void> = Promise.resolve();
let inkTimer = 0;

function flushPixelInk() {
  if (typeof window === "undefined" || !pixelInkLoaded) return;
  window.clearTimeout(inkTimer);
  inkTimer = 0;
  const payload = encodePixelInk(pixelInk.color, pixelInk.drops);
  const job = inkTail.catch(() => undefined).then(() => writeKv(PIXEL_INK_KEY, payload));
  inkTail = job.then(
    () => undefined,
    () => undefined,
  );
}

function schedulePixelInk() {
  if (typeof window === "undefined") return;
  window.clearTimeout(inkTimer);
  inkTimer = window.setTimeout(flushPixelInk, 200);
}

/** Copied pixels shared by every pixel tab. Closing a tab does not clear it. */
const pixelClipboard: { clip: PixelClip | null } = { clip: null };

if (typeof window !== "undefined") window.addEventListener("pagehide", flushPixelInk);
function nextTabName(names: readonly string[]): string {
  let max = 0;
  for (const name of names) {
    const match = /^キャンバス(\d+)$/.exec(name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `キャンバス${max + 1}`;
}

function layerId(): string {
  return `lay-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9)}`;
}

function makeLayer(width: number, height: number, names: readonly string[] = [], pixels?: Uint8ClampedArray): PixelLayer {
  return {
    id: layerId(),
    name: nextPixelLayerName(names),
    visible: true,
    opacity: 100,
    kind: "pixel",
    x: 0,
    y: 0,
    imgW: width,
    imgH: height,
    pixels: pixels ?? createPixels(width, height),
    png: "",
    rest: null,
    restPng: "",
  };
}

function makeImageLayer(width: number, height: number, pixels: Uint8ClampedArray, name: string): PixelLayer {
  return {
    id: layerId(),
    name: name.trim().slice(0, 24) || "画像",
    visible: true,
    opacity: 100,
    kind: "image",
    x: 0,
    y: 0,
    imgW: width,
    imgH: height,
    pixels,
    png: "",
    rest: null,
    restPng: "",
  };
}

function toPlane(layer: PixelLayer): ImagePlane {
  return { x: layer.x, y: layer.y, width: layer.imgW, height: layer.imgH, pixels: layer.pixels };
}

function cloneRest(rest: ImagePlane | null | undefined): ImagePlane | null {
  if (!rest || rest.width < 1 || rest.height < 1 || rest.pixels.length < rest.width * rest.height * 4) return null;
  return { x: rest.x, y: rest.y, width: rest.width, height: rest.height, pixels: new Uint8ClampedArray(rest.pixels) };
}

function makeTab(edge: number, names: readonly string[] = []): TabLive {
  const square = clampCanvasEdge(Math.round(edge)) ?? 64;
  const legacy: PixelSize = isPixelSize(square) ? square : 64;
  const layer = makeLayer(square, square);
  layer.name = "レイヤー1";
  return {
    id: `pix-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9)}`,
    name: nextTabName(names),
    size: legacy,
    width: square,
    height: square,
    pixels: layer.pixels,
    layers: [layer],
    activeLayerId: layer.id,
    alphaOn: true,
    alphaUsed: false,
    extracted: false,
    used: [],
    color: PIXEL_DEFAULT_INDEX,
    zoom: null,
    panX: 0,
    panY: 0,
    png: "",
    pngDirty: true,
    select: null,
    symmetry: null,
    origin: null,
    projectName: "",
    picksBasis: null,
    reduced: null,
    reducedOn: false,
    reducedInitial: null,
  };
}

function soloLayers(pixels: Uint8ClampedArray, name = "レイヤー1"): { layers: PixelLayer[]; activeLayerId: string } {
  const layer = makeLayer(1, 1, [], pixels);
  layer.name = name;
  return { layers: [layer], activeLayerId: layer.id };
}

function cloneOrigin(origin: PixelOrigin): PixelOrigin {
  if (!origin) return null;
  const name = origin.name.trim();
  const id = origin.id && origin.id.trim() ? origin.id : null;
  if (!name && !id) return null;
  return { id, name };
}

type ImportDetail = {
  mode: "fit" | "new";
  edge: number;
  brightness: number;
  contrast: number;
  value: boolean;
  edgeOn: boolean;
  edgeStrength: number;
};

function importDotTune(detail: ImportDetail): ImportDotTune {
  return {
    brightness: detail.brightness,
    contrast: detail.contrast,
    value: detail.value,
    edge: detail.edgeOn,
    edgeStrength: detail.edgeStrength,
  };
}

function paintPixelPreview(canvas: HTMLCanvasElement, pixels: Uint8ClampedArray, width: number, height: number) {
  const scale = Math.max(1, Math.floor(Math.min(256 / Math.max(1, width), 256 / Math.max(1, height))));
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const sourceCtx = source.getContext("2d");
  if (!ctx || !sourceCtx || pixels.length < width * height * 4) return;
  sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
}

function isRgbPick(value: ColorPick): value is { r: number; g: number; b: number } {
  return typeof value === "object";
}

function samePixelSelection(a: PixelSelection | null, b: PixelSelection | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === "rect" && b.kind === "rect") {
    return a.rect.x === b.rect.x && a.rect.y === b.rect.y && a.rect.w === b.rect.w && a.rect.h === b.rect.h;
  }
  if (a.kind !== "lasso" || b.kind !== "lasso") return false;
  if (a.bounds.x !== b.bounds.x || a.bounds.y !== b.bounds.y || a.bounds.w !== b.bounds.w || a.bounds.h !== b.bounds.h) return false;
  if (a.mask.length !== b.mask.length) return false;
  for (let index = 0; index < a.mask.length; index += 1) {
    if (a.mask[index] !== b.mask[index]) return false;
  }
  return true;
}

function recallPixel(): Promise<{ size: PixelSize; png: string; backdrop: PixelBackdrop; tabsRaw: string; inkRaw: string; bankRaw: string }> {
  const job = pixelTail.catch(() => undefined).then(async () => {
    const raw = await readKvString(PIXEL_SIZE_KEY, "64");
    const png = await readKvString(PIXEL_PNG_KEY, "");
    const tabsRaw = await readKvString(PIXEL_TABS_KEY, "");
    const inkRaw = await readKvString(PIXEL_INK_KEY, "");
    const bankRaw = await readKvString(PIXEL_PALETTE_BANK_KEY, "");
    const backdrop = pixelBackdrop(await readKvString(PIXEL_BACKDROP_KEY, "checker"));
    const size = Number(raw);
    return { size: isPixelSize(size) ? size : 64, png, backdrop, tabsRaw, inkRaw, bankRaw };
  });
  pixelTail = job.then(
    () => undefined,
    () => undefined,
  );
  return job;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  } catch {
    return null;
  }
}

function pngBlobRect(data: Uint8ClampedArray, width: number, height: number): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob && blob.size > 0 ? blob : null), "image/png"));
}

function pngBlob(data: Uint8ClampedArray, size: number): Promise<Blob | null> {
  return pngBlobRect(data, size, size);
}

async function encodePng(data: Uint8ClampedArray, width: number, height = width): Promise<string> {
  const blob = await pngBlobRect(data, width, height);
  if (!blob) return "";
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

function decodePng(base64: string, width: number, height = width): Promise<Uint8ClampedArray | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const naturalW = img.naturalWidth;
      const naturalH = img.naturalHeight;
      if (naturalW < 1 || naturalH < 1) {
        resolve(null);
        return;
      }
      const scratch = document.createElement("canvas");
      scratch.width = naturalW;
      scratch.height = naturalH;
      const ctx = scratch.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const src = ctx.getImageData(0, 0, naturalW, naturalH).data;
      if (naturalW === width && naturalH === height) {
        resolve(new Uint8ClampedArray(src));
        return;
      }
      resolve(width === height ? blitContain(src, naturalW, naturalH, width) : null);
    };
    img.onerror = () => resolve(null);
    img.src = `data:image/png;base64,${base64}`;
  });
}

async function rgbaFromBlob(blob: Blob): Promise<{ width: number; height: number; rgba: Uint8ClampedArray } | null> {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(blob);
    if (bitmap.width < 1 || bitmap.height < 1) return null;
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0);
    return { width: bitmap.width, height: bitmap.height, rgba: new Uint8ClampedArray(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data) };
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
}

const IMAGE_PLANE_MAX = 4096;

async function readImageExact(blob: Blob): Promise<{ width: number; height: number; rgba: Uint8ClampedArray } | null> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.length >= 8 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) {
    const decoded = await decodeRgbaPng(bytes);
    if (decoded) return { width: decoded.width, height: decoded.height, rgba: decoded.rgba };
  }
  return rgbaFromBlob(new Blob([bytes], { type: blob.type || "application/octet-stream" }));
}

/** Display-only horizontal mirror. The component writes this. Pixels, history, and files ignore it. */
const viewMirror = { x: false };

function flipBufferVertical(data: Uint8ClampedArray, width: number, height: number): boolean {
  if (width < 1 || height < 2 || data.length < width * height * 4) return false;
  const copy = new Uint8ClampedArray(data);
  let changed = false;
  const stride = width * 4;
  for (let y = 0; y < height; y += 1) {
    const from = (height - 1 - y) * stride;
    const to = y * stride;
    for (let index = 0; index < stride; index += 1) {
      if (data[to + index] !== copy[from + index]) changed = true;
      data[to + index] = copy[from + index];
    }
  }
  return changed;
}

/** Pen tips on some digitizers report button -1 while the primary bit is down. Mouse stays button 0. */
function tipDown(event: { button: number; buttons?: number; pointerType?: string }): boolean {
  if (event.button === 0) return true;
  return event.pointerType === "pen" && event.button < 0 && ((event.buttons ?? 0) & 1) === 1;
}

function cellAt(clientX: number, clientY: number, canvas: HTMLCanvasElement, width: number, height: number): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  const x = Math.floor(((clientX - rect.left) / rect.width) * width);
  const y = Math.floor(((clientY - rect.top) / rect.height) * height);
  if (x < 0 || y < 0 || x >= width || y >= height) return null;
  return viewCellToLogical(x, y, width, viewMirror.x);
}

function cellAtOpen(clientX: number, clientY: number, canvas: HTMLCanvasElement, width: number, height: number): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1 || width < 1 || height < 1) return null;
  const point = viewCellToLogical(
    Math.floor(((clientX - rect.left) / rect.width) * width),
    Math.floor(((clientY - rect.top) / rect.height) * height),
    width,
    viewMirror.x,
  );
  return point;
}

function pointAtOpen(clientX: number, clientY: number, canvas: HTMLCanvasElement, width: number, height: number): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1 || width < 1 || height < 1) return null;
  return viewPointToLogical(((clientX - rect.left) / rect.width) * width, ((clientY - rect.top) / rect.height) * height, width, viewMirror.x);
}

function cellAtClamped(clientX: number, clientY: number, canvas: HTMLCanvasElement, width: number, height: number): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1 || width < 1 || height < 1) return null;
  const x = Math.floor(((clientX - rect.left) / rect.width) * width);
  const y = Math.floor(((clientY - rect.top) / rect.height) * height);
  const visualX = Math.max(0, Math.min(width - 1, x));
  const visualY = Math.max(0, Math.min(height - 1, y));
  return viewCellToLogical(visualX, visualY, width, viewMirror.x);
}

/** Inclusive cells where an open drag overlaps the canvas. A drag that misses the canvas is empty. */
function openSelectionRect(x0: number, y0: number, x1: number, y1: number, width: number, height: number): { x: number; y: number; w: number; h: number } | null {
  if (width < 1 || height < 1) return null;
  const left = Math.max(0, Math.min(x0, x1));
  const right = Math.min(width - 1, Math.max(x0, x1));
  const top = Math.max(0, Math.min(y0, y1));
  const bottom = Math.min(height - 1, Math.max(y0, y1));
  if (left > right || top > bottom) return null;
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

function isInternalDrag(types: readonly string[]): boolean {
  return types.includes(SHOT_DRAG) || types.includes(OWN_FILE_DRAG) || types.includes(TAG_DRAG) || types.includes(GIF_FRAME_DRAG);
}

function isGalleryShotDrag(types: readonly string[]): boolean {
  return types.includes(SHOT_DRAG) || types.includes(OWN_FILE_DRAG);
}

function imageFilesFrom(transfer: DataTransfer): File[] {
  return Array.from(transfer.files).filter((file) => file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp)$/i.test(file.name));
}

function dragText(transfer: DataTransfer, type: string): string {
  try {
    return transfer.getData(type);
  } catch {
    return "";
  }
}

function RgbaThumb({ rgba, width, height, zoom }: { rgba: Uint8ClampedArray; width: number; height: number; zoom: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  }, [rgba, width, height]);
  return <canvas ref={ref} width={width} height={height} style={{ width: Math.max(1, width * zoom), height: Math.max(1, height * zoom) }} />;
}

type SaveHandle = {
  name?: string;
  getFile?: () => Promise<File>;
  createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>;
};

function pngSavePicker():
  | ((options: { suggestedName?: string; types?: { description?: string; accept: Record<string, string[]> }[] }) => Promise<SaveHandle>)
  | null {
  const host = window as Window & {
    showSaveFilePicker?: (options: { suggestedName?: string; types?: { description?: string; accept: Record<string, string[]> }[] }) => Promise<SaveHandle>;
  };
  return typeof host.showSaveFilePicker === "function" ? host.showSaveFilePicker.bind(host) : null;
}

function projectOpenPicker():
  | ((options: { multiple?: boolean; types?: { description?: string; accept: Record<string, string[]> }[] }) => Promise<SaveHandle[]>)
  | null {
  const host = window as Window & {
    showOpenFilePicker?: (options: { multiple?: boolean; types?: { description?: string; accept: Record<string, string[]> }[] }) => Promise<SaveHandle[]>;
  };
  return typeof host.showOpenFilePicker === "function" ? host.showOpenFilePicker.bind(host) : null;
}

const PROJECT_FILE_TYPE = { description: "ピクセルプロジェクト", accept: { "application/octet-stream": [".pdxpixel"] } };

type ReducePreviewLayer = {
  id: string;
  pixels: Uint8ClampedArray;
  rest: ImagePlane | null;
};

type ReducePreview = {
  tabId: string;
  count: ReducedCount;
  palette: ReducedPalette;
  source: ReducePreviewLayer[];
  view: ReducePreviewLayer[];
};

const REDUCE_HUE_COLORS = [
  { name: "赤", r: 255, g: 0, b: 0 },
  { name: "青", r: 0, g: 0, b: 255 },
  { name: "黄", r: 255, g: 255, b: 0 },
  { name: "緑", r: 0, g: 255, b: 0 },
  { name: "紫", r: 128, g: 0, b: 128 },
  { name: "橙", r: 255, g: 128, b: 0 },
] as const;
const REDUCE_HUE_DEFAULT = REDUCE_HUE_COLORS.find((color) => color.name === "黄") ?? REDUCE_HUE_COLORS[0];

function reduceHueKey(color: { r: number; g: number; b: number }) {
  return `${color.r},${color.g},${color.b}`;
}

function reduceHueHex(color: { r: number; g: number; b: number }) {
  const byte = (value: number) => value.toString(16).padStart(2, "0");
  return `#${byte(color.r)}${byte(color.g)}${byte(color.b)}`.toUpperCase();
}

function hueChipAt(x: number, y: number): string | null {
  const node = document.elementFromPoint(x, y);
  if (!(node instanceof Element)) return null;
  const key = node.closest("[data-hue-key]")?.getAttribute("data-hue-key");
  if (!key) return null;
  return REDUCE_HUE_COLORS.some((color) => reduceHueKey(color) === key) ? key : null;
}

type MultiDrag = { pointer: number; on: boolean; seen: Set<string>; x: number; y: number };

/** A straight drag crosses the checkbox when the segment touches its box, including a fast jump. */
function dragCrossesBox(x0: number, y0: number, x1: number, y1: number, box: { left: number; top: number; right: number; bottom: number }): boolean {
  const yMin = Math.min(y0, y1);
  const yMax = Math.max(y0, y1);
  if (yMax < box.top || yMin > box.bottom) return false;
  const spanTop = Math.max(yMin, box.top);
  const spanBottom = Math.min(yMax, box.bottom);
  const dy = y1 - y0;
  const xAt = (y: number) => (Math.abs(dy) < 0.001 ? x0 : x0 + ((x1 - x0) * (y - y0)) / dy);
  const left = Math.min(xAt(spanTop), xAt(spanBottom));
  const right = Math.max(xAt(spanTop), xAt(spanBottom));
  return right >= box.left && left <= box.right;
}

const WHEEL_HUES = 36;
const WHEEL_RINGS = 9;
const WHEEL_INNER = 8;
const WHEEL_OUTER = 49;

function hsvToRgb(hue: number, sat: number, value: number) {
  const h = ((hue % 360) + 360) % 360;
  const c = value * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = value - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

function rgbToHsv(r: number, g: number, b: number) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === rn) hue = ((gn - bn) / delta) % 6;
    else if (max === gn) hue = (bn - rn) / delta + 2;
    else hue = (rn - gn) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return { h: hue, s: max === 0 ? 0 : delta / max, v: max };
}

const LIGHT_LIMIT = 10;
const LIGHT_STEP = 0.045;

function clampUnit(value: number) {
  return Math.max(0, Math.min(1, value));
}

function rgbToHsl(r: number, g: number, b: number) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const delta = max - min;
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h = max === rn ? (gn - bn) / delta + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / delta + 2 : (rn - gn) / delta + 4;
  return { h: h * 60, s, l };
}

function hslToRgb(hue: number, sat: number, light: number) {
  const h = ((hue % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = light - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

function wheelRgb(hue: number, sat: number, step: number) {
  const base = hsvToRgb(hue, sat, 1);
  if (step === 0) return base;
  const hsl = rgbToHsl(base.r, base.g, base.b);
  return hslToRgb(hsl.h, hsl.s, clampUnit(hsl.l + step * LIGHT_STEP));
}

function lightLabel(step: number) {
  if (step > 0) return `+${step}`;
  if (step < 0) return `${step}`;
  return "±0";
}

function paintColorWheel(canvas: HTMLCanvasElement, step: number) {
  const size = 480;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(size * ratio);
  canvas.height = Math.round(size * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const outer = (size / 2) * (WHEEL_OUTER / 50);
  const inner = (size / 2) * (WHEEL_INNER / 50);
  for (let ring = 0; ring < WHEEL_RINGS; ring += 1) {
    const sat = (ring + 1) / WHEEL_RINGS;
    const r0 = inner + ((outer - inner) * ring) / WHEEL_RINGS;
    const r1 = inner + ((outer - inner) * (ring + 1)) / WHEEL_RINGS;
    for (let slice = 0; slice < WHEEL_HUES; slice += 1) {
      const hue = ((slice + 0.5) / WHEEL_HUES) * 360;
      const color = wheelRgb(hue, sat, step);
      const a0 = ((slice / WHEEL_HUES) * 2 - 0.5) * Math.PI;
      const a1 = (((slice + 1) / WHEEL_HUES) * 2 - 0.5) * Math.PI;
      const gap = 0.012;
      ctx.beginPath();
      ctx.arc(cx, cy, r1 - 0.7, a0 + gap, a1 - gap);
      ctx.arc(cx, cy, r0 + 0.7, a1 - gap, a0 + gap, true);
      ctx.closePath();
      ctx.fillStyle = `rgb(${color.r} ${color.g} ${color.b})`;
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, inner - 0.5, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
}

function wheelColorAt(x: number, y: number, width: number, height: number, step: number) {
  const cx = width / 2;
  const cy = height / 2;
  const dx = ((x - cx) / width) * 100;
  const dy = ((y - cy) / height) * 100;
  const dist = Math.hypot(dx, dy);
  if (dist > WHEEL_OUTER + 2) return null;
  if (dist <= WHEEL_INNER) return { r: 255, g: 255, b: 255 };
  const span = WHEEL_OUTER - WHEEL_INNER;
  const ring = Math.max(0, Math.min(WHEEL_RINGS - 1, Math.floor(((dist - WHEEL_INNER) / span) * WHEEL_RINGS)));
  const sat = (ring + 1) / WHEEL_RINGS;
  const turn = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
  const slice = Math.max(0, Math.min(WHEEL_HUES - 1, Math.floor((turn / (Math.PI * 2)) * WHEEL_HUES)));
  return wheelRgb(((slice + 0.5) / WHEEL_HUES) * 360, sat, step);
}

function ColorWheel({ color, light, onPick }: { color: { r: number; g: number; b: number } | null; light: number; onPick: (rgb: { r: number; g: number; b: number }) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ pointerId: number; key: string } | null>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) paintColorWheel(canvas, light);
  }, [light]);
  const pick = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const rgb = wheelColorAt(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, light);
    if (!rgb || !dragRef.current) return;
    const key = `${rgb.r},${rgb.g},${rgb.b}`;
    if (dragRef.current.key === key) return;
    dragRef.current.key = key;
    onPick(rgb);
  };
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || event.pointerId !== dragRef.current.pointerId) return;
    dragRef.current = null;
  };
  const mark = color ? (() => {
    const hsv = rgbToHsv(color.r, color.g, color.b);
    const radius = hsv.s < 0.04 ? 0 : WHEEL_INNER + (WHEEL_OUTER - WHEEL_INNER) * hsv.s;
    const angle = ((hsv.h - 90) * Math.PI) / 180;
    return { left: `${50 + Math.cos(angle) * radius}%`, top: `${50 + Math.sin(angle) * radius}%` };
  })() : null;
  return (
    <div
      className="pixel-wheel"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { pointerId: event.pointerId, key: "" };
        pick(event);
      }}
      onPointerMove={(event) => {
        if (!dragRef.current || event.pointerId !== dragRef.current.pointerId) return;
        pick(event);
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      {mark ? <span className="pixel-wheel-mark" style={mark} /> : null}
    </div>
  );
}

const HONEY_DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

function hexSpiral(count: number) {
  const cells = [{ q: 0, r: 0 }];
  const step = (q: number, r: number, dir: number) => {
    const move = HONEY_DIRS[dir] ?? HONEY_DIRS[0]!;
    return { q: q + move[0], r: r + move[1] };
  };
  for (let ring = 1; cells.length < count; ring += 1) {
    let cursor = { q: 0, r: 0 };
    for (let index = 0; index < ring; index += 1) cursor = step(cursor.q, cursor.r, 4);
    for (let side = 0; side < 6 && cells.length < count; side += 1) {
      for (let index = 0; index < ring && cells.length < count; index += 1) {
        cells.push(cursor);
        cursor = step(cursor.q, cursor.r, side);
      }
    }
  }
  return cells;
}

type HoneyCell = {
  key: string;
  color: { r: number; g: number; b: number } | null;
  /** Placement uses this original color so a lightness shift does not scramble the wheel. */
  basis?: { r: number; g: number; b: number } | null;
  selected: boolean;
  label: string;
  title?: string;
  onClick: () => void;
  onContextMenu?: (event: ReactMouseEvent) => void;
};

function pointInPointyHex(px: number, py: number, cx: number, cy: number, radius: number) {
  const dx = Math.abs(px - cx);
  const dy = Math.abs(py - cy);
  const flat = (Math.sqrt(3) / 2) * radius;
  if (dx > flat || dy > radius) return false;
  return flat * dy + radius * 0.5 * dx <= flat * radius;
}

function nearestWhiteIndex(colors: readonly ({ r: number; g: number; b: number } | null)[]) {
  let best = -1;
  let score = Infinity;
  colors.forEach((color, index) => {
    if (!color) return;
    const dist = (255 - color.r) ** 2 + (255 - color.g) ** 2 + (255 - color.b) ** 2;
    if (dist < score) {
      score = dist;
      best = index;
    }
  });
  return best;
}

function shiftPaletteLight(color: { r: number; g: number; b: number }, step: number) {
  if (step === 0) return { r: color.r, g: color.g, b: color.b };
  const hsl = rgbToHsl(color.r, color.g, color.b);
  return hslToRgb(hsl.h, hsl.s, clampUnit(hsl.l + step * LIGHT_STEP));
}

function ClearPaletteSlot() {
  return <span className="pixel-clear-slot" role="img" aria-label="透明色" />;
}

function Honeycomb({ label, cells, clearHex = false, clearOn = false, onClear }: { label: string; cells: HoneyCell[]; clearHex?: boolean; clearOn?: boolean; onClear?: () => void }) {
  const dragRef = useRef<number | null>(null);
  const lastKey = useRef<string | null>(null);
  const blankId = `pixel-hex-blank-${useId().replace(/:/g, "")}`;
  if (cells.length < 1) return null;
  const radius = 12;
  const spiral = hexSpiral(Math.max(1, cells.length));
  const placed = spiral.map((cell) => {
    const x = radius * Math.sqrt(3) * (cell.q + cell.r / 2);
    const y = radius * 1.5 * cell.r;
    const ring = Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(-cell.q - cell.r));
    return { x, y, ring, angle: Math.atan2(y, x) };
  });
  const basisOf = (cell: HoneyCell) => cell.basis ?? cell.color;
  const colored = cells.map((cell, index) => ({ cell, index })).filter((item) => basisOf(item.cell));
  const blanks = cells.map((cell, index) => ({ cell, index })).filter((item) => !basisOf(item.cell));
  const centerSpot = placed.find((spot) => spot.ring === 0) ?? placed[0];
  let centerItem = colored[0];
  let whitest = Infinity;
  for (const item of colored) {
    const color = basisOf(item.cell);
    if (!color || !centerItem) continue;
    const dist = (255 - color.r) ** 2 + (255 - color.g) ** 2 + (255 - color.b) ** 2;
    if (dist < whitest) {
      whitest = dist;
      centerItem = item;
    }
  }
  const spotOf = new Array<(typeof placed)[number] | undefined>(cells.length);
  const used = new Set<(typeof placed)[number]>();
  if (centerItem && centerSpot) {
    spotOf[centerItem.index] = centerSpot;
    used.add(centerSpot);
  }
  const maxRing = placed.reduce((max, spot) => Math.max(max, spot.ring), 1);
  const toneOf = (color: { r: number; g: number; b: number }) => {
    const hsl = rgbToHsl(color.r, color.g, color.b);
    const hsv = rgbToHsv(color.r, color.g, color.b);
    const satPull = (1 - hsv.s) * 0.1 * hsl.l;
    const radial = Math.max(0, Math.min(1, 1 - hsl.l - satPull));
    return { hsl, sat: hsv.s, radial };
  };
  const rest = colored.filter((item) => item !== centerItem).sort((a, b) => {
    const left = toneOf(basisOf(a.cell)!);
    const right = toneOf(basisOf(b.cell)!);
    return right.hsl.l - left.hsl.l || left.sat - right.sat || left.hsl.h - right.hsl.h || a.index - b.index;
  });
  const hueAngle = (hue: number) => ((hue - 90) * Math.PI) / 180;
  const angleDelta = (a: number, b: number) => {
    const turn = Math.abs(a - b) % (Math.PI * 2);
    return Math.min(turn, Math.PI * 2 - turn);
  };
  const grayAngle = Math.PI;
  for (const item of rest) {
    const tone = toneOf(basisOf(item.cell)!);
    const gray = tone.sat < 0.14;
    const target = gray ? grayAngle : hueAngle(tone.hsl.h);
    let bestSpot: (typeof placed)[number] | null = null;
    let bestCost = Infinity;
    for (const spot of placed) {
      if (used.has(spot)) continue;
      const lightCost = (tone.radial - spot.ring / maxRing) ** 2;
      const angCost = (angleDelta(target, spot.angle) / Math.PI) ** 2;
      const cost = lightCost * 4.2 + angCost * (gray ? 0.65 : 0.35 + tone.sat * 0.85);
      if (cost < bestCost) {
        bestCost = cost;
        bestSpot = spot;
      }
    }
    if (!bestSpot) continue;
    used.add(bestSpot);
    spotOf[item.index] = bestSpot;
  }
  const leftover = placed.filter((spot) => !used.has(spot));
  blanks.forEach((item, index) => {
    spotOf[item.index] = leftover[index];
  });
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const spot of placed) {
    minX = Math.min(minX, spot.x - radius);
    minY = Math.min(minY, spot.y - radius);
    maxX = Math.max(maxX, spot.x + radius);
    maxY = Math.max(maxY, spot.y + radius);
  }
  let clearSpot: { x: number; y: number } | null = null;
  if (clearHex && placed.length > 0) {
    const flat = (Math.sqrt(3) / 2) * radius;
    const hexWidth = radius * Math.sqrt(3);
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const spot of placed) {
      right = Math.max(right, spot.x + flat);
      top = Math.min(top, spot.y - radius);
      bottom = Math.max(bottom, spot.y + radius);
    }
    clearSpot = { x: right + hexWidth * 1.5, y: (top + bottom) / 2 };
    minX = Math.min(minX, clearSpot.x - radius);
    maxX = Math.max(maxX, clearSpot.x + radius);
    minY = Math.min(minY, clearSpot.y - radius);
    maxY = Math.max(maxY, clearSpot.y + radius);
  }
  const pad = 3;
  const width = Math.max(1, maxX - minX + pad * 2);
  const height = Math.max(1, maxY - minY + pad * 2);
  const points = (x: number, y: number) =>
    Array.from({ length: 6 }, (_, index) => {
      const angle = (Math.PI / 180) * (60 * index - 90);
      const px = x - minX + pad + radius * Math.cos(angle);
      const py = y - minY + pad + radius * Math.sin(angle);
      return `${px},${py}`;
    }).join(" ");
  const cellAt = (clientX: number, clientY: number, svg: SVGSVGElement): HoneyCell | "clear" | null => {
    const rect = svg.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    const view = svg.viewBox.baseVal;
    const px = ((clientX - rect.left) / rect.width) * (view.width || width);
    const py = ((clientY - rect.top) / rect.height) * (view.height || height);
    let best = -1;
    let bestDist = Infinity;
    cells.forEach((cell, index) => {
      const spot = spotOf[index];
      if (!spot || !cell.color) return;
      const cx = spot.x - minX + pad;
      const cy = spot.y - minY + pad;
      if (!pointInPointyHex(px, py, cx, cy, radius)) return;
      const dist = Math.hypot(px - cx, py - cy);
      if (dist < bestDist) {
        bestDist = dist;
        best = index;
      }
    });
    if (best >= 0) return cells[best] ?? null;
    if (clearSpot && onClear) {
      const cx = clearSpot.x - minX + pad;
      const cy = clearSpot.y - minY + pad;
      if (pointInPointyHex(px, py, cx, cy, radius)) return "clear";
    }
    return null;
  };
  const pickAt = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (dragRef.current !== event.pointerId) return;
    const hit = cellAt(event.clientX, event.clientY, event.currentTarget);
    if (hit === "clear") {
      if (lastKey.current === "__clear__") return;
      lastKey.current = "__clear__";
      onClear?.();
      return;
    }
    if (!hit || lastKey.current === hit.key) return;
    lastKey.current = hit.key;
    hit.onClick();
  };
  const endDrag = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (dragRef.current !== event.pointerId) return;
    dragRef.current = null;
    lastKey.current = null;
  };
  return (
    <svg
      className={clearSpot ? "pixel-honeycomb is-with-clear" : "pixel-honeycomb"}
      style={clearSpot ? { ["--honey-aspect" as string]: width / height } : undefined}
      viewBox={`0 0 ${width} ${height}`}
      role="listbox"
      aria-label={label}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = event.pointerId;
        lastKey.current = null;
        pickAt(event);
      }}
      onPointerMove={pickAt}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <defs>
        <pattern id={blankId} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#f4efe6" />
          <path d="M0 0h3v3H0zM3 3h3v3H3z" fill="#c8bfb2" />
        </pattern>
      </defs>
      {cells.map((cell, index) => {
        const spot = spotOf[index];
        if (!spot) return null;
        return (
          <polygon
            key={cell.key}
            role="option"
            aria-selected={cell.selected}
            aria-label={cell.label}
            points={points(spot.x, spot.y)}
            fill={cell.color ? `rgb(${cell.color.r} ${cell.color.g} ${cell.color.b})` : `url(#${blankId})`}
            className={cell.selected ? "is-on" : undefined}
          >
            {cell.title ? <title>{cell.title}</title> : null}
          </polygon>
        );
      })}
      {clearSpot ? (
        <polygon points={points(clearSpot.x, clearSpot.y)} fill={`url(#${blankId})`} aria-label="透明色" pointerEvents="none">
          <title>透明色</title>
        </polygon>
      ) : null}
      {cells.map((cell, index) => {
        const spot = spotOf[index];
        if (!spot) return null;
        return (
          <polygon
            key={`${cell.key}-line`}
            points={points(spot.x, spot.y)}
            fill="none"
            stroke="#fff"
            strokeWidth="0.75"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="miter"
            strokeMiterlimit="2"
            pointerEvents="none"
          />
        );
      })}
      {clearSpot ? (
        <polygon
          points={points(clearSpot.x, clearSpot.y)}
          fill="none"
          stroke="#fff"
          strokeWidth="0.75"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="miter"
          strokeMiterlimit="2"
          pointerEvents="none"
        />
      ) : null}
      {cells.map((cell, index) => {
        const spot = spotOf[index];
        if (!spot) return null;
        return (
          <polygon
            key={`${cell.key}-hit`}
            points={points(spot.x, spot.y)}
            fill="transparent"
            stroke={cell.selected ? "#ffe14a" : "transparent"}
            strokeWidth={cell.selected ? 2.4 : 0}
            style={{ cursor: "pointer" }}
            onContextMenu={cell.onContextMenu}
          />
        );
      })}
      {clearSpot && onClear ? (
        <polygon
          points={points(clearSpot.x, clearSpot.y)}
          fill="transparent"
          stroke={clearOn ? "#ffe14a" : "transparent"}
          strokeWidth={clearOn ? 2.4 : 0}
          style={{ cursor: "pointer" }}
          role="option"
          aria-label="透明色"
          aria-selected={clearOn}
        />
      ) : null}
    </svg>
  );
}

function PixelFoldMark({ folded }: { folded: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d={folded ? "M3 6.2 8 11.2 13 6.2" : "M3 9.8 8 4.8 13 9.8"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PixelBoard({ onMarkerStudio }: { onMarkerStudio?: (on: boolean) => void } = {}) {
  const viewRef = useRef<HTMLCanvasElement>(null);
  const outlinePreviewRef = useRef<HTMLCanvasElement>(null);
  const overviewRef = useRef<HTMLCanvasElement>(null);
  const viewFrameRef = useRef<ImageData | null>(null);
  const overviewFrameRef = useRef<ImageData | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const selectMenuRef = useRef<HTMLDivElement>(null);
  const floatMenuRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const dockMinRef = useRef(160);
  const frameRef = useRef<HTMLDivElement>(null);
  const seed = useRef<TabLive | null>(null);
  if (!seed.current) seed.current = makeTab(64);
  const tabsRef = useRef<TabLive[]>([seed.current]);
  const foldersRef = useRef<PixelTabFolder[]>([]);
  const orderRef = useRef<PixelTabSlot[]>([]);
  const sheetRef = useRef<PixelSheetRow[]>([]);
  const activeIdRef = useRef(seed.current.id);
  const pixelsRef = useRef<Uint8ClampedArray>(seed.current.pixels);
  const histories = useRef(new Map<string, DocHistory>());
  const sizeRef = useRef<number>(64);
  const heightRef = useRef<number>(64);
  const spanRef = useRef<PixelGrid>({ width: 64, height: 64 });
  const readyRef = useRef(false);
  const toolRef = useRef<PixelTool>("pen");
  const handHoldRef = useRef(false);
  const colorRef = useRef<ColorPick>(pixelInk.color);
  const drawingRef = useRef(false);
  const penApproachRef = useRef<{ pointer: number; started: boolean; blocked: boolean } | null>(null);
  const pointerWatchRef = useRef<(() => void) | null>(null);
  const penLiveRef = useRef<{
    image: boolean;
    approach: boolean;
    before: Uint8ClampedArray;
    x: number;
    y: number;
    imgW: number;
    imgH: number;
    layerId: string;
  } | null>(null);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const strokePoints = useRef<{ x: number; y: number }[]>([]);
  const strokeBefore = useRef<Uint8ClampedArray | null>(null);
  const symmetryCursorRef = useRef<{ x: number; y: number } | null>(null);
  const strokeCoverRef = useRef<PixelDirtyRect | null>(null);
  const strokeInkRef = useRef<PixelColor | null>(null);
  const askRef = useRef<PixelAsk | null>(null);
  const libraryStageRef = useRef<string | null>(null);
  const saveTimer = useRef(0);
  const alphaEditRef = useRef(false);
  const alphaStepRef = useRef<number>(50);
  const alphaOnRef = useRef(true);
  const alphaUsedRef = useRef(false);
  const dirtyRef = useRef<PixelDirtyRect | null>(null);
  const extractedRef = useRef(false);
  const usedRef = useRef<PixelColor[]>([]);
  const reducedRef = useRef<ReducedPalette | null>(null);
  const reducedOnRef = useRef(false);
  const reducePreviewRef = useRef<ReducePreview | null>(null);
  const reduceDialogRef = useRef<ReducePreview | null>(null);
  const reducePrepRef = useRef<ReducePrep | null>(null);
  const reducePaletteRef = useRef<ReducePaletteCache | null>(null);
  const reduceDitherRef = useRef<{ palette: ReducedPalette; plans: (CheckerDitherPlan | null)[] } | null>(null);
  const reduceEdgeRef = useRef<{ palette: ReducedPalette; dithered: boolean; ditherStrength: number; plans: (EdgePreservePlan | null)[] } | null>(null);
  const reduceDialogCanvas = useRef<HTMLCanvasElement | null>(null);
  const reduceHueOnRef = useRef(false);
  const reduceHueKeyRef = useRef(REDUCE_HUE_DEFAULT ? reduceHueKey(REDUCE_HUE_DEFAULT) : "");
  const reduceHuePreviewKeyRef = useRef<string | null>(null);
  const reduceHueDragRef = useRef<{ pointer: number } | null>(null);
  const reduceValueOnRef = useRef(false);
  const reduceDitherOnRef = useRef(false);
  const reduceDitherStrengthRef = useRef(100);
  const reduceBrightnessRef = useRef(0);
  const reduceContrastRef = useRef(0);
  const reduceEdgeOnRef = useRef(false);
  const reduceEdgeStrengthRef = useRef(100);
  const reduceModeIds = useRef(new Set<string>());
  const palettePickRef = useRef<"normal" | PresetCount>("normal");
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const panDrag = useRef<{ id: number; x: number; y: number; panX: number; panY: number } | null>(null);
  const panWatch = useRef<(() => void) | null>(null);
  const [size, setSize] = useState(64);
  const [height, setHeight] = useState(64);
  const [canvasSize, setCanvasSize] = useState<CanvasLive | null>(null);
  const [pickMode, setPickMode] = useState(false);
  const [markerZoom, setMarkerZoom] = useState<number | null>(null);
  const markerZoomRef = useRef<number | null>(null);
  const markerFitRef = useRef(0);
  markerZoomRef.current = markerZoom;
  const pickModeRef = useRef(false);
  pickModeRef.current = pickMode;
  const onMarkerStudioRef = useRef(onMarkerStudio);
  onMarkerStudioRef.current = onMarkerStudio;
  const markerPlayRef = useRef(false);
  const playRafRef = useRef(0);
  const playOriginRef = useRef(0);
  const [markerPlay, setMarkerPlay] = useState(false);
  const [pickTool, setPickTool] = useState<DotPickTool | null>(null);
  const [pickBrush, setPickBrush] = useState(PICK_BRUSH_MIN);
  const [pickSelected, setPickSelected] = useState<number | null>(null);
  const [pickDraft, setPickDraft] = useState<DotPickCell[] | null>(null);
  const [pickTick, setPickTick] = useState(0);
  const pickSelectedRef = useRef<number | null>(null);
  const pickDraftRef = useRef<DotPickCell[] | null>(null);
  pickSelectedRef.current = pickSelected;
  pickDraftRef.current = pickDraft;
  const motionDragRef = useRef<{ pointerId: number; motion: PickMotion; originX: number; originY: number; moved: boolean } | null>(null);
  const [motionGhost, setMotionGhost] = useState<{ motion: PickMotion; x: number; y: number; over: boolean } | null>(null);
  const markerEntered = useRef(false);
  const markerPlaneRef = useRef<HTMLImageElement>(null);
  const pickSyncLock = useRef(false);
  const pickSyncGen = useRef(0);
  const pickWanted = useRef(false);
  const [tabsFolded, setTabsFolded] = useState(false);
  const [sampleFolded, setSampleFolded] = useState(false);
  const tabsFoldedRef = useRef(false);
  tabsFoldedRef.current = tabsFolded;
  const tabsHold = useRef<{ folded: boolean; touched: boolean } | null>(null);
  const [canvasDraft, setCanvasDraft] = useState<CanvasDraft | null>(null);
  const [trim, setTrim] = useState<TrimLive | null>(null);
  const [ready, setReady] = useState(false);
  const [tool, setTool] = useState<PixelTool>("pen");
  const [handHold, setHandHold] = useState(false);
  const [stamps, setStamps] = useState<PixelStamp[]>([]);
  const [stampId, setStampId] = useState<string | null>(null);
  const [stampEdit, setStampEdit] = useState<{ id: string; text: string } | null>(null);
  const [stampDelete, setStampDelete] = useState<{ id: string; name: string } | null>(null);
  const [stampsLoaded, setStampsLoaded] = useState(false);
  const [stampOpen, setStampOpen] = useState(false);
  const stampsRef = useRef<PixelStamp[]>([]);
  const stampIdRef = useRef<string | null>(null);
  const stampEditRef = useRef<{ id: string; text: string } | null>(null);
  const stampPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const stampGhostRef = useRef<HTMLCanvasElement | null>(null);
  const stampHoverRef = useRef<{ x: number; y: number } | null>(null);
  const stampsReady = useRef(false);
  const stampTail = useRef(Promise.resolve());
  stampIdRef.current = stampId;
  const [colorId, setColorId] = useState<ColorPick>(pixelInk.color);
  const [outlineColor, setOutlineColor] = useState<PixelColor>({ r: 0, g: 0, b: 0, a: 255 });
  const outlineColorRef = useRef(outlineColor);
  outlineColorRef.current = outlineColor;
  const [outlineNeighbors, setOutlineNeighbors] = useState<4 | 8>(4);
  const outlineNeighborsRef = useRef<4 | 8>(4);
  outlineNeighborsRef.current = outlineNeighbors;
  const [outlineNewLayer, setOutlineNewLayer] = useState(false);
  const outlineNewLayerRef = useRef(false);
  outlineNewLayerRef.current = outlineNewLayer;
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [drops, setDrops] = useState<ColorPick[]>(pixelInk.drops);
  const [grid, setGrid] = useState(true);
  const [mirrorView, setMirrorView] = useState(false);
  viewMirror.x = mirrorView;
  const [perfect, setPerfect] = useState(false);
  const perfectRef = useRef(false);
  const [backdrop, setBackdrop] = useState<PixelBackdrop>("checker");
  const [zoomPick, setZoomPick] = useState<number | null>(pixelView.zoom);
  const [zoomFlash, setZoomFlash] = useState<"out" | "in" | null>(null);
  const zoomFlashTimer = useRef<number | null>(null);
  const flashZoomSide = (side: "out" | "in") => {
    if (zoomFlashTimer.current != null) window.clearTimeout(zoomFlashTimer.current);
    setZoomFlash(side);
    zoomFlashTimer.current = window.setTimeout(() => {
      zoomFlashTimer.current = null;
      setZoomFlash(null);
    }, 220);
  };
  useEffect(() => () => {
    if (zoomFlashTimer.current != null) window.clearTimeout(zoomFlashTimer.current);
  }, []);
  const [pan, setPan] = useState({ x: pixelView.panX, y: pixelView.panY });
  const [dockPx, setDockPx] = useState<number | null>(pixelView.dock);
  const [dockMin, setDockMin] = useState(160);
  const [panning, setPanning] = useState(false);
  const [gifOver, setGifOver] = useState(false);
  const gifTake = useRef(Promise.resolve());
  const [space, setSpace] = useState(0);
  const [followBox, setFollowBox] = useState({ stageW: 0, stageH: 0, selectW: 0, selectH: 0, floatW: 0, floatH: 0 });
  const spaceRef = useRef(0);
  spaceRef.current = space;
  const [rev, setRev] = useState(0);
  const [ask, setAsk] = useState<PixelAsk | null>(null);
  const [importEdge, setImportEdge] = useState(64);
  const [importDetail, setImportDetail] = useState<ImportDetail | null>(null);
  const importPreviewCanvas = useRef<HTMLCanvasElement | null>(null);
  const [sheet, setSheet] = useState<PixelSheetRow[]>([{ kind: "tab", id: seed.current.id, name: seed.current.name, nested: false }]);
  const [activeId, setActiveId] = useState(seed.current.id);
  const [alphaEdit, setAlphaEdit] = useState(false);
  const [alphaStep, setAlphaStep] = useState(50);
  const [alphaOn, setAlphaOn] = useState(true);
  const [alphaUsed, setAlphaUsed] = useState(false);
  const [extracted, setExtracted] = useState(false);
  const [used, setUsed] = useState<PixelColor[]>([]);
  const [reduced, setReduced] = useState<ReducedPalette | null>(null);
  const [reducedOn, setReducedOn] = useState(false);
  const [reducedInitial, setReducedInitial] = useState<ReducedPalette | null>(null);
  const [palettePick, setPalettePick] = useState<"normal" | PresetCount>("normal");
  palettePickRef.current = palettePick;
  const [wheelLight, setWheelLight] = useState(0);
  const [reduceCount, setReduceCount] = useState<ReducedCount>(16);
  const [reduceMenu, setReduceMenu] = useState<{ index: number; x: number; y: number } | null>(null);
  const [recolorIndex, setRecolorIndex] = useState<number | null>(null);
  const [recolorDraft, setRecolorDraft] = useState<{ index: number; pick: "normal" | PresetCount; light: number; slots: ReducedSlot[] } | null>(null);
  const recolorSnapRef = useRef<{ id: string; pixels: Uint8ClampedArray; rest: Uint8ClampedArray | null }[] | null>(null);
  const recolorDraftRef = useRef<{ index: number; pick: "normal" | PresetCount; light: number; slots: ReducedSlot[] } | null>(null);
  const recolorPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const cancelRecolorRef = useRef(() => {});
  const recolorOriginRef = useRef<ReducedSlot[]>([]);
  const [recolorTrail, setRecolorTrail] = useState<RecolorTrail>({ past: [], future: [], slots: [] });
  const recolorTrailRef = useRef(recolorTrail);
  const [reduceConfirm, setReduceConfirm] = useState<ReducedCount | null>(null);
  const [reduceMode, setReduceMode] = useState(false);
  const [reduceModeAsk, setReduceModeAsk] = useState(false);
  const [paletteBank, setPaletteBank] = useState<PaletteBank>(() => emptyPaletteBank());
  const paletteBankRef = useRef(paletteBank);
  paletteBankRef.current = paletteBank;
  const [bankOpen, setBankOpen] = useState(false);
  const [bankOverwrite, setBankOverwrite] = useState<number | null>(null);
  const [reduceDialog, setReduceDialog] = useState<{ count: ReducedCount; nonce: number; palette: ReducedPalette } | null>(null);
  const [reduceHueOn, setReduceHueOn] = useState(false);
  const [reduceHuePick, setReduceHuePick] = useState(REDUCE_HUE_DEFAULT ? reduceHueKey(REDUCE_HUE_DEFAULT) : "");
  const [reduceHueLive, setReduceHueLive] = useState<string | null>(null);
  const [reduceHueOpen, setReduceHueOpen] = useState(false);
  const [reduceValueOn, setReduceValueOn] = useState(false);
  const [reduceDitherOn, setReduceDitherOn] = useState(false);
  const [reduceDitherStrength, setReduceDitherStrength] = useState(100);
  const [reduceBrightness, setReduceBrightness] = useState(0);
  const [reduceContrast, setReduceContrast] = useState(0);
  const [reduceEdgeOn, setReduceEdgeOn] = useState(false);
  const [reduceEdgeStrength, setReduceEdgeStrength] = useState(100);
  const [reducePreview, setReducePreview] = useState<{ count: ReducedCount; palette: ReducedPalette } | null>(null);
  const [selection, setSelection] = useState<PixelSelection | null>(null);
  const [selectKind, setSelectKind] = useState<"rect" | "lasso" | "wand" | "color">("rect");
  const [shapeOpen, setShapeOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [lassoDraft, setLassoDraft] = useState<{ x: number; y: number }[] | null>(null);
  const [gradLine, setGradLine] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [symmetry, setSymmetry] = useState<SymmetryAxis | null>(null);
  const [symmetryDraft, setSymmetryDraft] = useState<SymmetryAxis | null>(null);
  const [moveArmed, setMoveArmed] = useState(false);
  const [clip, setClip] = useState<PixelClip | null>(pixelClipboard.clip);
  const [paste, setPaste] = useState<{ x: number; y: number } | null>(null);
  const [floatMove, setFloatMove] = useState<FloatLive | null>(null);
  const [warp, setWarp] = useState<WarpLive | null>(null);
  const [warpText, setWarpText] = useState<{ field: string; text: string } | null>(null);
  const [tabOver, setTabOver] = useState<PixelTabDrop | null>(null);
  const [tabMenu, setTabMenu] = useState<{ id: string; x: number; y: number; kind: "tab" | "folder" } | null>(null);
  const [layerRows, setLayerRows] = useState<LayerRow[]>(() => (seed.current?.layers ?? []).map((layer) => ({ id: layer.id, name: layer.name, visible: layer.visible, opacity: layer.opacity, kind: layer.kind })));
  const [activeLayerId, setActiveLayerId] = useState(seed.current.activeLayerId);
  const [layerWidth, setLayerWidth] = useState(pixelLayerWidth);
  const [guideSize, setGuideSize] = useState(1);
  const guideSizeRef = useRef(1);
  guideSizeRef.current = guideSize;
  const opacityDrag = useRef<{ id: string; armed: boolean } | null>(null);
  const [layerGap, setLayerGap] = useState<number | null>(null);
  const [layerDragId, setLayerDragId] = useState<string | null>(null);
  const [layerMenu, setLayerMenu] = useState<{ id: string; x: number; y: number; mode?: "edit" | "gif" } | null>(null);
  const [markerMenu, setMarkerMenu] = useState<{ id: number; x: number; y: number } | null>(null);
  const [gifAsk, setGifAsk] = useState<{ scope: "all" | "layer"; layerId: string | null; scale: number; dest: "library" | "pick"; busy: boolean; step: number } | null>(null);
  const gifLock = useRef(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [tabRenameId, setTabRenameId] = useState<string | null>(null);
  const [folderRenameId, setFolderRenameId] = useState<string | null>(null);
  const [opacityOpenId, setOpacityOpenId] = useState<string | null>(null);
  const [opacityPos, setOpacityPos] = useState<{ x: number; y: number } | null>(null);
  const renameIdRef = useRef<string | null>(null);
  renameIdRef.current = renameId;
  const layerWidthRef = useRef(pixelLayerWidth);
  layerWidthRef.current = layerWidth;
  const renameCancel = useRef(false);
  const swallowClickRef = useRef(false);
  const commitNameRef = useRef<(id: string, value: string) => void>(() => undefined);
  const layerDrag = useRef<{ id: string; y: number; moved: boolean; pointer: number } | null>(null);
  const layerEdge = useRef(createEdgeScroller());
  const moveRef = useRef<{ pointer: number; layerId: string; kind: "pixel" | "image"; x: number; y: number; dx: number; dy: number; plane: ImagePlane | null; peers: MovePeer[] } | null>(null);
  const multiRefRef = useRef<Set<string>>(new Set());
  const [multiRef, setMultiRef] = useState<string[]>([]);
  const multiDrag = useRef<MultiDrag | null>(null);
  const multiPointer = useRef(false);
  const [layerMoving, setLayerMoving] = useState(false);
  const suppressLayerClick = useRef(false);
  const layerListRef = useRef<HTMLDivElement>(null);
  const [histRev, setHistRev] = useState(0);
  const tabDrag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const tabEdge = useRef(createEdgeScroller());
  const tabOverRef = useRef<PixelTabDrop | null>(null);
  const suppressTabClick = useRef(false);
  const tabRenameIdRef = useRef<string | null>(null);
  tabRenameIdRef.current = tabRenameId;
  const folderRenameIdRef = useRef<string | null>(null);
  folderRenameIdRef.current = folderRenameId;
  const tabRenameCancel = useRef(false);
  const swallowTabClickRef = useRef(false);
  const commitTabNameRef = useRef<(id: string, value: string) => void>(() => undefined);
  const openTabRef = useRef<(id: string) => void>(() => undefined);
  const [sheetDraft, setSheetDraft] = useState<SheetDraft | null>(null);
  const [pack, setPack] = useState<{ cols: number; frames: { id: string; width: number; height: number; rgba: Uint8ClampedArray; durationMs: null; flipX: false; flipY: false }[] } | null>(null);
  const packHint = useRef(4);
  const sheetInput = useRef<HTMLInputElement>(null);
  const saveLock = useRef(false);
  const folderLock = useRef(false);
  const projectLock = useRef(false);
  const projectLinks = useRef(new Map<string, { name: string; handle: SaveHandle }>());
  const projectSaveRef = useRef<{ tabId: string; bytes: Uint8Array; name: string } | null>(null);
  const projectFileRef = useRef<HTMLInputElement>(null);
  askRef.current = ask;
  toolRef.current = tool;
  handHoldRef.current = handHold;
  useEffect(() => {
    const typing = (event: KeyboardEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return false;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
      if (target instanceof HTMLElement && target.isContentEditable) return true;
      return Boolean(target.closest("[aria-modal='true'], [role='dialog'], [role='textbox']"));
    };
    const modeButton = (event: KeyboardEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || typing(event)) return false;
      const label = (target.textContent || "").replace(/\s+/g, "");
      return label === "キャンバス" || label === "ピクセル" || label === "スプライト";
    };
    const release = () => {
      if (!handHoldRef.current) return;
      handHoldRef.current = false;
      setHandHold(false);
    };
    const onDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" && event.key !== " ") return;
      if (modeButton(event)) event.preventDefault();
      if (event.repeat) {
        if (handHoldRef.current || modeButton(event)) event.preventDefault();
        return;
      }
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (typing(event)) return;
      if (document.querySelector("[aria-modal='true']")) return;
      event.preventDefault();
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.closest(".pixel-toolrail")) active.blur();
      if (handHoldRef.current) return;
      handHoldRef.current = true;
      setHandHold(true);
    };
    const onUp = (event: KeyboardEvent) => {
      if (event.code !== "Space" && event.key !== " ") return;
      if (modeButton(event)) event.preventDefault();
      if (!handHoldRef.current) return;
      event.preventDefault();
      release();
    };
    const onHide = () => {
      if (document.hidden) release();
    };
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onDown, true);
      window.removeEventListener("keyup", onUp, true);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", onHide);
      handHoldRef.current = false;
    };
  }, []);
  colorRef.current = colorId;
  pixelInk.color = colorId;
  pixelInk.drops = drops;
  const dropsRef = useRef(drops);
  dropsRef.current = drops;
  const inkTouched = useRef(false);
  alphaEditRef.current = alphaEdit;
  perfectRef.current = perfect;
  alphaStepRef.current = alphaStep;
  alphaOnRef.current = alphaOn;
  alphaUsedRef.current = alphaUsed;
  extractedRef.current = extracted;
  usedRef.current = used;
  const zoomPickRef = useRef<number | null>(null);
  zoomPickRef.current = zoomPick;
  const zoom = zoomPick ?? fitPixelZoom(space, Math.max(size, height));
  zoomRef.current = zoom;
  panRef.current = pan;
  const selectionRef = useRef<PixelSelection | null>(null);
  selectionRef.current = selection;
  const selectKindRef = useRef<"rect" | "lasso" | "wand" | "color">("rect");
  selectKindRef.current = selectKind;
  const selectToolRef = useRef<HTMLButtonElement | null>(null);
  const selectKindMenuRef = useRef<HTMLDivElement | null>(null);
  const [selectKindPos, setSelectKindPos] = useState<{ x: number; y: number } | null>(null);
  const selectMaskRef = useRef<HTMLCanvasElement>(null);
  const warpGuideRef = useRef<HTMLCanvasElement>(null);
  const warpOutsideDownRef = useRef<(event: PointerEvent) => void>(() => undefined);
  const selectHistories = useRef(new Map<string, { undo: (PixelSelection | null)[]; redo: (PixelSelection | null)[] }>());
  const moveArmedRef = useRef(false);
  moveArmedRef.current = moveArmed;
  const pasteRef = useRef<{ x: number; y: number } | null>(null);
  pasteRef.current = paste;
  const floatMoveRef = useRef<FloatLive | null>(null);
  floatMoveRef.current = floatMove;
  const floatDrag = useRef<{ pointer: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const pasteDrag = useRef<{ pointer: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const warpRef = useRef<WarpLive | null>(null);
  warpRef.current = warp;
  const canvasRef = useRef<CanvasLive | null>(null);
  canvasRef.current = canvasSize;
  const canvasPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const trimRef = useRef<TrimLive | null>(null);
  trimRef.current = trim;
  const dimHistories = useRef(new Map<string, { undo: CanvasDim[]; redo: CanvasDim[] }>());
  const warpDrag = useRef<{ pointer: number; kind: WarpHandle; cx: number; cy: number; scaleX: number; scaleY: number; degrees: number; startX: number; startY: number; lock: boolean } | null>(null);
  const beginWarpPointerRef = useRef<(clientX: number, clientY: number, pointerId: number) => boolean>(() => false);
  const moveWarpRef = useRef<(event: { clientX: number; clientY: number; pointerId: number }) => void>(() => undefined);
  const selectDrag = useRef<
    | { kind: "new"; x: number; y: number; moved: boolean; pointer: number }
    | { kind: "lasso"; points: { x: number; y: number }[]; before: PixelSelection | null; moved: boolean; pointer: number }
    | { kind: "box"; x: number; y: number; origin: PixelSelection; pointer: number }
    | { kind: "pixels"; x: number; y: number; origin: PixelSelection; base: Uint8ClampedArray; pointer: number; plane?: ImagePlane }
    | null
  >(null);
  const gradDrag = useRef<{ x: number; y: number; x1: number; y1: number; pointer: number } | null>(null);
  const ellipseDrag = useRef<{ x: number; y: number; pointer: number; before: Uint8ClampedArray; kind: ShapeStamp } | null>(null);
  const symmetryRef = useRef<SymmetryAxis | null>(null);
  const symmetryDrag = useRef<{ x: number; y: number; pointer: number; moved: boolean } | null>(null);
  const abandonEllipseRef = useRef<(repaint: boolean) => void>(() => undefined);

  const currentTab = () => tabsRef.current.find((tab) => tab.id === activeIdRef.current) ?? null;

  const activeImage = () => {
    const tab = currentTab();
    if (!tab) return null;
    const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    return layer && layer.kind === "image" ? layer : null;
  };

  const replaceMultiRef = (ids: string[]) => {
    multiRefRef.current = new Set(ids);
    setMultiRef(ids);
  };

  const clearMultiRef = () => {
    if (multiRefRef.current.size === 0) return;
    replaceMultiRef([]);
  };

  const toggleMultiRef = (id: string) => {
    const tab = currentTab();
    if (!tab || id === tab.activeLayerId) return;
    if (!tab.layers.some((layer) => layer.id === id)) return;
    const next = new Set(multiRefRef.current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    replaceMultiRef([...next]);
  };

  const paintMultiRef = (updates: { id: string; on: boolean }[]) => {
    const tab = currentTab();
    if (!tab || updates.length === 0) return;
    const next = new Set(multiRefRef.current);
    let changed = false;
    for (const update of updates) {
      if (update.id === tab.activeLayerId) continue;
      if (!tab.layers.some((layer) => layer.id === update.id)) continue;
      if (update.on === next.has(update.id)) continue;
      if (update.on) next.add(update.id);
      else next.delete(update.id);
      changed = true;
    }
    if (changed) replaceMultiRef([...next]);
  };

  const sweepMultiDrag = (drag: MultiDrag, clientX: number, clientY: number) => {
    const list = layerListRef.current;
    if (!list) {
      drag.x = clientX;
      drag.y = clientY;
      return;
    }
    const updates: { id: string; on: boolean }[] = [];
    list.querySelectorAll<HTMLLabelElement>(".pixel-layer-ref").forEach((label) => {
      const row = label.closest<HTMLElement>("[data-layer-id]");
      const id = row?.dataset.layerId;
      if (!id || drag.seen.has(id)) return;
      const input = label.querySelector("input");
      if (!input || input.disabled) return;
      const rect = label.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (!dragCrossesBox(drag.x, drag.y, clientX, clientY, rect)) return;
      drag.seen.add(id);
      updates.push({ id, on: drag.on });
    });
    paintMultiRef(updates);
    drag.x = clientX;
    drag.y = clientY;
  };

  const beginMultiDrag = (event: ReactPointerEvent<HTMLLabelElement>, id: string) => {
    event.stopPropagation();
    if (event.button !== 0) return;
    const tab = currentTab();
    if (!tab || id === tab.activeLayerId || !tab.layers.some((layer) => layer.id === id)) return;
    event.preventDefault();
    const on = !multiRefRef.current.has(id);
    multiPointer.current = true;
    paintMultiRef([{ id, on }]);
    const drag: MultiDrag = { pointer: event.pointerId, on, seen: new Set([id]), x: event.clientX, y: event.clientY };
    multiDrag.current = drag;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* the label still receives the gesture while the pointer stays over it */
    }
  };

  const moveMultiDrag = (event: ReactPointerEvent<HTMLLabelElement>) => {
    const drag = multiDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    sweepMultiDrag(drag, event.clientX, event.clientY);
  };

  const endMultiDrag = (event: ReactPointerEvent<HTMLLabelElement>) => {
    const drag = multiDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    sweepMultiDrag(drag, event.clientX, event.clientY);
    multiDrag.current = null;
    window.setTimeout(() => {
      multiPointer.current = false;
    }, 0);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* already released */
      }
    }
  };

  const editTargets = (): PixelLayer[] => {
    const tab = currentTab();
    if (!tab) return [];
    const active = tab.layers.find((layer) => layer.id === tab.activeLayerId);
    const extra = tab.layers.filter((layer) => layer.id !== tab.activeLayerId && multiRefRef.current.has(layer.id));
    return active ? [active, ...extra] : extra;
  };

  const buffersDiffer = (left: Uint8ClampedArray, right: Uint8ClampedArray) => {
    if (left.length !== right.length) return true;
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) return true;
    }
    return false;
  };

  const selectionSource = () => {
    const tab = currentTab();
    const image = activeImage();
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const alone = image ? projectImagePlane(toPlane(image), widthNow, heightNow) : pixelsRef.current;
    if (!tab) return alone;
    const ids = new Set<string>([tab.activeLayerId]);
    for (const id of multiRefRef.current) ids.add(id);
    if (ids.size <= 1) return alone;
    const chosen = tab.layers.filter((layer) => ids.has(layer.id) && layer.visible);
    if (chosen.length <= 1) return alone;
    return compositePixelLayers(chosen, widthNow, heightNow, image ? null : { id: tab.activeLayerId, pixels: pixelsRef.current }, { guides: true });
  };

  const applyPlane = (layer: PixelLayer, plane: ImagePlane) => {
    layer.pixels = plane.pixels;
    layer.x = plane.x;
    layer.y = plane.y;
    layer.imgW = plane.width;
    layer.imgH = plane.height;
    layer.png = "";
    const tab = currentTab();
    if (tab) tab.pngDirty = true;
  };

  type PixelSave =
    | { mode: "all"; beforeActive?: Uint8ClampedArray }
    | { mode: "none" }
    | { mode: "layers"; ids: readonly string[]; before?: ReadonlyMap<string, { pixels: Uint8ClampedArray; rest?: ImagePlane | null }> };

  const layerMeta = (layer: PixelLayer): LayerSnapMeta => ({
    id: layer.id,
    name: layer.name,
    visible: layer.visible,
    opacity: layer.opacity,
    kind: layer.kind,
    x: layer.x,
    y: layer.y,
    imgW: layer.imgW,
    imgH: layer.imgH,
    picks: layer.picks?.map(clonePickMarker),
  });

  const snapshotChanged = (tab: TabLive, save: PixelSave): HistoryLayerPixels[] => {
    if (save.mode === "none") return [];
    const ids = save.mode === "all" ? tab.layers.map((layer) => layer.id) : save.ids;
    const seen = new Set<string>();
    const out: HistoryLayerPixels[] = [];
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const layer = tab.layers.find((entry) => entry.id === id);
      if (!layer) continue;
      const prior = save.mode === "layers" ? save.before?.get(id) : undefined;
      const pixels = prior
        ? prior.pixels
        : save.mode === "all" && save.beforeActive && layer.id === tab.activeLayerId && layer.kind !== "image"
          ? save.beforeActive
          : layer.kind !== "image" && layer.id === tab.activeLayerId
            ? pixelsRef.current
            : layer.pixels;
      const rest = layer.kind === "image" ? null : cloneRest(prior && prior.rest !== undefined ? prior.rest : layer.rest);
      out.push({ id, pixels: new Uint8ClampedArray(pixels), rest });
    }
    return out;
  };

  const saveIds = (ids: readonly string[]): PixelSave => (ids.length > 0 ? { mode: "layers", ids } : { mode: "none" });

  const saveActiveBefore = (pixels: Uint8ClampedArray): PixelSave => {
    const id = currentTab()?.activeLayerId;
    if (!id) return { mode: "all" };
    return { mode: "layers", ids: [id], before: new Map([[id, { pixels }]]) };
  };

  const bufferHasExactRgb = (data: Uint8ClampedArray, rgb: { r: number; g: number; b: number }) => {
    for (let index = 0; index + 3 < data.length; index += 4) {
      if ((data[index + 3] ?? 0) <= 0) continue;
      if ((data[index] ?? 0) === rgb.r && (data[index + 1] ?? 0) === rgb.g && (data[index + 2] ?? 0) === rgb.b) return true;
    }
    return false;
  };

  const bufferHasSwap = (data: Uint8ClampedArray, swaps: ReadonlyMap<number, { r: number; g: number; b: number }>) => {
    if (swaps.size === 0) return false;
    for (let index = 0; index + 3 < data.length; index += 4) {
      if ((data[index + 3] ?? 0) <= 0) continue;
      if (swaps.has(rgbKey(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0))) return true;
    }
    return false;
  };

  const pixelLayerIdsTouching = (hit: (pixels: Uint8ClampedArray) => boolean): string[] => {
    const tab = currentTab();
    if (!tab) return [];
    const ids: string[] = [];
    for (const layer of tab.layers) {
      if (layer.kind === "image") continue;
      const pixels = layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
      if (hit(pixels) || (layer.rest ? hit(layer.rest.pixels) : false)) ids.push(layer.id);
    }
    return ids;
  };

  const pixelPartial = (tab: TabLive | null) => {
    if (!tab) return hasPartialAlpha(pixelsRef.current);
    return tab.layers.some((layer) => layer.kind !== "image" && hasPartialAlpha(layer.id === tab.activeLayerId && layer.kind === "pixel" ? pixelsRef.current : layer.pixels));
  };

  const historyOf = (id: string) => {
    const found = histories.current.get(id);
    if (found) return found;
    const next: DocHistory = { undo: [], redo: [] };
    histories.current.set(id, next);
    return next;
  };

  const selectHistoryOf = (id: string) => {
    const found = selectHistories.current.get(id);
    if (found) return found;
    const next = { undo: [] as (PixelSelection | null)[], redo: [] as (PixelSelection | null)[] };
    selectHistories.current.set(id, next);
    return next;
  };

  const dimHistoryOf = (id: string) => {
    const found = dimHistories.current.get(id);
    if (found) return found;
    const next = { undo: [] as CanvasDim[], redo: [] as CanvasDim[] };
    dimHistories.current.set(id, next);
    return next;
  };

  const assignGrid = (width: number, height: number) => {
    sizeRef.current = width;
    heightRef.current = height;
    spanRef.current = { width, height };
    setSize(width);
    setHeight(height);
    const tab = currentTab();
    if (!tab) return;
    tab.width = width;
    tab.height = height;
    if (width === height && isPixelSize(width)) tab.size = width;
  };

  const syncLayers = () => {
    const tab = currentTab();
    if (!tab) {
      setLayerRows([]);
      setActiveLayerId("");
      return;
    }
    setActiveLayerId(tab.activeLayerId);
    setLayerRows(tab.layers.map((layer) => ({ id: layer.id, name: layer.name, visible: layer.visible, opacity: layer.opacity, kind: layer.kind })));
  };

  const bindActive = (next: Uint8ClampedArray) => {
    pixelsRef.current = next;
    const tab = currentTab();
    if (!tab) return;
    tab.pixels = next;
    const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    if (layer && layer.kind !== "image") layer.pixels = next;
  };

  const layerVisible = () => {
    const tab = currentTab();
    if (!tab) return true;
    const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    return !layer || layer.visible;
  };

  const denyHidden = () => {
    if (layerVisible()) return false;
    notify("このレイヤーは非表示です。目のアイコンで表示してから編集してください。");
    return true;
  };

  const warpSample = (quality: "preview" | "final") => ({
    quality,
    palette: reducedOnRef.current && reducedRef.current ? reducedRef.current.slots : null,
  });

  const stackView = () => {
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const tab = currentTab();
    let override = pixelsRef.current;
    const warpNow = warpRef.current;
    if (warpNow && warpNow.tabId === activeIdRef.current && warpNow.base.length === widthNow * heightNow * 4) {
      override = warpPixels(warpNow.base, spanRef.current, warpNow.clip, warpNow.ox, warpNow.oy, warpNow, null, warpSample("preview")).data;
    }
    const moving = moveRef.current;
    if (!tab || tab.layers.length === 0) return override;
    const activeLayer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    const floatNow = floatMoveRef.current;
    let layers = tab.layers;
    if (floatNow && floatNow.base.length === widthNow * heightNow * 4) {
      const preview = new Uint8ClampedArray(floatNow.base);
      clearSelection(preview, spanRef.current, floatNow.beforeSelect, "rgba");
      stampPixelClip(preview, spanRef.current, floatNow.clip, floatNow.x, floatNow.y);
      const floatLayer = tab.layers.find((layer) => layer.id === floatNow.layerId);
      if (floatNow.image && floatLayer && floatLayer.kind === "image") {
        const source = toPlane(floatLayer);
        const shown = commitCanvasDiff(
          { ...source, pixels: new Uint8ClampedArray(source.pixels) },
          projectImagePlane(source, widthNow, heightNow),
          preview,
          widthNow,
          heightNow,
        );
        layers = tab.layers.map((layer) =>
          layer.id === floatLayer.id ? { ...layer, pixels: shown.pixels, x: shown.x, y: shown.y, imgW: shown.width, imgH: shown.height } : layer,
        );
      } else if (floatLayer && floatLayer.kind !== "image" && floatLayer.id === tab.activeLayerId) override = preview;
      else if (floatLayer && floatLayer.kind !== "image") {
        layers = tab.layers.map((layer) => (layer.id === floatLayer.id ? { ...layer, pixels: preview } : layer));
      }
    }
    if (moving && moving.layerId === tab.activeLayerId && moving.kind === "pixel" && moving.plane && activeLayer && activeLayer.kind !== "image" && !floatNow) {
      override = projectImagePlane({ ...moving.plane, x: moving.plane.x + moving.dx, y: moving.plane.y + moving.dy }, widthNow, heightNow);
    }
    if (floatNow?.peers.length) {
      const peerPreview = new Map<string, Uint8ClampedArray>();
      for (const peer of floatNow.peers) {
        const preview = new Uint8ClampedArray(peer.base);
        clearSelection(preview, spanRef.current, floatNow.beforeSelect, "rgba");
        stampPixelClip(preview, spanRef.current, peer.clip, floatNow.x, floatNow.y);
        peerPreview.set(peer.id, preview);
      }
      layers = layers.map((layer) => {
        const preview = peerPreview.get(layer.id);
        if (!preview) return layer;
        if (layer.kind === "image") return { ...layer, kind: "pixel" as const, pixels: preview };
        return { ...layer, pixels: preview };
      });
    }
    if (warpNow && warpNow.tabId === activeIdRef.current && warpNow.peers.length > 0) {
      const peerPreview = new Map<string, Uint8ClampedArray>();
      for (const peer of warpNow.peers) {
        peerPreview.set(
          peer.id,
          warpPixels(peer.base, spanRef.current, peer.clip, peer.ox, peer.oy, warpNow, null, warpSample("preview")).data,
        );
      }
      layers = layers.map((layer) => {
        const preview = peerPreview.get(layer.id);
        if (!preview) return layer;
        if (layer.kind === "image") return { ...layer, kind: "pixel" as const, pixels: preview };
        return { ...layer, pixels: preview };
      });
    }
    if (moving?.peers.length) {
      layers = layers.map((layer) => {
        const peer = moving.peers.find((entry) => entry.id === layer.id);
        if (!peer) return layer;
        if (peer.kind === "image") return { ...layer, x: layer.x + moving.dx, y: layer.y + moving.dy };
        if (!peer.plane) return layer;
        return { ...layer, pixels: projectImagePlane({ ...peer.plane, x: peer.plane.x + moving.dx, y: peer.plane.y + moving.dy }, widthNow, heightNow) };
      });
    }
    const pixelEdit = (!activeLayer || activeLayer.kind !== "image") && !(floatNow && floatNow.image);
    let shownLayers = moving && moving.kind === "image"
      ? layers.map((layer) => (layer.id === moving.layerId ? { ...layer, x: layer.x + moving.dx, y: layer.y + moving.dy } : layer))
      : layers;
    const reduceNow = reducePreviewRef.current;
    if (reduceNow && tab && reduceNow.tabId === tab.id) {
      const expected = widthNow * heightNow * 4;
      const byId = new Map(reduceNow.view.map((layer) => [layer.id, layer.pixels]));
      if ([...byId.values()].every((pixels) => pixels.length === expected)) {
        shownLayers = shownLayers.map((layer) => {
          const pixels = byId.get(layer.id);
          if (!pixels || layer.kind === "image") return layer;
          return { ...layer, pixels };
        });
        const activePixels = byId.get(tab.activeLayerId);
        if (activePixels && pixelEdit) override = activePixels;
      }
    }
    const activeView = pixelEdit ? { id: tab.activeLayerId, pixels: override } : null;
    const direct = singleOpaquePixelBuffer(shownLayers, widthNow, heightNow, activeView);
    if (direct) return direct;
    return compositePixelLayers(shownLayers, widthNow, heightNow, activeView);
  };

  const pushHistory = (
    beforeSelect: PixelSelection | null,
    save: PixelSave,
    alphaUi?: AlphaUiSnap,
    paletteUi?: PaletteUiSnap,
    pixelDiffs?: HistoryPixelDiff[],
  ) => {
    const id = activeIdRef.current;
    const tab = currentTab();
    if (!id || !tab) return;
    const diffs = pixelDiffs?.filter((diff) => diff.cells.length > 0) ?? [];
    const hist = historyOf(id);
    hist.undo.push({
      activeLayerId: tab.activeLayerId,
      origin: cloneOrigin(tab.origin),
      layers: tab.layers.map(layerMeta),
      changed: diffs.length > 0 ? [] : snapshotChanged(tab, save),
      ...(diffs.length > 0 ? { diffs, diffSide: "before" as const } : {}),
      picksBasis: tab.picksBasis ? { width: tab.picksBasis.width, height: tab.picksBasis.height } : null,
      reduced: cloneReducedPalette(reducedRef.current),
      reducedOn: reducedOnRef.current,
      ...(alphaUi ? { alphaUi: { edit: alphaUi.edit, step: alphaUi.step, on: alphaUi.on } } : {}),
      ...(paletteUi ? { paletteUi: { reduceMode: paletteUi.reduceMode, palettePick: paletteUi.palettePick } } : {}),
    });
    if (hist.undo.length > PIXEL_HISTORY_LIMIT) hist.undo.shift();
    hist.redo = [];
    const dims = dimHistoryOf(id);
    dims.undo.push({ width: sizeRef.current, height: heightRef.current });
    if (dims.undo.length > PIXEL_HISTORY_LIMIT) dims.undo.shift();
    dims.redo = [];
    const bag = selectHistoryOf(id);
    bag.undo.push(clonePixelSelection(beforeSelect));
    if (bag.undo.length > PIXEL_HISTORY_LIMIT) bag.undo.shift();
    bag.redo = [];
    setHistRev((value) => value + 1);
  };

  const rememberEdit = (save: PixelSave = { mode: "all" }) => {
    pushHistory(selectionRef.current, save);
  };

  const dropRedo = () => {
    const id = activeIdRef.current;
    if (!id) return;
    const history = historyOf(id);
    const dims = dimHistoryOf(id);
    const bag = selectHistoryOf(id);
    if (history.redo.length === 0 && dims.redo.length === 0 && bag.redo.length === 0) return;
    history.redo = [];
    dims.redo = [];
    bag.redo = [];
    setHistRev((value) => value + 1);
  };

  const changedOf = (snap: DocSnap): HistoryLayerPixels[] => {
    if (Array.isArray(snap.changed)) return snap.changed;
    return snap.layers.flatMap((layer) => {
      const pixels = (layer as { pixels?: Uint8ClampedArray }).pixels;
      if (!pixels) return [];
      return [{ id: layer.id, pixels, rest: (layer as { rest?: ImagePlane | null }).rest ?? null }];
    });
  };

  const applyHistory = (snap: DocSnap, select: PixelSelection | null | undefined, dim: CanvasDim): boolean => {
    const tab = currentTab();
    if (!tab || snap.layers.length === 0) return false;
    const restored = restoreHistoryLayerPixels(
      snap.layers,
      changedOf(snap),
      tab.layers.map((layer) => ({
        id: layer.id,
        visible: layer.visible,
        pixels: layer.kind !== "image" && layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels,
        rest: layer.kind === "image" ? null : layer.rest,
      })),
    );
    if (!restored) return false;
    const pixelsOf = new Map(restored.map((layer) => [layer.id, layer]));
    const layers: PixelLayer[] = [];
    for (const layer of snap.layers) {
      const pixels = pixelsOf.get(layer.id);
      if (!pixels) return false;
      const kind = layer.kind === "image" ? "image" : "pixel";
      layers.push({
        id: layer.id,
        name: layer.name,
        visible: pixels.visible,
        opacity: clampLayerOpacity(layer.opacity ?? 100),
        kind,
        x: kind === "image" ? layer.x : 0,
        y: kind === "image" ? layer.y : 0,
        imgW: kind === "image" ? layer.imgW : dim.width,
        imgH: kind === "image" ? layer.imgH : dim.height,
        pixels: pixels.pixels,
        png: "",
        rest: kind === "image" ? null : pixels.rest,
        restPng: "",
        picks: layer.picks?.map(clonePickMarker),
      });
    }
    const active = layers.find((layer) => layer.id === snap.activeLayerId) ?? layers[0];
    const pixelTarget = active && active.kind !== "image" ? active : layers.find((layer) => layer.kind !== "image");
    if (!active || !pixelTarget || pixelTarget.pixels.length !== dim.width * dim.height * 4) return false;
    if (active.kind === "image" && active.pixels.length !== active.imgW * active.imgH * 4) return false;
    if (snap.diffs && snap.diffs.length > 0) {
      const side = snap.diffSide === "after" ? "after" : "before";
      for (const diff of snap.diffs) {
        const layer = layers.find((entry) => entry.id === diff.id);
        if (!layer || !historyPixelDiffFits(diff, layer.pixels.length)) return false;
      }
      for (const diff of snap.diffs) {
        const layer = layers.find((entry) => entry.id === diff.id);
        if (!layer || !applyHistoryPixelDiff(layer.pixels, diff, side)) return false;
      }
    }
    if (reducePreviewRef.current) {
      reducePreviewRef.current = null;
      reducePrepRef.current = null;
      reducePaletteRef.current = null;
      reduceDitherRef.current = null;
      reduceEdgeRef.current = null;
      setReducePreview(null);
      setReduceConfirm(null);
    }
    const previousActive = tab.activeLayerId;
    assignGrid(dim.width, dim.height);
    tab.layers = layers;
    tab.activeLayerId = active.id;
    tab.pixels = pixelTarget.pixels;
    pixelsRef.current = pixelTarget.pixels;
    tab.origin = cloneOrigin(snap.origin);
    if (snap.picksBasis !== undefined) {
      tab.picksBasis = snap.picksBasis ? { width: snap.picksBasis.width, height: snap.picksBasis.height } : null;
    }
    if ("reduced" in snap) {
      const nextReduced = cloneReducedPalette(snap.reduced);
      tab.reduced = nextReduced;
      tab.reducedOn = snap.reducedOn === true;
      reducedRef.current = nextReduced;
      reducedOnRef.current = tab.reducedOn;
      setReduced(nextReduced);
      setReducedOn(tab.reducedOn);
      setRecolorIndex(null);
      setReduceMenu(null);
    }
    if (tab.reducedOn) reduceModeIds.current.add(tab.id);
    else reduceModeIds.current.delete(tab.id);
    setReduceMode(tab.reducedOn);
    if (snap.paletteUi) {
      setPalettePick(snap.paletteUi.palettePick);
      palettePickRef.current = snap.paletteUi.palettePick;
      setReduceModeAsk(false);
    }
    tab.pngDirty = true;
    if (select !== undefined) rememberSelection(select);
    if (active.id !== previousActive) clearMultiRef();
    else {
      const live = new Set(layers.map((layer) => layer.id));
      const kept = [...multiRefRef.current].filter((entry) => live.has(entry) && entry !== active.id);
      if (kept.length !== multiRefRef.current.size) replaceMultiRef(kept);
    }
    if (snap.alphaUi) {
      alphaEditRef.current = snap.alphaUi.edit;
      alphaStepRef.current = snap.alphaUi.step;
      alphaOnRef.current = snap.alphaUi.on;
      tab.alphaOn = snap.alphaUi.on;
      setAlphaEdit(snap.alphaUi.edit);
      setAlphaStep(snap.alphaUi.step);
      setAlphaOn(snap.alphaUi.on);
    }
    const partial = pixelPartial(tab);
    alphaUsedRef.current = partial;
    tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (extractedRef.current) refreshUsed();
    syncLayers();
    paint();
    scheduleSave();
    setHistRev((value) => value + 1);
    return true;
  };

  const captureInverse = (against: DocSnap): DocSnap | null => {
    const tab = currentTab();
    if (!tab) return null;
    const diffIds = new Set((against.diffs ?? []).map((diff) => diff.id));
    const wanted = new Set(
      historyRedoChangedIds(
        against.layers.map((layer) => layer.id),
        [...changedOf(against).map((layer) => layer.id), ...diffIds],
        tab.layers.map((layer) => layer.id),
      ),
    );
    const changed: HistoryLayerPixels[] = [];
    for (const layer of tab.layers) {
      if (!wanted.has(layer.id) || diffIds.has(layer.id)) continue;
      const pixels = layer.kind !== "image" && layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
      changed.push({
        id: layer.id,
        pixels: new Uint8ClampedArray(pixels),
        rest: layer.kind === "image" ? null : cloneRest(layer.rest),
      });
    }
    let diffs: HistoryPixelDiff[] | undefined;
    if (against.diffs && against.diffs.length > 0) {
      const refresh = against.diffSide === "after" ? "before" : "after";
      const next: HistoryPixelDiff[] = [];
      for (const diff of against.diffs) {
        const layer = tab.layers.find((entry) => entry.id === diff.id);
        if (!layer) return null;
        const pixels = layer.kind !== "image" && layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
        const inverted = invertHistoryPixelDiff(diff, pixels, refresh);
        if (!inverted) return null;
        next.push(inverted);
      }
      diffs = next;
    }
    return {
      activeLayerId: tab.activeLayerId,
      origin: cloneOrigin(tab.origin),
      layers: tab.layers.map(layerMeta),
      changed,
      ...(diffs ? { diffs, diffSide: against.diffSide === "after" ? "before" as const : "after" as const } : {}),
      picksBasis: tab.picksBasis ? { width: tab.picksBasis.width, height: tab.picksBasis.height } : null,
      reduced: cloneReducedPalette(reducedRef.current),
      reducedOn: reducedOnRef.current,
    };
  };

  const undoPixels = () => {
    if (pickModeRef.current || reducePreviewRef.current || recolorDraftRef.current) return;
    if (warpRef.current || canvasRef.current || trimRef.current || floatMoveRef.current?.mode === "menu") return;
    abandonEllipseRef.current(true);
    symmetryDrag.current = null;
    setSymmetryDraft(null);
    if (pasteRef.current) cancelPaste();
    const id = activeIdRef.current;
    if (!id || !readyRef.current || askRef.current) return;
    if (drawingRef.current || penLiveRef.current) commitStrokeHistory();
    const history = historyOf(id);
    const prev = history.undo[history.undo.length - 1];
    if (!prev) return;
    const current = captureInverse(prev);
    if (!current) return;
    if (prev.alphaUi) current.alphaUi = { edit: alphaEditRef.current, step: alphaStepRef.current, on: alphaOnRef.current };
    if (prev.paletteUi) current.paletteUi = { reduceMode: reduceModeIds.current.has(id), palettePick: palettePickRef.current };
    const dims = dimHistoryOf(id);
    const bag = selectHistoryOf(id);
    const currentDim = { width: sizeRef.current, height: heightRef.current };
    const prevDim = dims.undo[dims.undo.length - 1] ?? currentDim;
    const prevSelect = bag.undo.length > 0 ? bag.undo[bag.undo.length - 1] : undefined;
    const currentSelect = clonePixelSelection(selectionRef.current);
    if (!applyHistory(prev, prevSelect === undefined ? undefined : prevSelect, prevDim)) return;
    history.undo.pop();
    history.redo.push(current);
    if (dims.undo.length > 0) dims.undo.pop();
    dims.redo.push(currentDim);
    if (prevSelect !== undefined) {
      bag.undo.pop();
      bag.redo.push(currentSelect);
    }
  };

  const redoPixels = () => {
    if (pickModeRef.current || reducePreviewRef.current || recolorDraftRef.current) return;
    if (warpRef.current || canvasRef.current || trimRef.current || floatMoveRef.current?.mode === "menu") return;
    abandonEllipseRef.current(true);
    symmetryDrag.current = null;
    setSymmetryDraft(null);
    if (pasteRef.current) cancelPaste();
    const id = activeIdRef.current;
    if (!id || !readyRef.current || askRef.current) return;
    const history = historyOf(id);
    const next = history.redo[history.redo.length - 1];
    if (!next) return;
    const current = captureInverse(next);
    if (!current) return;
    if (next.alphaUi) current.alphaUi = { edit: alphaEditRef.current, step: alphaStepRef.current, on: alphaOnRef.current };
    if (next.paletteUi) current.paletteUi = { reduceMode: reduceModeIds.current.has(id), palettePick: palettePickRef.current };
    const dims = dimHistoryOf(id);
    const bag = selectHistoryOf(id);
    const currentDim = { width: sizeRef.current, height: heightRef.current };
    const nextDim = dims.redo[dims.redo.length - 1] ?? currentDim;
    const nextSelect = bag.redo.length > 0 ? bag.redo[bag.redo.length - 1] : undefined;
    const currentSelect = clonePixelSelection(selectionRef.current);
    if (!applyHistory(next, nextSelect === undefined ? undefined : nextSelect, nextDim)) return;
    history.redo.pop();
    history.undo.push(current);
    if (dims.redo.length > 0) dims.redo.pop();
    dims.undo.push(currentDim);
    if (nextSelect !== undefined) {
      bag.redo.pop();
      bag.undo.push(currentSelect);
    }
  };

  const undoKeyRef = useRef(undoPixels);
  const redoKeyRef = useRef(redoPixels);
  undoKeyRef.current = undoPixels;
  redoKeyRef.current = redoPixels;
  useEffect(() => {
    const editingText = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
      if (target instanceof HTMLElement && target.isContentEditable) return true;
      return Boolean(target.closest("input, textarea, select, [contenteditable='true'], [role='textbox']"));
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (!event.ctrlKey || event.metaKey || event.altKey || event.code !== "KeyZ") return;
      if (editingText(event.target)) return;
      event.preventDefault();
      if (event.shiftKey) redoKeyRef.current();
      else undoKeyRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const syncSheet = () => {
    const ids = tabsRef.current.map((tab) => tab.id);
    const layout = normalizePixelTabs(ids, foldersRef.current, orderRef.current);
    foldersRef.current = layout.folders;
    orderRef.current = layout.order;
    const rows: PixelSheetRow[] = [];
    for (const slot of layout.order) {
      if (slot.kind === "tab") {
        const tab = tabsRef.current.find((entry) => entry.id === slot.id);
        if (tab) rows.push({ kind: "tab", id: tab.id, name: tab.name, nested: false });
        continue;
      }
      const folder = layout.folders.find((entry) => entry.id === slot.id);
      if (!folder) continue;
      rows.push({ kind: "folder", id: folder.id, name: folder.name, collapsed: folder.collapsed, count: folder.tabIds.length });
      if (folder.collapsed) continue;
      for (const id of folder.tabIds) {
        const tab = tabsRef.current.find((entry) => entry.id === id);
        if (tab) rows.push({ kind: "tab", id: tab.id, name: tab.name, nested: true });
      }
    }
    sheetRef.current = rows;
    setSheet(rows);
    setActiveId(activeIdRef.current);
  };

  const storeActive = () => {
    const tab = currentTab();
    if (!tab) return;
    const activeLayer = tab.layers.find((layer) => layer.id === tab.activeLayerId);
    if (activeLayer && activeLayer.kind !== "image") {
      tab.pixels = pixelsRef.current;
      activeLayer.pixels = pixelsRef.current;
    }
    tab.width = sizeRef.current;
    tab.height = heightRef.current;
    if (sizeRef.current === heightRef.current && isPixelSize(sizeRef.current)) tab.size = sizeRef.current;
    tab.alphaOn = alphaOnRef.current;
    const partial = pixelPartial(tab);
    tab.alphaUsed = partial;
    alphaUsedRef.current = partial;
    tab.extracted = extractedRef.current;
    tab.used = usedRef.current;
    tab.reduced = reducedRef.current;
    tab.reducedOn = reducedOnRef.current;
    tab.select = selectionRef.current;
    tab.symmetry = symmetryRef.current;
    tab.pngDirty = true;
  };

  const beginPickChrome = () => {
    if (tabsHold.current) return;
    tabsHold.current = { folded: tabsFoldedRef.current, touched: false };
    setTabsFolded(true);
  };

  const endPickChrome = () => {
    const hold = tabsHold.current;
    if (!hold) return;
    tabsHold.current = null;
    if (!hold.touched) setTabsFolded(hold.folded);
  };

  const toggleTabFold = () => {
    if (tabsHold.current) tabsHold.current.touched = true;
    setTabsFolded((current) => !current);
  };

  const haltMarkerPlay = () => {
    const playing = markerPlayRef.current || playRafRef.current !== 0;
    markerPlayRef.current = false;
    if (playRafRef.current) cancelAnimationFrame(playRafRef.current);
    playRafRef.current = 0;
    if (playing) setMarkerPlay(false);
  };

  const showTab = (tab: TabLive) => {
    if (activeIdRef.current !== tab.id) {
      pickSyncGen.current += 1;
      pickWanted.current = false;
      haltMarkerPlay();
      endPickChrome();
      setPickMode(false);
    }
    if (floatMoveRef.current) {
      floatDrag.current = null;
      floatMoveRef.current = null;
      setFloatMove(null);
    }
    abandonEllipseRef.current(false);
    symmetryDrag.current = null;
    setSymmetryDraft(null);
    activeIdRef.current = tab.id;
    pixelsRef.current = tab.pixels;
    sizeRef.current = tab.width;
    heightRef.current = tab.height;
    spanRef.current = { width: tab.width, height: tab.height };
    alphaOnRef.current = tab.alphaOn;
    alphaUsedRef.current = tab.alphaUsed;
    extractedRef.current = tab.extracted;
    usedRef.current = tab.used;
    setSize(tab.width);
    setHeight(tab.height);
    setAlphaOn(tab.alphaOn);
    setAlphaUsed(tab.alphaUsed);
    setExtracted(tab.extracted);
    setUsed(tab.used);
    reducedRef.current = tab.reduced;
    reducedOnRef.current = tab.reducedOn;
    setReduced(tab.reduced);
    setReducedOn(tab.reducedOn);
    setReducedInitial(tab.reducedInitial ?? null);
    if (tab.reducedOn) reduceModeIds.current.add(tab.id);
    else reduceModeIds.current.delete(tab.id);
    setReduceMode(tab.reducedOn);
    setReduceModeAsk(false);
    setRecolorIndex(null);
    setReduceMenu(null);
    setReduceConfirm(null);
    reducePreviewRef.current = null;
    reducePrepRef.current = null;
    reducePaletteRef.current = null;
    reduceDitherRef.current = null;
    reduceEdgeRef.current = null;
    setReducePreview(null);
    setAlphaEdit(false);
    alphaEditRef.current = false;
    selectionRef.current = tab.select;
    setSelection(tab.select);
    symmetryRef.current = tab.symmetry;
    setSymmetry(tab.symmetry);
    moveArmedRef.current = false;
    setMoveArmed(false);
    clearMultiRef();
    setActiveId(tab.id);
    syncLayers();
    setRev((value) => value + 1);
  };

  const paintOverview = (pixels: Uint8ClampedArray, viewW: number, viewH: number) => {
    const node = overviewRef.current;
    if (!node || viewW < 1 || viewH < 1 || pixels.length !== viewW * viewH * 4) return;
    const raster = overviewRasterSize(viewW, viewH);
    const ctx = node.getContext("2d");
    if (!ctx) return;
    const held = reuseSizedBuffer(overviewFrameRef.current, raster.width, raster.height, (width, height) => ctx.createImageData(width, height));
    if (!writeOverviewPixels(pixels, viewW, viewH, held.buffer.data)) return;
    overviewFrameRef.current = held.buffer;
    if (node.width !== raster.width) node.width = raster.width;
    if (node.height !== raster.height) node.height = raster.height;
    ctx.imageSmoothingEnabled = false;
    ctx.putImageData(held.buffer, 0, 0);
    const fit = integerPixelFit(192, 192, viewW, viewH);
    node.style.width = `${fit.width}px`;
    node.style.height = `${fit.height}px`;
  };

  const putView = (ctx: CanvasRenderingContext2D, pixels: Uint8ClampedArray, viewW: number, viewH: number) => {
    const held = reuseSizedBuffer(viewFrameRef.current, viewW, viewH, (width, height) => ctx.createImageData(width, height));
    held.buffer.data.set(pixels);
    viewFrameRef.current = held.buffer;
    ctx.putImageData(held.buffer, 0, 0);
  };

  const paint = () => {
    dirtyRef.current = null;
    if (markerPlayRef.current) return;
    const canvas = viewRef.current;
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const data = pixelsRef.current;
    if (!canvas || widthNow < 1 || heightNow < 1) return;
    const span = spanRef.current;
    const canvasNow = canvasRef.current;
    const preview = canvasNow && canvasNow.tabId === activeIdRef.current ? canvasPreviewFrame(canvasNow.width, canvasNow.height, canvasNow.nextW, canvasNow.nextH, canvasNow.ax, canvasNow.ay) : null;
    const viewW = preview ? preview.viewW : widthNow;
    const viewH = preview ? preview.viewH : heightNow;
    if (data.length !== widthNow * heightNow * 4 && !preview) return;
    if (canvas.width !== viewW || canvas.height !== viewH) {
      canvas.width = viewW;
      canvas.height = viewH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (preview && canvasNow) {
      const shown = new Uint8ClampedArray(viewW * viewH * 4);
      const stack = stackView();
      for (let y = 0; y < canvasNow.height; y += 1) {
        const from = y * canvasNow.width * 4;
        const row = Math.min(stack.length - from, canvasNow.width * 4);
        if (row > 0) shown.set(stack.subarray(from, from + row), ((preview.oldY + y) * viewW + preview.oldX) * 4);
      }
      putView(ctx, shown, viewW, viewH);
      paintOverview(shown, viewW, viewH);
      return;
    }
    if (data.length !== widthNow * heightNow * 4) return;
    const stack = stackView();
    if (stack.length !== widthNow * heightNow * 4) return;
    const layered = currentTab();
    const guidesOn = layered?.layers.some((layer) => layer.kind === "image" && layer.visible) ?? false;
    const partial = pixelPartial(layered);
    const shown = guidesOn ? stack : alphaEditRef.current ? previewAlpha(stack, span) : partial && !alphaOnRef.current ? bakeOpaque(stack) : stack;
    putView(ctx, shown, widthNow, heightNow);
    paintOverview(stack, widthNow, heightNow);
  };

  const paintTouched = () => {
    const rect = dirtyRef.current;
    dirtyRef.current = null;
    if (!rect) return;
    const canvas = viewRef.current;
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const data = pixelsRef.current;
    const tab = currentTab();
    const overview = overviewRef.current;
    const blocked =
      markerPlayRef.current ||
      warpRef.current ||
      floatMoveRef.current ||
      moveRef.current ||
      reducePreviewRef.current ||
      pasteRef.current ||
      trimRef.current ||
      canvasRef.current;
    const tooBig = rect.w < 1 || rect.h < 1 || rect.w * rect.h * 2 >= widthNow * heightNow;
    const sized =
      canvas != null &&
      tab != null &&
      tab.layers.length > 0 &&
      widthNow > 0 &&
      heightNow > 0 &&
      data.length === widthNow * heightNow * 4 &&
      canvas.width === widthNow &&
      canvas.height === heightNow &&
      rect.x >= 0 &&
      rect.y >= 0 &&
      rect.x + rect.w <= widthNow &&
      rect.y + rect.h <= heightNow;
    if (blocked || tooBig || !sized || !canvas || !tab) {
      paint();
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const activeLayer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    const pixelEdit = !activeLayer || activeLayer.kind !== "image";
    const activeView = pixelEdit ? { id: tab.activeLayerId, pixels: pixelsRef.current } : null;
    const raw = compositePixelRect(tab.layers, widthNow, heightNow, rect, activeView);
    if (!raw || raw.x !== rect.x || raw.y !== rect.y || raw.w !== rect.w || raw.h !== rect.h || raw.pixels.length !== rect.w * rect.h * 4) {
      paint();
      return;
    }
    const guidesOn = tab.layers.some((layer) => layer.kind === "image" && layer.visible);
    const bake = !guidesOn && !alphaEditRef.current && !alphaOnRef.current && pixelPartial(tab);
    const shown = guidesOn ? raw.pixels : alphaEditRef.current ? previewAlpha(raw.pixels, { width: raw.w, height: raw.h }) : bake ? bakeOpaque(raw.pixels) : raw.pixels;
    const image = ctx.createImageData(raw.w, raw.h);
    image.data.set(shown);
    ctx.putImageData(image, raw.x, raw.y);
    if (!overview) return;
    const raster = overviewRasterSize(widthNow, heightNow);
    if (overview.width !== raster.width || overview.height !== raster.height) {
      const stack = stackView();
      paintOverview(stack, widthNow, heightNow);
      return;
    }
    const octx = overview.getContext("2d");
    if (!octx) return;
    const sameSize = raster.width === widthNow && raster.height === heightNow;
    if (sameSize) {
      if (shown === raw.pixels) octx.putImageData(image, raw.x, raw.y);
      else {
        const copy = octx.createImageData(raw.w, raw.h);
        copy.data.set(raw.pixels);
        octx.putImageData(copy, raw.x, raw.y);
      }
      return;
    }
    const covered = overviewDirtyRect(rect, widthNow, heightNow, raster.width, raster.height);
    const source = covered ? overviewSourceRect(covered, widthNow, heightNow, raster.width, raster.height) : null;
    const block = source ? compositePixelRect(tab.layers, widthNow, heightNow, source, activeView) : null;
    if (!covered || !source || !block) return;
    const scaled = sampleOverviewBlock(block.pixels, block, widthNow, heightNow, covered, raster.width, raster.height);
    if (!scaled) return;
    const copy = octx.createImageData(covered.w, covered.h);
    copy.data.set(scaled);
    octx.putImageData(copy, covered.x, covered.y);
  };

  const abandonEllipse = (repaint: boolean) => {
    const drag = ellipseDrag.current;
    if (!drag) return;
    ellipseDrag.current = null;
    pixelsRef.current = drag.before;
    const tab = currentTab();
    if (tab) {
      tab.pixels = drag.before;
      const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
      if (layer) layer.pixels = drag.before;
    }
    if (repaint) paint();
    scheduleSave();
  };
  abandonEllipseRef.current = abandonEllipse;

  const persist = () => {
    if (!readyRef.current) return Promise.resolve();
    storeActive();
    const tabs = tabsRef.current.map((tab) => ({ ...tab }));
    const active = activeIdRef.current;
    const job = pixelTail.catch(() => undefined).then(async () => {
      const saved = [];
      for (const tab of tabs) {
        const live = tabsRef.current.find((entry) => entry.id === tab.id) ?? tab;
        if (live.pngDirty || !live.png || live.layers.some((layer) => !layer.png || (layer.rest != null && !layer.restPng))) {
          const layerSaved = [];
          for (const layer of live.layers) {
            if (layer.kind === "image") {
              const bytes = await encodeRgbaPng(layer.pixels, layer.imgW, layer.imgH);
              layer.png = bytes ? bytesToBase64(bytes) : "";
              layer.rest = null;
              layer.restPng = "";
            } else {
              const png = await encodePng(layer.pixels, live.width, live.height);
              if (png) layer.png = png;
              if (layer.rest && layer.rest.width > 0 && layer.rest.height > 0) {
                const restBytes = await encodeRgbaPng(layer.rest.pixels, layer.rest.width, layer.rest.height);
                layer.restPng = restBytes ? bytesToBase64(restBytes) : "";
              } else {
                layer.rest = null;
                layer.restPng = "";
              }
            }
            layerSaved.push({
              id: layer.id,
              name: layer.name,
              visible: layer.visible,
              opacity: layer.opacity,
              kind: layer.kind,
              x: layer.x,
              y: layer.y,
              imgW: layer.imgW,
              imgH: layer.imgH,
              png: layer.png,
              restX: layer.rest?.x ?? 0,
              restY: layer.rest?.y ?? 0,
              restW: layer.rest?.width ?? 0,
              restH: layer.rest?.height ?? 0,
              restPng: layer.restPng,
              ...(layer.picks && layer.picks.length > 0 ? { picks: layer.picks.map(clonePickMarker) } : {}),
            });
          }
          const flat = compositePixelLayers(live.layers, live.width, live.height, null, { guides: false });
          const png = await encodePng(flat, live.width, live.height);
          if (png) {
            live.png = png;
            live.pngDirty = false;
          }
          saved.push({
            id: live.id,
            name: live.name,
            size: live.size,
            width: live.width,
            height: live.height,
            png: live.png,
            alphaOn: live.alphaOn,
            alphaUsed: live.alphaUsed,
            extracted: live.extracted,
            zoom: live.zoom,
            panX: live.panX,
            panY: live.panY,
            symmetry: live.symmetry,
            activeLayerId: live.activeLayerId,
            originId: live.origin?.id ?? null,
            originName: live.origin?.name ?? "",
            projectName: live.projectName,
            picksBasis: live.picksBasis,
            reduced: live.reduced,
            reducedOn: live.reducedOn,
            reducedInitial: live.reducedInitial,
            layers: layerSaved,
          });
          continue;
        }
        saved.push({
          id: live.id,
          name: live.name,
          size: live.size,
          width: live.width,
          height: live.height,
          png: live.png,
          alphaOn: live.alphaOn,
          alphaUsed: live.alphaUsed,
          extracted: live.extracted,
          zoom: live.zoom,
          panX: live.panX,
          panY: live.panY,
          symmetry: live.symmetry,
          activeLayerId: live.activeLayerId,
          originId: live.origin?.id ?? null,
          originName: live.origin?.name ?? "",
          projectName: live.projectName,
          picksBasis: live.picksBasis,
          reduced: live.reduced,
          reducedOn: live.reducedOn,
          reducedInitial: live.reducedInitial,
          layers: live.layers.map((layer) => ({
            id: layer.id,
            name: layer.name,
            visible: layer.visible,
            opacity: layer.opacity,
            kind: layer.kind,
            x: layer.x,
            y: layer.y,
            imgW: layer.imgW,
            imgH: layer.imgH,
            png: layer.png,
            restX: layer.rest?.x ?? 0,
            restY: layer.rest?.y ?? 0,
            restW: layer.rest?.width ?? 0,
            restH: layer.rest?.height ?? 0,
            restPng: layer.restPng,
            ...(layer.picks && layer.picks.length > 0 ? { picks: layer.picks.map(clonePickMarker) } : {}),
          })),
        });
      }
      const layout = normalizePixelTabs(saved.map((tab) => tab.id), foldersRef.current, orderRef.current);
      await writeKv(PIXEL_TABS_KEY, JSON.stringify({ active: activeIdRef.current || active, tabs: saved, folders: layout.folders, order: layout.order }));
      const current = saved.find((tab) => tab.id === active) ?? saved[0];
      if (!current?.png) return;
      await writeKv(PIXEL_SIZE_KEY, String(current.size));
      await writeKv(PIXEL_PNG_KEY, current.png);
    });
    pixelTail = job.then(
      () => undefined,
      () => undefined,
    );
    return job;
  };
  const persistRef = useRef(persist);
  persistRef.current = persist;

  const flushLayout = () => {
    if (!readyRef.current) return;
    const layout = normalizePixelTabs(tabsRef.current.map((tab) => tab.id), foldersRef.current, orderRef.current);
    void writePixelLayout(layout.folders, layout.order);
  };

  const scheduleSave = () => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void persistRef.current();
    }, 200);
  };

  const persistStamps = (list: PixelStamp[]) => {
    const payload = encodeStampList(list);
    const job = stampTail.current.catch(() => undefined).then(() => writeKv(PIXEL_STAMPS_KEY, payload));
    stampTail.current = job.then(
      () => undefined,
      () => undefined,
    );
  };

  const publishStamps = (list: PixelStamp[]) => {
    stampsRef.current = list;
    setStamps(list);
    persistStamps(list);
  };

  const registerStamp = () => {
    if (!readyRef.current || !stampsReady.current || reducePreviewRef.current) return;
    const tab = currentTab();
    const layer = tab?.layers.find((entry) => entry.id === tab.activeLayerId);
    if (!tab || !layer || layer.kind === "image") {
      notify("画像レイヤーはスタンプにできません。通常レイヤーを選んでください。");
      return;
    }
    const plane = pixelLayerPlane(pixelsRef.current, sizeRef.current, heightRef.current, layer.rest);
    const cut = trimStampPixels(plane.pixels, plane.width, plane.height);
    if (!cut) {
      notify("このレイヤーには描画がありません。");
      return;
    }
    const id = `stamp-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    const name = nextStampName(stampsRef.current.map((entry) => entry.name));
    void encodePng(cut.rgba, cut.width, cut.height).then((png) => {
      if (!png) {
        notify("スタンプを保存できませんでした。");
        return;
      }
      const next = [...stampsRef.current, { id, name, width: cut.width, height: cut.height, rgba: cut.rgba, png }];
      publishStamps(next);
      setStampId(id);
    });
  };

  const placeChosenStamp = (x: number, y: number) => {
    const chosen = stampsRef.current.find((entry) => entry.id === stampIdRef.current);
    if (!chosen) {
      notify("使うスタンプを一覧から選んでください。");
      return;
    }
    const tab = currentTab();
    const layer = tab?.layers.find((entry) => entry.id === tab.activeLayerId);
    if (!tab || !layer || layer.kind === "image") {
      notify("画像レイヤーにはスタンプを置けません。通常レイヤーを選んでください。");
      return;
    }
    const before = pixelsRef.current;
    const next = new Uint8ClampedArray(before);
    const origin = stampOrigin(x, y, chosen.width, chosen.height);
    paintStamp(next, sizeRef.current, heightRef.current, chosen, origin.x, origin.y, selectionRef.current);
    if (!pushPixelChange(layer.id, before, next)) return;
    pixelsRef.current = next;
    layer.pixels = next;
    layer.png = "";
    tab.pixels = next;
    tab.pngDirty = true;
    if (hasPartialAlpha(next)) noteAlpha();
    if (extractedRef.current) refreshUsed();
    dirtyRef.current = unionPixelRect(null, origin.x, origin.y, chosen.width, chosen.height, sizeRef.current, heightRef.current);
    if (!dirtyRef.current) {
      paint();
      return;
    }
    paintTouched();
    scheduleSave();
  };

  const commitStampName = () => {
    const edit = stampEditRef.current;
    if (!edit) return;
    stampEditRef.current = null;
    setStampEdit(null);
    const name = edit.text.trim().slice(0, 40);
    if (!name) return;
    const current = stampsRef.current.find((entry) => entry.id === edit.id);
    if (!current || current.name === name) return;
    publishStamps(stampsRef.current.map((entry) => (entry.id === edit.id ? { ...entry, name } : entry)));
  };

  const removeStamp = (id: string) => {
    const next = stampsRef.current.filter((entry) => entry.id !== id);
    publishStamps(next);
    if (stampIdRef.current === id) {
      setStampId(null);
      if (toolRef.current === "stamp") setTool("pen");
    }
    if (stampEditRef.current?.id === id) {
      stampEditRef.current = null;
      setStampEdit(null);
    }
    setStampDelete(null);
  };

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const raw = await readKvString(PIXEL_STAMPS_KEY, "");
        const stored = parseStampList(raw);
        const loaded: PixelStamp[] = [];
        for (const entry of stored) {
          const rgba = await decodePng(entry.png, entry.width, entry.height);
          if (!alive) return;
          if (!rgba || rgba.length !== entry.width * entry.height * 4) continue;
          loaded.push({ id: entry.id, name: entry.name, width: entry.width, height: entry.height, png: entry.png, rgba });
        }
        if (!alive) return;
        stampsRef.current = loaded;
        setStamps(loaded);
      } finally {
        if (!alive) return;
        stampsReady.current = true;
        setStampsLoaded(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const paintStampGhost = (cell: { x: number; y: number } | null) => {
    stampHoverRef.current = cell;
    const node = stampGhostRef.current;
    if (!node) return;
    const scale = Math.max(1, zoomRef.current);
    const width = sizeRef.current;
    const height = heightRef.current;
    const edgeW = Math.max(1, width * scale);
    const edgeH = Math.max(1, height * scale);
    if (node.width !== edgeW) node.width = edgeW;
    if (node.height !== edgeH) node.height = edgeH;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, edgeW, edgeH);
    if (!cell || toolRef.current !== "stamp" || reducePreviewRef.current) return;
    const chosen = stampsRef.current.find((entry) => entry.id === stampIdRef.current);
    if (!chosen) return;
    const origin = stampOrigin(cell.x, cell.y, chosen.width, chosen.height);
    ctx.fillStyle = "rgba(47, 128, 255, 0.5)";
    for (let y = 0; y < chosen.height; y += 1) {
      const dy = origin.y + y;
      if (dy < 0 || dy >= height) continue;
      for (let x = 0; x < chosen.width; x += 1) {
        if ((chosen.rgba[(y * chosen.width + x) * 4 + 3] ?? 0) <= 0) continue;
        const dx = origin.x + x;
        if (dx < 0 || dx >= width) continue;
        ctx.fillRect(dx * scale, dy * scale, scale, scale);
      }
    }
  };

  useLayoutEffect(() => {
    const canvas = stampPreviewRef.current;
    const chosen = stamps.find((entry) => entry.id === stampId) ?? null;
    if (!canvas) return;
    if (!chosen) {
      canvas.width = 1;
      canvas.height = 1;
      return;
    }
    const fit = Math.min(64 / chosen.width, 64 / chosen.height);
    const scale = fit >= 1 ? 1 : fit;
    const viewW = Math.max(1, Math.round(chosen.width * scale));
    const viewH = Math.max(1, Math.round(chosen.height * scale));
    canvas.width = viewW;
    canvas.height = viewH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const source = document.createElement("canvas");
    source.width = chosen.width;
    source.height = chosen.height;
    const sourceCtx = source.getContext("2d");
    if (!sourceCtx) return;
    sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(chosen.rgba), chosen.width, chosen.height), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, viewW, viewH);
    ctx.drawImage(source, 0, 0, viewW, viewH);
  }, [stamps, stampId, stampOpen]);

  useLayoutEffect(() => {
    if (tool !== "stamp") {
      stampHoverRef.current = null;
      return;
    }
    paintStampGhost(stampHoverRef.current);
  }, [tool, stampId, stamps, zoom, size, height, reducePreview]);

  useLayoutEffect(() => {
    paint();
  }, [size, height, rev, ready, alphaEdit, alphaOn, alphaUsed, canvasSize, trim, floatMove, reducePreview]);

  useEffect(() => {
    onMarkerStudioRef.current?.(pickMode);
    if (pickMode) return;
    markerPlayRef.current = false;
    if (playRafRef.current) cancelAnimationFrame(playRafRef.current);
    playRafRef.current = 0;
    setMarkerZoom(null);
  }, [pickMode]);

  useEffect(() => {
    if (!pickMode) {
      markerEntered.current = false;
      setMarkerMenu(null);
      setLayerMenu((current) => (current?.mode === "gif" ? null : current));
      setGifAsk((current) => (current?.busy ? current : null));
      return;
    }
    if (markerEntered.current) return;
    markerEntered.current = true;
    setLayerMenu(null);
    setTabMenu(null);
    setMarkerMenu(null);
    setOpacityOpenId(null);
    const tab = tabsRef.current.find((entry) => entry.id === activeIdRef.current);
    const layer = tab?.layers.find((entry) => entry.id === tab.activeLayerId);
    if (!layer || layer.kind === "image") {
      setPickSelected(null);
      setPickDraft(null);
      setPickTool(null);
      return;
    }
    const first = layer.picks?.[0]?.id ?? null;
    setPickSelected(first);
    setPickDraft(first == null ? [] : null);
    setPickTool("pen");
  }, [pickMode]);

  useEffect(() => {
    return () => {
      markerPlayRef.current = false;
      if (playRafRef.current) cancelAnimationFrame(playRafRef.current);
      onMarkerStudioRef.current?.(false);
    };
  }, []);

  useEffect(() => {
    if (!canvasDraft) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setCanvasDraft(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canvasDraft]);

  useEffect(() => {
    if (!recolorDraft) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      cancelRecolorRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recolorDraft]);

  useLayoutEffect(() => {
    if (tool !== "select") return;
    const place = () => {
      const anchor = selectToolRef.current;
      const menu = selectKindMenuRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const width = menu?.offsetWidth ?? 108;
      const height = menu?.offsetHeight ?? 132;
      const margin = 8;
      let x = rect.right + 4;
      let y = rect.top;
      if (x + width > window.innerWidth - margin) x = Math.max(margin, rect.left - width - 4);
      if (y + height > window.innerHeight - margin) y = Math.max(margin, window.innerHeight - margin - height);
      if (y < margin) y = margin;
      setSelectKindPos((current) => (current && Math.abs(current.x - x) < 0.5 && Math.abs(current.y - y) < 0.5 ? current : { x, y }));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [tool, shapeOpen]);

  useEffect(() => {
    if (!shapeOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".pixel-select-kinds")) return;
      if (target.closest("[data-pixel-tool='select']")) return;
      setShapeOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [shapeOpen]);

  useLayoutEffect(() => {
    const node = canvasPreviewRef.current;
    if (!node || !canvasDraft) return;
    const oldW = sizeRef.current;
    const oldH = heightRef.current;
    const nextW = canvasDraft.nextW;
    const nextH = canvasDraft.nextH;
    const frame = canvasPreviewFrame(oldW, oldH, nextW, nextH, canvasDraft.ax, canvasDraft.ay);
    const scale = Math.max(1, Math.min(8, Math.floor(240 / Math.max(frame.viewW, frame.viewH, 1))));
    node.width = Math.max(1, frame.viewW * scale);
    node.height = Math.max(1, frame.viewH * scale);
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, node.width, node.height);
    ctx.fillStyle = "#241c16";
    ctx.fillRect(0, 0, node.width, node.height);
    for (let y = 0; y < nextH; y += 1) {
      for (let x = 0; x < nextW; x += 1) {
        ctx.fillStyle = ((x + y) & 1) === 0 ? "#bdbdbd" : "#8e8e8e";
        ctx.fillRect((frame.nextX + x) * scale, (frame.nextY + y) * scale, scale, scale);
      }
    }
    const stack = stackView();
    if (stack.length >= oldW * oldH * 4 && oldW > 0 && oldH > 0) {
      const image = ctx.createImageData(oldW, oldH);
      image.data.set(stack.subarray(0, oldW * oldH * 4));
      const scratch = document.createElement("canvas");
      scratch.width = oldW;
      scratch.height = oldH;
      scratch.getContext("2d")?.putImageData(image, 0, 0);
      ctx.drawImage(scratch, frame.oldX * scale, frame.oldY * scale, oldW * scale, oldH * scale);
    }
    const left = Math.max(frame.oldX, frame.nextX);
    const top = Math.max(frame.oldY, frame.nextY);
    const right = Math.min(frame.oldX + oldW, frame.nextX + nextW);
    const bottom = Math.min(frame.oldY + oldH, frame.nextY + nextH);
    ctx.fillStyle = "rgba(255, 70, 70, 0.38)";
    const wash = (x: number, y: number, w: number, h: number) => {
      if (w > 0 && h > 0) ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
    };
    wash(frame.oldX, frame.oldY, oldW, Math.max(0, top - frame.oldY));
    wash(frame.oldX, bottom, oldW, Math.max(0, frame.oldY + oldH - bottom));
    wash(frame.oldX, top, Math.max(0, left - frame.oldX), Math.max(0, bottom - top));
    wash(right, top, Math.max(0, frame.oldX + oldW - right), Math.max(0, bottom - top));
    ctx.strokeStyle = "#7df0ff";
    ctx.lineWidth = 1;
    ctx.strokeRect(frame.nextX * scale + 0.5, frame.nextY * scale + 0.5, Math.max(1, nextW * scale - 1), Math.max(1, nextH * scale - 1));
  }, [canvasDraft, size, height, rev]);

  useLayoutEffect(() => {
    const node = selectMaskRef.current;
    if (!node) return;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    const resizing = canvasSize && canvasSize.tabId === activeId ? canvasSize : null;
    const trimming = trim && trim.tabId === activeId ? trim : null;
    const preview = resizing ? canvasPreviewFrame(resizing.width, resizing.height, resizing.nextW, resizing.nextH, resizing.ax, resizing.ay) : null;
    const viewW = preview ? preview.viewW : size;
    const viewH = preview ? preview.viewH : height;
    if (node.width !== viewW) node.width = viewW;
    if (node.height !== viewH) node.height = viewH;
    ctx.clearRect(0, 0, viewW, viewH);
    ctx.imageSmoothingEnabled = false;
    ctx.lineWidth = 1;
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";
    if (gradLine) {
      const cells = gradientSpanCells({ width: size, height }, gradLine.x0, gradLine.y0, gradLine.x1, gradLine.y1, selection);
      ctx.fillStyle = "rgba(255, 214, 0, 0.72)";
      for (const cell of cells) ctx.fillRect(cell.x, cell.y, 1, 1);
    }
    if (paste && clip) {
      const preview = document.createElement("canvas");
      preview.width = clip.w;
      preview.height = clip.h;
      const pixels = preview.getContext("2d")?.createImageData(clip.w, clip.h);
      if (pixels) {
        for (let index = 0; index < clip.mask.length; index += 1) {
          if (clip.mask[index] !== 1) continue;
          pixels.data[index * 4] = clip.rgba[index * 4] ?? 0;
          pixels.data[index * 4 + 1] = clip.rgba[index * 4 + 1] ?? 0;
          pixels.data[index * 4 + 2] = clip.rgba[index * 4 + 2] ?? 0;
          pixels.data[index * 4 + 3] = clip.rgba[index * 4 + 3] ?? 0;
        }
        preview.getContext("2d")?.putImageData(pixels, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(preview, paste.x, paste.y);
      }
    }
    if (resizing && preview) {
      ctx.fillStyle = "rgba(125, 240, 255, 0.18)";
      for (let y = 0; y < resizing.nextH; y += 1) {
        for (let x = 0; x < resizing.nextW; x += 1) {
          const ox = preview.nextX + x - preview.oldX;
          const oy = preview.nextY + y - preview.oldY;
          if (ox >= 0 && oy >= 0 && ox < resizing.width && oy < resizing.height) continue;
          ctx.fillRect(preview.nextX + x, preview.nextY + y, 1, 1);
        }
      }
      ctx.fillStyle = "rgba(255, 70, 70, 0.38)";
      for (let y = 0; y < resizing.height; y += 1) {
        for (let x = 0; x < resizing.width; x += 1) {
          const nx = preview.oldX + x - preview.nextX;
          const ny = preview.oldY + y - preview.nextY;
          if (nx >= 0 && ny >= 0 && nx < resizing.nextW && ny < resizing.nextH) continue;
          ctx.fillRect(preview.oldX + x, preview.oldY + y, 1, 1);
        }
      }
      ctx.strokeStyle = "#7df0ff";
      ctx.lineWidth = 1;
      ctx.strokeRect(preview.nextX + 0.5, preview.nextY + 0.5, Math.max(1, resizing.nextW - 1), Math.max(1, resizing.nextH - 1));
    }
    if (trimming) {
      const box = trimming.bounds;
      ctx.fillStyle = "rgba(255, 70, 70, 0.38)";
      if (box.top > 0) ctx.fillRect(0, 0, viewW, box.top);
      if (box.bottom > 0) ctx.fillRect(0, box.y + box.h, viewW, box.bottom);
      if (box.left > 0) ctx.fillRect(0, box.y, box.left, box.h);
      if (box.right > 0) ctx.fillRect(box.x + box.w, box.y, box.right, box.h);
      ctx.strokeStyle = "#7df0ff";
      ctx.lineWidth = 1;
      ctx.strokeRect(box.x + 0.5, box.y + 0.5, Math.max(1, box.w - 1), Math.max(1, box.h - 1));
    }
  }, [selection, gradLine, paste, clip, canvasSize, trim, activeId, size, height]);

  useLayoutEffect(() => {
    const node = warpGuideRef.current;
    if (!node) return;
    const live = warp && warp.tabId === activeId ? warp : null;
    const canvas = viewRef.current;
    if (!live || !canvas || size < 1 || height < 1) {
      if (node.width !== 0) node.width = 0;
      return;
    }
    const cssW = node.clientWidth;
    const cssH = node.clientHeight;
    if (cssW < 1 || cssH < 1) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.max(1, Math.round(cssW * dpr));
    const bh = Math.max(1, Math.round(cssH * dpr));
    if (node.width !== bw) node.width = bw;
    if (node.height !== bh) node.height = bh;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    const canvasRect = canvas.getBoundingClientRect();
    const guideRect = node.getBoundingClientRect();
    if (canvasRect.width < 1 || canvasRect.height < 1) return;
    const mapX = (x: number) => canvasRect.left - guideRect.left + ((mirrorView ? size - x : x) / size) * canvasRect.width;
    const mapY = (y: number) => canvasRect.top - guideRect.top + (y / height) * canvasRect.height;
    const corners = warpCorners(live.clip, live);
    ctx.beginPath();
    ctx.strokeStyle = "#7df0ff";
    ctx.lineWidth = 1;
    ctx.lineJoin = "miter";
    corners.forEach((corner, index) => {
      const x = mapX(corner.x);
      const y = mapY(corner.y);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    const c0 = corners[0];
    const c1 = corners[1];
    const c2 = corners[2];
    const c3 = corners[3];
    if (!c0 || !c1 || !c2 || !c3) return;
    const handles = [
      c0,
      c1,
      c2,
      c3,
      { x: (c0.x + c1.x) / 2, y: (c0.y + c1.y) / 2 },
      { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 },
      { x: (c2.x + c3.x) / 2, y: (c2.y + c3.y) / 2 },
      { x: (c3.x + c0.x) / 2, y: (c3.y + c0.y) / 2 },
    ];
    ctx.fillStyle = "#7df0ff";
    for (const handle of handles) ctx.fillRect(mapX(handle.x) - 3, mapY(handle.y) - 3, 6, 6);
    const spins = warpRotateHandles(live.clip, live, (26 / canvasRect.width) * size);
    ctx.strokeStyle = "#ffe14a";
    ctx.lineWidth = 2;
    for (const handle of spins) {
      ctx.beginPath();
      ctx.arc(mapX(handle.x), mapY(handle.y), 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, [warp, activeId, pan.x, pan.y, zoom, size, height, followBox.stageW, followBox.stageH, pickMode, mirrorView]);

  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.max(0, Math.min(node.clientWidth, node.clientHeight) - 32);
      setSpace((current) => (current === next ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const measure = () => {
      const rows = dock.querySelector(".pixel-tool-rows");
      const bottom = dock.querySelector(".pixel-bottom");
      if (!(rows instanceof HTMLElement)) return;
      const style = getComputedStyle(dock);
      const pad = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      const gap = parseFloat(style.rowGap || style.gap) || 0;
      const rule = dock.querySelector(".pixel-menu-rule");
      let ruleSpace = 0;
      if (rule instanceof HTMLElement) {
        const ruleStyle = getComputedStyle(rule);
        ruleSpace = rule.offsetHeight + (parseFloat(ruleStyle.marginTop) || 0) + (parseFloat(ruleStyle.marginBottom) || 0) + gap;
      }
      const bottomMin = bottom instanceof HTMLElement ? parseFloat(getComputedStyle(bottom).minHeight) || 0 : 0;
      const next = Math.ceil(rows.scrollHeight + bottomMin + pad + gap + ruleSpace);
      dockMinRef.current = next;
      setDockMin((current) => (current === next ? current : next));
      setDockPx((current) => (current != null && current < next ? next : current));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [alphaUsed]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const next = {
        stageW: stage.clientWidth,
        stageH: stage.clientHeight,
        selectW: selectMenuRef.current?.offsetWidth ?? 0,
        selectH: selectMenuRef.current?.offsetHeight ?? 0,
        floatW: floatMenuRef.current?.offsetWidth ?? 0,
        floatH: floatMenuRef.current?.offsetHeight ?? 0,
      };
      setFollowBox((current) =>
        current.stageW === next.stageW &&
        current.stageH === next.stageH &&
        current.selectW === next.selectW &&
        current.selectH === next.selectH &&
        current.floatW === next.floatW &&
        current.floatH === next.floatH
          ? current
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const selectMenuOn = Boolean(selection && tool === "select" && !selecting && !paste && !warp && !(canvasSize && canvasSize.tabId === activeId) && !(trim && trim.tabId === activeId) && !floatMove);
  const floatMenuOn = floatMove?.mode === "menu";
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const next = {
      stageW: stage.clientWidth,
      stageH: stage.clientHeight,
      selectW: selectMenuRef.current?.offsetWidth ?? 0,
      selectH: selectMenuRef.current?.offsetHeight ?? 0,
      floatW: floatMenuRef.current?.offsetWidth ?? 0,
      floatH: floatMenuRef.current?.offsetHeight ?? 0,
    };
    setFollowBox((current) =>
      current.stageW === next.stageW &&
      current.stageH === next.stageH &&
      current.selectW === next.selectW &&
      current.selectH === next.selectH &&
      current.floatW === next.floatW &&
      current.floatH === next.floatH
        ? current
        : next,
    );
  }, [selectMenuOn, floatMenuOn, activeId, canvasSize, trim, selection, tool, selecting, paste, warp, floatMove]);

  useEffect(() => {
    pixelView.zoom = zoomPick;
    pixelView.panX = pan.x;
    pixelView.panY = pan.y;
    pixelView.dock = dockPx;
  }, [zoomPick, pan.x, pan.y, dockPx]);

  useEffect(() => {
    if (zoomPickRef.current !== null || space < 1) return;
    const fitted = fitPixelZoom(space, Math.max(sizeRef.current, heightRef.current));
    zoomPickRef.current = fitted;
    setZoomPick(fitted);
  }, [space]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      if (!readyRef.current || event.deltaY === 0) return;
      event.preventDefault();
      if (pickModeRef.current) {
        const fit = markerFitRef.current;
        if (!(fit > 0)) return;
        const current = markerZoomRef.current ?? fit;
        const next = Math.min(fit, Math.max(1, current + (event.deltaY < 0 ? 1 : -1)));
        markerZoomRef.current = next >= fit - 0.05 ? null : next;
        setMarkerZoom(markerZoomRef.current);
        return;
      }
      const current = zoomRef.current;
      const next = clampZoom(current + (event.deltaY < 0 ? 1 : -1));
      if (next === current) return;
      const stage = stageRef.current;
      if (stage) {
        const stageRect = stage.getBoundingClientRect();
        const centerX = stageRect.left + stageRect.width / 2;
        const centerY = stageRect.top + stageRect.height / 2;
        const oldW = sizeRef.current * current;
        const oldH = heightRef.current * current;
        const newW = sizeRef.current * next;
        const newH = heightRef.current * next;
        const originX = centerX - oldW / 2 + panRef.current.x;
        const originY = centerY - oldH / 2 + panRef.current.y;
        const panX = panAfterZoom(panRef.current.x, event.clientX, originX, oldW, newW, centerX);
        const panY = panAfterZoom(panRef.current.y, event.clientY, originY, oldH, newH, centerY);
        panRef.current = { x: panX, y: panY };
        setPan({ x: panX, y: panY });
      }
      zoomRef.current = next;
      zoomPickRef.current = next;
      setZoomPick(next);
      scheduleSave();
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    let alive = true;
    void recallPixel().then(async (saved) => {
      if (!alive) return;
      const loadedBank = parsePaletteBank(saved.bankRaw);
      paletteBankRef.current = loadedBank;
      setPaletteBank(loadedBank);
      const loaded: TabLive[] = [];
      let active = "";
      let parsed: { active?: unknown; tabs?: unknown } | null = null;
      if (saved.tabsRaw) {
        try {
          const value = JSON.parse(saved.tabsRaw) as unknown;
          if (value && typeof value === "object") parsed = value as { active?: unknown; tabs?: unknown };
        } catch {
          parsed = null;
        }
      }
      const rows = parsed && Array.isArray(parsed.tabs) ? parsed.tabs : [];
      for (const row of rows) {
        if (!row || typeof row !== "object") continue;
        const record = row as Partial<TabLive> & {
          png?: unknown;
          width?: unknown;
          height?: unknown;
          layers?: unknown;
          activeLayerId?: unknown;
          originId?: unknown;
          originName?: unknown;
          projectName?: unknown;
        };
        const size = typeof record.size === "number" && isPixelSize(record.size) ? record.size : 64;
        const width = clampCanvasEdge(typeof record.width === "number" ? record.width : size) ?? size;
        const height = clampCanvasEdge(typeof record.height === "number" ? record.height : size) ?? size;
        const name = typeof record.name === "string" && record.name.trim() ? record.name.trim().slice(0, 24) : nextTabName(loaded.map((tab) => tab.name));
        const layers: PixelLayer[] = [];
        if (Array.isArray(record.layers)) {
          for (const entry of record.layers) {
            if (!entry || typeof entry !== "object") continue;
            const layer = entry as {
              id?: unknown;
              name?: unknown;
              visible?: unknown;
              png?: unknown;
              opacity?: unknown;
              kind?: unknown;
              x?: unknown;
              y?: unknown;
              imgW?: unknown;
              imgH?: unknown;
              restX?: unknown;
              restY?: unknown;
              restW?: unknown;
              restH?: unknown;
              restPng?: unknown;
              picks?: unknown;
            };
            const png = typeof layer.png === "string" ? layer.png : "";
            const kind: PixelLayerKind = layer.kind === "image" ? "image" : "pixel";
            const opacity = clampLayerOpacity(typeof layer.opacity === "number" ? layer.opacity : 100);
            const layerName = typeof layer.name === "string" && layer.name.trim() ? layer.name.trim().slice(0, 24) : nextPixelLayerName(layers.map((item) => item.name));
            if (kind === "image") {
              const imgW = typeof layer.imgW === "number" && layer.imgW > 0 && layer.imgW <= IMAGE_PLANE_MAX ? Math.round(layer.imgW) : 0;
              const imgH = typeof layer.imgH === "number" && layer.imgH > 0 && layer.imgH <= IMAGE_PLANE_MAX ? Math.round(layer.imgH) : 0;
              if (imgW < 1 || imgH < 1) continue;
              let data = createPixels(imgW, imgH);
              const bytes = png ? base64ToBytes(png) : null;
              if (bytes) {
                const decoded = await decodeRgbaPng(bytes);
                if (!alive) return;
                if (decoded && decoded.width === imgW && decoded.height === imgH) data = decoded.rgba;
              }
              layers.push({
                id: typeof layer.id === "string" && layer.id ? layer.id : layerId(),
                name: layerName,
                visible: layer.visible !== false,
                opacity,
                kind,
                x: typeof layer.x === "number" && Number.isFinite(layer.x) ? Math.round(layer.x) : 0,
                y: typeof layer.y === "number" && Number.isFinite(layer.y) ? Math.round(layer.y) : 0,
                imgW,
                imgH,
                pixels: data,
                png,
                rest: null,
                restPng: "",
                picks: readLayerPicks(layer.picks),
              });
              continue;
            }
            let data = createPixels(width, height);
            if (png) {
              const decoded = await decodePng(png, width, height);
              if (!alive) return;
              if (decoded && decoded.length === width * height * 4) data = decoded;
            }
            const restW = typeof layer.restW === "number" && layer.restW > 0 && layer.restW <= 8192 ? Math.round(layer.restW) : 0;
            const restH = typeof layer.restH === "number" && layer.restH > 0 && layer.restH <= 8192 ? Math.round(layer.restH) : 0;
            const restPng = typeof layer.restPng === "string" ? layer.restPng : "";
            let rest: ImagePlane | null = null;
            if (restW >= 1 && restH >= 1 && restPng) {
              const restBytes = base64ToBytes(restPng);
              if (restBytes) {
                const decodedRest = await decodeRgbaPng(restBytes);
                if (!alive) return;
                if (decodedRest && decodedRest.width === restW && decodedRest.height === restH) {
                  rest = {
                    x: typeof layer.restX === "number" && Number.isFinite(layer.restX) ? Math.round(layer.restX) : 0,
                    y: typeof layer.restY === "number" && Number.isFinite(layer.restY) ? Math.round(layer.restY) : 0,
                    width: restW,
                    height: restH,
                    pixels: decodedRest.rgba,
                  };
                }
              }
            }
            layers.push({
              id: typeof layer.id === "string" && layer.id ? layer.id : layerId(),
              name: layerName,
              visible: layer.visible !== false,
              opacity,
              kind: "pixel",
              x: 0,
              y: 0,
              imgW: width,
              imgH: height,
              pixels: data,
              png,
              rest,
              restPng: rest ? restPng : "",
              picks: readLayerPicks(layer.picks),
            });
          }
        }
        if (layers.length === 0) {
          let data = createPixels(width, height);
          const png = typeof record.png === "string" ? record.png : "";
          if (png) {
            const decoded = await decodePng(png, width, height);
            if (!alive) return;
            if (decoded && decoded.length === width * height * 4) data = decoded;
          }
          const solo = soloLayers(data);
          solo.layers[0]!.png = png;
          layers.push(solo.layers[0]!);
        }
        if (!layers.some((layer) => layer.kind !== "image")) layers.push(makeLayer(width, height));
        const activeLayer = layers.find((layer) => layer.id === record.activeLayerId) ?? layers[0]!;
        const pixelTarget = activeLayer.kind !== "image" ? activeLayer : (layers.find((layer) => layer.kind !== "image") ?? activeLayer);
        const data = pixelTarget.pixels;
        const art = layers.filter((layer) => layer.kind !== "image");
        const extracted = record.extracted === true || art.some((layer) => usesOffCube(layer.pixels));
        const alphaUsed = record.alphaUsed === true || art.some((layer) => hasPartialAlpha(layer.pixels));
        const originName = typeof record.originName === "string" ? record.originName.trim() : "";
        const originId = typeof record.originId === "string" && record.originId ? record.originId : null;
        loaded.push({
          id: typeof record.id === "string" && record.id ? record.id : `pix-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9)}`,
          name,
          size,
          width,
          height,
          pixels: data,
          layers,
          activeLayerId: activeLayer.id,
          alphaOn: record.alphaOn !== false,
          alphaUsed,
          extracted,
          used: extracted ? collectUsedColors(compositePixelLayers(layers, width, height, null, { guides: false }), { width, height }) : [],
          color: PIXEL_DEFAULT_INDEX,
          zoom: typeof record.zoom === "number" ? clampZoom(record.zoom) : null,
          panX: typeof record.panX === "number" && Number.isFinite(record.panX) ? record.panX : 0,
          panY: typeof record.panY === "number" && Number.isFinite(record.panY) ? record.panY : 0,
          png: typeof record.png === "string" ? record.png : "",
          pngDirty: false,
          select: null,
          symmetry: symmetryAxisOf(record.symmetry),
          origin: originName || originId ? { id: originId, name: originName } : null,
          projectName: typeof record.projectName === "string" ? record.projectName.replace(/[/\\]/g, "").slice(0, 120) : "",
          picksBasis: readPickBasis(record.picksBasis),
          reduced: parseReducedPalette(record.reduced),
          reducedOn: record.reducedOn === true,
          reducedInitial: parseReducedPalette(record.reducedInitial),
        });
      }
      if (loaded.length === 0) {
        let data = createPixels(saved.size);
        if (saved.png) {
          const decoded = await decodePng(saved.png, saved.size);
          if (!alive) return;
          if (decoded && decoded.length === saved.size * saved.size * 4) data = decoded;
        }
        const extracted = usesOffCube(data);
        const alphaUsed = hasPartialAlpha(data);
        const tab = makeTab(saved.size);
        tab.name = "キャンバス1";
        const solo = soloLayers(data);
        solo.layers[0]!.png = saved.png;
        tab.layers = solo.layers;
        tab.activeLayerId = solo.activeLayerId;
        tab.pixels = data;
        tab.extracted = extracted;
        tab.used = extracted ? collectUsedColors(data, saved.size) : [];
        tab.alphaUsed = alphaUsed;
        tab.alphaOn = true;
        tab.png = saved.png;
        tab.pngDirty = false;
        loaded.push(tab);
      }
      if (!alive) return;
      active = typeof parsed?.active === "string" && loaded.some((tab) => tab.id === parsed?.active) ? parsed.active : (loaded[0]?.id ?? "");
      tabsRef.current = loaded;
      let layoutValue: unknown = parsed;
      try {
        const layoutRaw = await readKvString(PIXEL_TAB_LAYOUT_KEY, "");
        if (!alive) return;
        if (layoutRaw) {
          const extra = JSON.parse(layoutRaw) as { folders?: unknown; order?: unknown };
          if (extra && typeof extra === "object" && (Array.isArray(extra.folders) || Array.isArray(extra.order))) {
            layoutValue = { ...(parsed ?? {}), folders: extra.folders, order: extra.order };
          }
        }
      } catch {
        layoutValue = parsed;
      }
      if (!alive) return;
      const savedLayout = readPixelTabLayout(layoutValue);
      const layout = normalizePixelTabs(loaded.map((tab) => tab.id), savedLayout.folders, savedLayout.order);
      foldersRef.current = layout.folders;
      orderRef.current = layout.order;
      const first = loaded.find((tab) => tab.id === active) ?? loaded[0];
      if (!first) return;
      readyRef.current = true;
      setBackdrop(saved.backdrop);
      setReady(true);
      showTab(first);
      if (!pixelInkLoaded && !inkTouched.current) {
        const ink = parsePixelInk(saved.inkRaw);
        if (ink.color) {
          colorRef.current = ink.color;
          pixelInk.color = ink.color;
          setColorId(ink.color);
        }
        if (ink.drops.length > 0) {
          dropsRef.current = ink.drops;
          pixelInk.drops = ink.drops;
          setDrops(ink.drops);
        }
      }
      pixelInkLoaded = true;
      if (inkTouched.current) flushPixelInk();
      syncSheet();
    });
    return () => {
      alive = false;
      window.clearTimeout(saveTimer.current);
      flushLayout();
      void persistRef.current();
      flushPixelInk();
    };
  }, []);

  const colorInReduced = (color: { r: number; g: number; b: number }) =>
    (reducedRef.current?.slots ?? []).some((slot) => slot != null && slot.r === color.r && slot.g === color.g && slot.b === color.b);

  const activeColor = (): PixelColor => {
    if (toolRef.current === "eraser" || colorRef.current === "clear") return PIXEL_CLEAR;
    const raw = isRgbPick(colorRef.current) ? { r: colorRef.current.r, g: colorRef.current.g, b: colorRef.current.b, a: 255 } : (PIXEL_PALETTE[colorRef.current] ?? PIXEL_PALETTE[PIXEL_DEFAULT_INDEX]!);
    if (!reducedOnRef.current || colorInReduced(raw)) return raw;
    const nearest = nearestReducedRgb(raw, reducedRef.current?.slots ?? []);
    return nearest ? { r: nearest.r, g: nearest.g, b: nearest.b, a: 255 } : raw;
  };

  const paintColor = (): PixelColor | null => {
    const color = activeColor();
    if (reducedOnRef.current && color.a > 0 && !colorInReduced(color)) return null;
    return color;
  };

  const ellipseInk = () => {
    if (alphaEditRef.current) return { mode: "alpha" as const, alpha: alphaByte(alphaStepRef.current) };
    const color = paintColor();
    if (!color) return null;
    return { mode: "rgba" as const, color };
  };

  const previewEllipse = (x1: number, y1: number) => {
    const drag = ellipseDrag.current;
    if (!drag) return;
    const next = new Uint8ClampedArray(drag.before);
    const ink = ellipseInk();
    if (!ink) return;
    paintShape(next, spanRef.current, drag.x, drag.y, x1, y1, ink, selectionRef.current, drag.kind);
    pixelsRef.current = next;
    const tab = currentTab();
    if (tab) tab.pixels = next;
    paint();
  };

  const noteUsed = (color: PixelColor) => {
    if (!extractedRef.current || color.a <= 0) return;
    const next = rememberColor(usedRef.current, color);
    if (next.length === usedRef.current.length) return;
    usedRef.current = next;
    const tab = currentTab();
    if (tab) tab.used = next;
    setUsed(next);
  };

  const noteAlpha = () => {
    if (alphaUsedRef.current) return;
    alphaUsedRef.current = true;
    alphaOnRef.current = true;
    const tab = currentTab();
    if (tab) {
      tab.alphaUsed = true;
      tab.alphaOn = true;
    }
    setAlphaUsed(true);
    setAlphaOn(true);
  };

  const stamp = (x: number, y: number) => {
    const span = spanRef.current;
    const selected = selectionRef.current;
    const image = activeImage();
    if (image) {
      const color = toolRef.current === "eraser" || colorRef.current === "clear" ? PIXEL_CLEAR : paintColor();
      if (!color) return;
      const ink = color.a <= 0 ? PIXEL_CLEAR : { r: color.r, g: color.g, b: color.b, a: 255 };
      const brush = Math.max(1, Math.min(16, Math.round(guideSizeRef.current) || 1));
      applyPlane(image, stampGuideBrush(toPlane(image), x, y, ink, guideSizeRef.current, sizeRef.current, heightRef.current, selected));
      dirtyRef.current = unionPixelRect(
        dirtyRef.current,
        x - Math.floor((brush - 1) / 2),
        y - Math.floor((brush - 1) / 2),
        brush,
        brush,
        sizeRef.current,
        heightRef.current,
      );
      return;
    }
    if (selected && !selectionHas(selected, x, y, span)) return;
    if (alphaEditRef.current) {
      const alpha = toolRef.current === "eraser" ? 255 : alphaByte(alphaStepRef.current);
      if (writeAlpha(pixelsRef.current, spanRef.current, x, y, alpha)) {
        if (alpha < 255) noteAlpha();
        dirtyRef.current = unionPixelRect(dirtyRef.current, x, y, 1, 1, sizeRef.current, heightRef.current);
      }
      return;
    }
    const color = paintColor();
    if (!color) return;
    const before = readPixel(pixelsRef.current, span, x, y);
    if (color.a <= 0) writePixel(pixelsRef.current, spanRef.current, x, y, PIXEL_CLEAR);
    else {
      writeRgb(pixelsRef.current, spanRef.current, x, y, color);
      const afterInk = readPixel(pixelsRef.current, span, x, y);
      if (before.r !== afterInk.r || before.g !== afterInk.g || before.b !== afterInk.b || before.a !== afterInk.a) {
        strokeInkRef.current = { r: color.r, g: color.g, b: color.b, a: 255 };
      }
    }
    const after = readPixel(pixelsRef.current, span, x, y);
    if (before.r !== after.r || before.g !== after.g || before.b !== after.b || before.a !== after.a) {
      dirtyRef.current = unionPixelRect(dirtyRef.current, x, y, 1, 1, sizeRef.current, heightRef.current);
    }
    noteUsed(color);
  };

  const drawDot = (x: number, y: number) => {
    if (activeImage()) {
      stamp(x, y);
      return;
    }
    const mirroring = symmetryRef.current && (toolRef.current === "pen" || toolRef.current === "eraser");
    if (mirroring) {
      drawMirroredDot(x, y);
      return;
    }
    const before = strokeBefore.current;
    if (before && perfectRef.current && toolRef.current === "pen") {
      const dropped = commitPerfectPixel(strokePoints.current, pixelsRef.current, before, spanRef.current, { x, y }, stamp);
      if (dropped) dirtyRef.current = unionPixelRect(dirtyRef.current, dropped.x, dropped.y, 1, 1, sizeRef.current, heightRef.current);
      return;
    }
    stamp(x, y);
  };

  const drawMirroredDot = (x: number, y: number) => {
    const before = strokeBefore.current;
    const axis = symmetryRef.current;
    if (!before || !axis) {
      stamp(x, y);
      return;
    }
    const points = strokePoints.current;
    let dropped: { x: number; y: number } | null = null;
    let appended = false;
    if (perfectRef.current && toolRef.current === "pen") {
      const lengthBefore = points.length;
      dropped = notePerfectStep(points, { x, y });
      appended = points.length > lengthBefore;
      if (dropped) {
        dirtyRef.current = unionPixelRect(dirtyRef.current, dropped.x, dropped.y, 1, 1, sizeRef.current, heightRef.current);
        strokeCoverRef.current = unionPixelRect(strokeCoverRef.current, dropped.x, dropped.y, 1, 1, sizeRef.current, heightRef.current);
      }
    } else {
      const prev = points[points.length - 1];
      if (!prev || prev.x !== x || prev.y !== y) {
        points.push({ x, y });
        appended = true;
      }
    }
    const data = pixelsRef.current;
    if (data.length !== before.length) return;
    const span = spanRef.current;
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const sel = selectionRef.current;
    const contains = sel ? (px: number, py: number) => selectionHas(sel, px, py, span) : null;
    const cover = (cellX: number, cellY: number) => {
      strokeCoverRef.current = unionPixelRect(strokeCoverRef.current, cellX, cellY, 1, 1, widthNow, heightNow);
    };
    if (dropped) {
      data.set(before);
      const tab = currentTab();
      if (tab) tab.pixels = data;
      const covered = strokeCoverRef.current;
      if (covered) dirtyRef.current = unionPixelRect(dirtyRef.current, covered.x, covered.y, covered.w, covered.h, widthNow, heightNow);
      const cells = symmetricStampCells(points, axis, span, contains);
      for (const cell of cells) {
        stamp(cell.x, cell.y);
        cover(cell.x, cell.y);
      }
      symmetryCursorRef.current = symmetryCursorAfter(points, axis, span, contains);
      return;
    }
    if (!appended) return;
    const cursor = { mirror: symmetryCursorRef.current };
    const cells = symmetryStepCells({ x, y }, cursor, axis, span, contains);
    symmetryCursorRef.current = cursor.mirror;
    for (const cell of cells) {
      stamp(cell.x, cell.y);
      cover(cell.x, cell.y);
    }
  };

  const refreshUsed = () => {
    if (!extractedRef.current) return;
    const tab = currentTab();
    const span = spanRef.current;
    const flat = tab
      ? compositePixelLayers(tab.layers, sizeRef.current, heightRef.current, activeImage() ? null : { id: tab.activeLayerId, pixels: pixelsRef.current }, { guides: false })
      : pixelsRef.current;
    const colors = collectUsedColors(flat, span);
    usedRef.current = colors;
    if (tab) tab.used = colors;
    setUsed(colors);
  };

  const rememberSelection = (next: PixelSelection | null) => {
    selectionRef.current = next;
    const tab = currentTab();
    if (tab) tab.select = next;
    setSelection(next);
  };

  const applySelectDrag = (
    drag: NonNullable<(typeof selectDrag)["current"]>,
    cell: { x: number; y: number },
  ) => {
    const span = spanRef.current;
    if (drag.kind === "new") {
      drag.moved = true;
      const rect = openSelectionRect(drag.x, drag.y, cell.x, cell.y, sizeRef.current, heightRef.current);
      rememberSelection(rect ? { kind: "rect", rect } : null);
      return;
    }
    if (drag.kind === "lasso") {
      const last = drag.points[drag.points.length - 1];
      if (!last || (last.x === cell.x && last.y === cell.y)) return;
      const line = bresenham(last.x, last.y, cell.x, cell.y);
      for (let index = 1; index < line.length; index += 1) {
        const point = line[index];
        if (point) drag.points.push(point);
      }
      drag.moved = true;
      setLassoDraft(drag.points.slice());
      return;
    }
    if (drag.kind === "box") {
      const dx = cell.x - drag.x;
      const dy = cell.y - drag.y;
      if (drag.origin.kind === "rect") rememberSelection({ kind: "rect", rect: slideRect(drag.origin.rect, dx, dy, span) });
      else rememberSelection(slideLasso(drag.origin, dx, dy, span));
      return;
    }
    const dx = cell.x - drag.x;
    const dy = cell.y - drag.y;
    if (drag.plane) {
      const image = activeImage();
      if (!image) return;
      const moved = moveImageSelection(drag.plane, drag.origin, dx, dy, sizeRef.current, heightRef.current);
      applyPlane(image, moved.plane);
      rememberSelection(moved.selection);
      paint();
      return;
    }
    const preview = new Uint8ClampedArray(drag.base);
    const next = moveSelectionPixels(preview, span, drag.origin, dx, dy, alphaEditRef.current ? "alpha" : "rgba");
    pixelsRef.current = preview;
    rememberSelection(next);
    paint();
  };

  const finishSelect = (pointerId: number) => {
    const drag = selectDrag.current;
    if (!drag || drag.pointer !== pointerId) return false;
    selectDrag.current = null;
    setSelecting(false);
    if (drag.kind === "lasso") {
      setLassoDraft(null);
      const next = drag.moved ? lassoMask(drag.points, spanRef.current) : null;
      if (drag.moved || drag.before) pushHistory(drag.before, { mode: "none" });
      rememberSelection(next);
      return true;
    }
    if (drag.kind === "new" && !drag.moved) {
      rememberSelection(null);
      return true;
    }
    if (drag.kind === "pixels") {
      moveArmedRef.current = false;
      setMoveArmed(false);
      const image = drag.plane ? activeImage() : null;
      if (drag.plane && image) {
        const after = toPlane(image);
        const sameGrid = after.x === drag.plane.x && after.y === drag.plane.y && after.width === drag.plane.width && after.height === drag.plane.height && after.pixels.length === drag.plane.pixels.length;
        let changed = !sameGrid;
        if (!changed) {
          for (let index = 0; index < after.pixels.length; index += 1) {
            if (after.pixels[index] !== drag.plane.pixels[index]) {
              changed = true;
              break;
            }
          }
        }
        if (changed) {
          applyPlane(image, drag.plane);
          pushHistory(drag.origin, { mode: "layers", ids: [image.id] });
          applyPlane(image, after);
        }
        const tab = currentTab();
        if (tab) tab.pngDirty = true;
        paint();
        scheduleSave();
        return true;
      }
      const tab = currentTab();
      let changed = false;
      const before = drag.base;
      const after = pixelsRef.current;
      if (before.length === after.length) {
        for (let index = 0; index < before.length; index += 1) {
          if (before[index] !== after[index]) {
            changed = true;
            break;
          }
        }
      }
      if (changed) pushHistory(drag.origin, saveActiveBefore(before));
      if (tab) {
        tab.pixels = pixelsRef.current;
        const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
        if (layer) layer.pixels = pixelsRef.current;
        tab.select = selectionRef.current;
        tab.pngDirty = true;
      }
      if (!alphaEditRef.current) refreshUsed();
      else {
        const partial = hasPartialAlpha(pixelsRef.current);
        alphaUsedRef.current = partial;
        if (tab) tab.alphaUsed = partial;
        setAlphaUsed(partial);
      }
      scheduleSave();
      return true;
    }
    const tab = currentTab();
    if (tab) tab.select = selectionRef.current;
    return true;
  };

  const chooseColor = (pick: ColorPick) => {
    inkTouched.current = true;
    colorRef.current = pick;
    pixelInk.color = pick;
    setColorId(pick);
    schedulePixelInk();
  };

  const notePaint = (color: { r: number; g: number; b: number; a?: number }) => {
    if ((color.a ?? 255) <= 0) return;
    const pick: ColorPick = paletteIndex(color) ?? { r: color.r, g: color.g, b: color.b };
    const next = rememberUsedColor(dropsRef.current, pick);
    if (next === dropsRef.current) return;
    dropsRef.current = next;
    pixelInk.drops = next;
    setDrops(next);
    schedulePixelInk();
  };

  const sampleAt = (cell: { x: number; y: number }) => {
    const pixel = readPixel(stackView(), spanRef.current, cell.x, cell.y);
    if (alphaEditRef.current) {
      const step = nearestAlphaPercent(pixel.a);
      if (step != null) setAlphaStep(step);
      return;
    }
    const pick: ColorPick = pixel.a <= 0 ? "clear" : (paletteIndex(pixel) ?? { r: pixel.r, g: pixel.g, b: pixel.b });
    if (reducedOnRef.current && pixel.a > 0) {
      const nearest = nearestReducedRgb(pixel, reducedRef.current?.slots ?? []);
      if (!nearest) return;
      const snapped: ColorPick = paletteIndex(nearest) ?? nearest;
      chooseColor(snapped);
      return;
    }
    chooseColor(pick);
  };

  const editImageView = (mutate: (data: Uint8ClampedArray) => void) => {
    const image = activeImage();
    if (!image) return false;
    const width = sizeRef.current;
    const height = heightRef.current;
    const before = projectImagePlane(toPlane(image), width, height);
    const after = new Uint8ClampedArray(before);
    mutate(after);
    let changed = false;
    for (let index = 0; index < before.length; index += 1) {
      if (before[index] !== after[index]) {
        changed = true;
        break;
      }
    }
    if (!changed) return true;
    rememberEdit({ mode: "layers", ids: [image.id] });
    applyPlane(image, commitCanvasDiff(toPlane(image), before, after, width, height));
    paint();
    scheduleSave();
    return true;
  };

  const copyPixels = () => {
    if (reducePreviewRef.current) return;
    const selectionNow = selectionRef.current;
    const image = activeImage();
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const data = image ? projectImagePlane(toPlane(image), widthNow, heightNow) : pixelsRef.current;
    const selection = selectionNow ?? { kind: "rect" as const, rect: { x: 0, y: 0, w: widthNow, h: heightNow } };
    const next = copyPixelSelection(data, spanRef.current, selection);
    if (!next) return;
    pixelClipboard.clip = next;
    setClip(next);
  };

  const cutPixels = () => {
    if (reducePreviewRef.current) return;
    if (denyHidden()) return;
    const selectionNow = selectionRef.current;
    if (!selectionNow) return;
    const image = activeImage();
    const source = image ? projectImagePlane(toPlane(image), sizeRef.current, heightRef.current) : pixelsRef.current;
    const next = copyPixelSelection(source, spanRef.current, selectionNow);
    if (!next) return;
    pixelClipboard.clip = next;
    setClip(next);
    clearTargetsSelection(selectionNow);
  };

  const pasteHome = (nextClip: PixelClip) => {
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const rawX = typeof nextClip.x === "number" ? nextClip.x : Math.round((widthNow - nextClip.w) / 2);
    const rawY = typeof nextClip.y === "number" ? nextClip.y : Math.round((heightNow - nextClip.h) / 2);
    return {
      x: Math.max(-nextClip.w + 1, Math.min(widthNow - 1, rawX)),
      y: Math.max(-nextClip.h + 1, Math.min(heightNow - 1, rawY)),
    };
  };

  const beginPaste = () => {
    if (reducePreviewRef.current) return;
    if (floatMoveRef.current || pasteRef.current || warpRef.current || canvasRef.current || trimRef.current) return;
    if (denyHidden()) return;
    const nextClip = pixelClipboard.clip;
    if (!nextClip) return;
    const next = pasteHome(nextClip);
    pasteRef.current = next;
    setPaste(next);
  };

  const cancelPaste = () => {
    pasteDrag.current = null;
    pasteRef.current = null;
    setPaste(null);
  };

  const endFloat = () => {
    floatDrag.current = null;
    floatMoveRef.current = null;
    setFloatMove(null);
  };

  const beginFloat = (mode: "menu" | "tool") => {
    if (reducePreviewRef.current) return;
    if (floatMoveRef.current || pasteRef.current || warpRef.current || trimRef.current || canvasRef.current) return;
    const selectionNow = selectionRef.current;
    if (!selectionNow) return;
    if (denyHidden()) return;
    const tab = currentTab();
    const layer = tab?.layers.find((entry) => entry.id === tab.activeLayerId);
    if (!tab || !layer) return;
    const image = layer.kind === "image";
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const base = image ? projectImagePlane(toPlane(layer), widthNow, heightNow) : new Uint8ClampedArray(pixelsRef.current);
    const clip = copyPixelSelection(base, spanRef.current, selectionNow);
    const beforeSelect = clonePixelSelection(selectionNow);
    if (!clip || !beforeSelect) return;
    moveArmedRef.current = false;
    setMoveArmed(false);
    const peers: FloatPeer[] = [];
    for (const other of editTargets()) {
      if (other.id === layer.id) continue;
      const otherImage = other.kind === "image";
      const otherBase = otherImage ? projectImagePlane(toPlane(other), widthNow, heightNow) : new Uint8ClampedArray(other.pixels);
      const otherClip = copyPixelSelection(otherBase, spanRef.current, selectionNow);
      if (!otherClip) continue;
      peers.push({ id: other.id, base: otherBase, clip: otherClip, image: otherImage, rest: otherImage ? null : cloneRest(other.rest) });
    }
    const next: FloatLive = { mode, layerId: layer.id, base, beforeSelect, clip, x: clip.x ?? 0, y: clip.y ?? 0, image, peers };
    floatMoveRef.current = next;
    setFloatMove(next);
    paint();
  };

  const commitFloatPeers = (float: FloatLive) => {
    const tab = currentTab();
    if (!tab || float.peers.length === 0) return false;
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    let wrote = false;
    for (const peer of float.peers) {
      const other = tab.layers.find((entry) => entry.id === peer.id);
      if (!other || other.id === float.layerId) continue;
      if (peer.image && other.kind === "image") {
        const after = new Uint8ClampedArray(peer.base);
        clearSelection(after, spanRef.current, float.beforeSelect, "rgba");
        stampPixelClip(after, spanRef.current, peer.clip, float.x, float.y);
        if (!buffersDiffer(peer.base, after)) continue;
        applyPlane(other, commitCanvasDiff(toPlane(other), peer.base, after, widthNow, heightNow));
        wrote = true;
        continue;
      }
      if (other.kind === "image") continue;
      const placed = commitFloatMove(peer.base, peer.rest, widthNow, heightNow, float.beforeSelect, peer.clip, float.x, float.y);
      other.pixels = placed.pixels;
      other.rest = placed.rest;
      other.restPng = "";
      other.png = "";
      wrote = true;
    }
    if (wrote) tab.pngDirty = true;
    return wrote;
  };

  const confirmFloat = () => {
    const float = floatMoveRef.current;
    if (!float) return;
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const span = spanRef.current;
    const dx = float.x - (float.clip.x ?? 0);
    const dy = float.y - (float.clip.y ?? 0);
    const nextSelect = shiftPixelSelection(float.beforeSelect, dx, dy, span, span);
    const moved = dx !== 0 || dy !== 0;
    const tab = currentTab();
    const layer = tab?.layers.find((entry) => entry.id === float.layerId);
    if (!tab || !layer) {
      endFloat();
      return;
    }
    if (float.image) {
      if (layer.kind !== "image") {
        endFloat();
        return;
      }
      const plane = toPlane(layer);
      const aligned = plane.x === 0 && plane.y === 0 && plane.width === widthNow && plane.height === heightNow;
      const placed = commitFloatMove(float.base, aligned ? null : plane, widthNow, heightNow, float.beforeSelect, float.clip, float.x, float.y);
      const nextPlane = placed.rest ?? { x: 0, y: 0, width: widthNow, height: heightNow, pixels: placed.pixels };
      let changed = nextPlane.x !== plane.x || nextPlane.y !== plane.y || nextPlane.width !== plane.width || nextPlane.height !== plane.height || nextPlane.pixels.length !== plane.pixels.length;
      if (!changed) {
        for (let index = 0; index < nextPlane.pixels.length; index += 1) {
          if (nextPlane.pixels[index] !== plane.pixels[index]) {
            changed = true;
            break;
          }
        }
      }
      if (changed || moved) pushHistory(float.beforeSelect, saveIds([...(changed ? [float.layerId] : []), ...float.peers.map((peer) => peer.id)]));
      if (changed) applyPlane(layer, nextPlane);
      const peersWrote = changed || moved ? commitFloatPeers(float) : false;
      rememberSelection(nextSelect);
      endFloat();
      paint();
      if (changed || peersWrote) scheduleSave();
      return;
    }
    if (layer.kind === "image") {
      endFloat();
      return;
    }
    const placed = commitFloatMove(float.base, layer.rest, widthNow, heightNow, float.beforeSelect, float.clip, float.x, float.y);
    let changed = placed.pixels.length !== float.base.length;
    if (!changed) {
      for (let index = 0; index < placed.pixels.length; index += 1) {
        if (placed.pixels[index] !== float.base[index]) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) {
      const beforeRest = layer.rest;
      const afterRest = placed.rest;
      if (Boolean(beforeRest) !== Boolean(afterRest)) changed = true;
      else if (beforeRest && afterRest && (beforeRest.x !== afterRest.x || beforeRest.y !== afterRest.y || beforeRest.width !== afterRest.width || beforeRest.height !== afterRest.height || beforeRest.pixels.length !== afterRest.pixels.length)) changed = true;
      else if (beforeRest && afterRest) {
        for (let index = 0; index < afterRest.pixels.length; index += 1) {
          if (afterRest.pixels[index] !== beforeRest.pixels[index]) {
            changed = true;
            break;
          }
        }
      }
    }
    if (changed || moved) pushHistory(float.beforeSelect, saveIds([...(changed ? [float.layerId] : []), ...float.peers.map((peer) => peer.id)]));
    if (changed) {
      layer.pixels = placed.pixels;
      layer.rest = placed.rest;
      layer.restPng = "";
      layer.png = "";
      if (tab.activeLayerId === layer.id) {
        pixelsRef.current = placed.pixels;
        tab.pixels = placed.pixels;
      }
      tab.pngDirty = true;
    }
    const peersWrote = changed || moved ? commitFloatPeers(float) : false;
    rememberSelection(nextSelect);
    endFloat();
    const partial = tab.layers.some((entry) => hasPartialAlpha(entry.kind !== "image" && entry.id === tab.activeLayerId ? pixelsRef.current : entry.pixels));
    alphaUsedRef.current = partial;
    tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    if (changed || peersWrote) scheduleSave();
  };
  const confirmFloatRef = useRef(confirmFloat);
  confirmFloatRef.current = confirmFloat;

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const float = floatMoveRef.current;
      if (!float || float.mode !== "tool" || event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".pixel-frame") || target.closest(".pixel-select-menu")) return;
      const control = target.closest("button, input, select, textarea, a");
      if (!(control instanceof Element)) return;
      if (!control.closest(".pixel-pane, .pixel-select-kinds, .pixel-tab-menu, .pixel-layer-menu, .pixel-opacity-pop")) return;
      if (control.getAttribute("data-pixel-tool") === "move") return;
      confirmFloatRef.current();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, []);

  useEffect(() => {
    const down = (event: PointerEvent) => warpOutsideDownRef.current(event);
    const move = (event: PointerEvent) => {
      if (!warpDrag.current || warpDrag.current.pointer !== event.pointerId) return;
      moveWarpRef.current(event);
    };
    const up = (event: PointerEvent) => {
      if (!warpDrag.current || warpDrag.current.pointer !== event.pointerId) return;
      if (event.target === viewRef.current) return;
      warpDrag.current = null;
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);

  const cancelFloat = () => {
    const float = floatMoveRef.current;
    if (!float) return;
    rememberSelection(float.beforeSelect);
    endFloat();
    paint();
  };

  const grabFloat = (pointerId: number, clientX: number, clientY: number) => {
    const float = floatMoveRef.current;
    const canvas = viewRef.current;
    if (!float || !canvas) return false;
    const open = cellAtOpen(clientX, clientY, canvas, sizeRef.current, heightRef.current);
    if (!open || !clipHas(float.clip, float.x, float.y, open.x, open.y)) return false;
    try {
      canvas.setPointerCapture(pointerId);
    } catch {
      /* the drag still ends on pointerup */
    }
    floatDrag.current = { pointer: pointerId, x: open.x, y: open.y, ox: float.x, oy: float.y };
    return true;
  };

  const placeFloat = (x: number, y: number) => {
    const float = floatMoveRef.current;
    if (!float || (float.x === x && float.y === y)) return;
    const next = { ...float, x, y };
    floatMoveRef.current = next;
    setFloatMove(next);
    paint();
  };

  const confirmPaste = () => {
    const float = pasteRef.current;
    const nextClip = pixelClipboard.clip;
    if (!float || !nextClip) return;
    if (denyHidden()) return;
    if (activeImage()) {
      editImageView((data) => {
        const before = new Uint8ClampedArray(data);
        stampPixelClip(data, spanRef.current, nextClip, float.x, float.y);
        if (reducedOnRef.current) constrainChangedRgb(data, before, reducedRef.current?.slots ?? []);
      });
      pasteDrag.current = null;
      pasteRef.current = null;
      setPaste(null);
      return;
    }
    pasteDrag.current = null;
    const span = spanRef.current;
    const before = new Uint8ClampedArray(pixelsRef.current);
    const beforeSelect = clonePixelSelection(selectionRef.current);
    const next = new Uint8ClampedArray(before);
    stampPixelClip(next, span, nextClip, float.x, float.y);
    if (reducedOnRef.current) constrainChangedRgb(next, before, reducedRef.current?.slots ?? []);
    let changed = false;
    for (let index = 0; index < next.length; index += 1) {
      if (next[index] !== before[index]) {
        changed = true;
        break;
      }
    }
    pasteRef.current = null;
    setPaste(null);
    if (!changed) return;
    pixelsRef.current = next;
    const tab = currentTab();
    if (tab) {
      tab.pixels = next;
      const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
      if (layer) layer.pixels = next;
      tab.pngDirty = true;
    }
    pushHistory(beforeSelect, saveActiveBefore(before));
    const partial = hasPartialAlpha(next);
    alphaUsedRef.current = partial;
    if (tab) tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    scheduleSave();
  };

  const beginWarpPointer = (clientX: number, clientY: number, pointerId: number) => {
    const canvas = viewRef.current;
    const current = warpRef.current;
    if (!canvas || !current || current.tabId !== activeIdRef.current) return false;
    if (!readyRef.current || panDrag.current) return false;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    const point = pointAtOpen(clientX, clientY, canvas, sizeRef.current, heightRef.current);
    if (!point) return false;
    const kind = warpHandleAtPoint(point, (10 / rect.width) * sizeRef.current, (26 / rect.width) * sizeRef.current, current.clip, current);
    if (!kind) return false;
    try {
      canvas.setPointerCapture(pointerId);
    } catch {
      /* the window listener keeps the drag alive */
    }
    warpDrag.current = {
      pointer: pointerId,
      kind,
      cx: current.cx,
      cy: current.cy,
      scaleX: current.scaleX,
      scaleY: current.scaleY,
      degrees: current.degrees,
      startX: point.x,
      startY: point.y,
      lock: current.lock,
    };
    return true;
  };
  beginWarpPointerRef.current = beginWarpPointer;
  warpOutsideDownRef.current = (event) => {
    const current = warpRef.current;
    if (!current || current.tabId !== activeIdRef.current || event.button !== 0) return;
    const canvas = viewRef.current;
    const guide = warpGuideRef.current;
    if (!canvas || !guide || event.target === canvas) return;
    const bounds = guide.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientY < bounds.top || event.clientX > bounds.right || event.clientY > bounds.bottom) return;
    const raw = event.target;
    const target = raw instanceof Element ? raw : raw instanceof Node ? raw.parentElement : null;
    if (target?.closest("button, a, label, input, textarea, select, .pixel-select-menu, .pixel-warp, .pixel-dock, [role='dialog'], .canvas-flip-overlay")) return;
    if (!beginWarpPointerRef.current(event.clientX, event.clientY, event.pointerId)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const snapshotPenLive = (approach: boolean) => {
    const tab = currentTab();
    const image = activeImage();
    if (image) {
      return {
        image: true,
        approach,
        before: new Uint8ClampedArray(image.pixels),
        x: image.x,
        y: image.y,
        imgW: image.imgW,
        imgH: image.imgH,
        layerId: image.id,
      };
    }
    return {
      image: false,
      approach,
      before: new Uint8ClampedArray(pixelsRef.current),
      x: 0,
      y: 0,
      imgW: 0,
      imgH: 0,
      layerId: tab?.activeLayerId ?? "",
    };
  };

  const pushPixelChange = (id: string, before: Uint8ClampedArray, after: Uint8ClampedArray): boolean => {
    if (!id) return false;
    if (before.length !== after.length || (before.length & 3) !== 0) {
      pushHistory(selectionRef.current, { mode: "layers", ids: [id], before: new Map([[id, { pixels: before }]]) });
      return true;
    }
    const count = countChangedPixels(before, after);
    if (count == null) {
      pushHistory(selectionRef.current, { mode: "layers", ids: [id], before: new Map([[id, { pixels: before }]]) });
      return true;
    }
    if (count === 0) return false;
    if (historyPixelDiffPrefersFull(count, after.length)) {
      pushHistory(selectionRef.current, { mode: "layers", ids: [id], before: new Map([[id, { pixels: before }]]) });
      return true;
    }
    const diff = historyPixelDiff(id, before, after);
    if (!diff) {
      pushHistory(selectionRef.current, { mode: "layers", ids: [id], before: new Map([[id, { pixels: before }]]) });
      return true;
    }
    pushHistory(selectionRef.current, { mode: "none" }, undefined, undefined, [diff]);
    return true;
  };

  const commitPixelEdits = (log: PixelEditLog) => {
    if (log.count === 0) return;
    const after = pixelsRef.current;
    const id = currentTab()?.activeLayerId ?? "";
    if (!id || historyPixelDiffPrefersFull(log.count, after.length)) {
      const before = new Uint8ClampedArray(after);
      if (!applyPixelEditLog(before, log, "before")) return;
      if (!id) {
        pushHistory(selectionRef.current, { mode: "all", beforeActive: before });
        return;
      }
      pushHistory(selectionRef.current, { mode: "layers", ids: [id], before: new Map([[id, { pixels: before }]]) });
      return;
    }
    const diff = historyPixelDiffFromLog(id, log);
    if (!diff) return;
    pushHistory(selectionRef.current, { mode: "none" }, undefined, undefined, [diff]);
  };

  const commitStrokeHistory = (): boolean => {
    const live = penLiveRef.current;
    penLiveRef.current = null;
    drawingRef.current = false;
    strokeBefore.current = null;
    strokePoints.current = [];
    symmetryCursorRef.current = null;
    strokeCoverRef.current = null;
    lastRef.current = null;
    if (!live || !live.layerId) return false;
    const image = activeImage();
    if (live.image) {
      if (!image || image.id !== live.layerId) return false;
      const geometryChanged =
        image.x !== live.x ||
        image.y !== live.y ||
        image.imgW !== live.imgW ||
        image.imgH !== live.imgH ||
        image.pixels.length !== live.before.length;
      if (geometryChanged) {
        const drawn = { pixels: image.pixels, x: image.x, y: image.y, imgW: image.imgW, imgH: image.imgH };
        image.pixels = live.before;
        image.x = live.x;
        image.y = live.y;
        image.imgW = live.imgW;
        image.imgH = live.imgH;
        pushHistory(selectionRef.current, { mode: "layers", ids: [image.id] });
        image.pixels = drawn.pixels;
        image.x = drawn.x;
        image.y = drawn.y;
        image.imgW = drawn.imgW;
        image.imgH = drawn.imgH;
        return true;
      }
      return pushPixelChange(image.id, live.before, image.pixels);
    }
    return pushPixelChange(live.layerId, live.before, pixelsRef.current);
  };

  const beginPenApproach = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!tipDown(event) || (toolRef.current !== "pen" && toolRef.current !== "eraser")) return;
    if (pickModeRef.current || reducePreviewRef.current) return;
    if (!readyRef.current || askRef.current || panDrag.current) return;
    if (pasteRef.current || warpRef.current || trimRef.current || canvasRef.current || floatMoveRef.current) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest("button, a, input, textarea, select, canvas, [role='dialog']")) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* the move still ends on pointerup */
    }
    penApproachRef.current = { pointer: event.pointerId, started: false, blocked: false };
    watchPointer(event.pointerId);
  };

  const movePenApproach = (event: { pointerId: number; clientX: number; clientY: number; nativeEvent?: PointerEvent; getCoalescedEvents?: () => PointerEvent[] }) => {
    const approach = penApproachRef.current;
    if (!approach || approach.pointer !== event.pointerId || approach.blocked) return;
    const canvas = viewRef.current;
    if (!canvas) return;
    const native = event.nativeEvent ?? event;
    const samples = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
    const points = samples.length > 0 ? samples : [native];
    let changed = false;
    for (const point of points) {
      const cell = cellAt(point.clientX, point.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell) continue;
      if (!approach.started) {
        if (denyHidden()) {
          approach.blocked = true;
          return;
        }
        approach.started = true;
        drawingRef.current = true;
        lastRef.current = cell;
        strokePoints.current = [];
        symmetryCursorRef.current = null;
        strokeCoverRef.current = null;
        penLiveRef.current = snapshotPenLive(true);
        const mirroring = Boolean(symmetryRef.current) && (toolRef.current === "pen" || toolRef.current === "eraser");
        strokeBefore.current =
          (mirroring || (perfectRef.current && toolRef.current === "pen")) && penLiveRef.current ? penLiveRef.current.before : null;
        dropRedo();
        drawDot(cell.x, cell.y);
        changed = true;
        continue;
      }
      const last = lastRef.current ?? cell;
      for (const step of bresenham(last.x, last.y, cell.x, cell.y)) drawDot(step.x, step.y);
      lastRef.current = cell;
      changed = true;
    }
    if (changed) paintTouched();
  };

  const endPenApproach = (event: { pointerId: number }) => {
    const approach = penApproachRef.current;
    if (!approach || approach.pointer !== event.pointerId) return;
    penApproachRef.current = null;
    if (!approach.started) {
      penLiveRef.current = null;
      return;
    }
    endStroke();
  };

  const beginOutsideGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!tipDown(event)) return;
    if (pickModeRef.current || reducePreviewRef.current) return;
    if (!readyRef.current || askRef.current || panDrag.current) return;
    if (pasteRef.current || warpRef.current || trimRef.current || canvasRef.current || floatMoveRef.current) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest("button, a, input, textarea, select, canvas, [role='dialog']")) return;
    const tool = toolRef.current;
    const shape = tool === "line" || tool === "ellipse" || tool === "ellipseFill" || tool === "rect" || tool === "rectFill" ? tool : null;
    if (tool !== "select" && tool !== "symmetry" && !shape) return;
    const canvas = viewRef.current;
    if (!canvas) return;
    const cell = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
    if (!cell) return;
    if (activeImage() && tool !== "select") {
      notify("画像レイヤーでは、ペン・消しゴム・移動・範囲の移動が使えます。通常レイヤーには描きません。");
      return;
    }
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* the move still ends on pointerup */
    }
    if (tool === "select") {
      const current = selectionRef.current;
      if (selectKindRef.current === "wand" || selectKindRef.current === "color") {
        if (current) rememberSelection(null);
        return;
      }
      if (selectKindRef.current === "lasso") {
        selectDrag.current = { kind: "lasso", points: [{ x: cell.x, y: cell.y }], before: clonePixelSelection(current), moved: false, pointer: event.pointerId };
        setSelecting(true);
        if (current) rememberSelection(null);
        setLassoDraft([{ x: cell.x, y: cell.y }]);
        watchPointer(event.pointerId);
        return;
      }
      selectDrag.current = { kind: "new", x: cell.x, y: cell.y, moved: false, pointer: event.pointerId };
      setSelecting(true);
      watchPointer(event.pointerId);
      return;
    }
    if (tool === "symmetry") {
      symmetryDrag.current = { x: cell.x, y: cell.y, pointer: event.pointerId, moved: false };
      setSymmetryDraft(null);
      watchPointer(event.pointerId);
      return;
    }
    if (!shape || denyHidden() || (!alphaEditRef.current && !paintColor())) return;
    ellipseDrag.current = { x: cell.x, y: cell.y, pointer: event.pointerId, before: new Uint8ClampedArray(pixelsRef.current), kind: shape };
    previewEllipse(cell.x, cell.y);
    watchPointer(event.pointerId);
  };

  const moveOutsideGesture = (event: { pointerId: number; clientX: number; clientY: number }) => {
    const canvas = viewRef.current;
    if (!canvas) return;
    const symmetryDragNow = symmetryDrag.current;
    if (symmetryDragNow && symmetryDragNow.pointer === event.pointerId) {
      const cell = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell || (cell.x === symmetryDragNow.x && cell.y === symmetryDragNow.y)) return;
      symmetryDragNow.moved = true;
      setSymmetryDraft({ x0: symmetryDragNow.x, y0: symmetryDragNow.y, x1: cell.x, y1: cell.y });
      return;
    }
    const ellipse = ellipseDrag.current;
    if (ellipse && ellipse.pointer === event.pointerId) {
      const cell = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell) return;
      previewEllipse(cell.x, cell.y);
      return;
    }
    const drag = selectDrag.current;
    if (drag && drag.pointer === event.pointerId && (drag.kind === "new" || drag.kind === "lasso")) {
      const cell = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell) return;
      applySelectDrag(drag, cell);
    }
  };

  const endOutsideGesture = (event: { pointerId: number; clientX: number; clientY: number }) => {
    if (finishSymmetry(event.pointerId, event.clientX, event.clientY)) return;
    if (finishEllipse(event.pointerId, event.clientX, event.clientY)) return;
    if (finishSelect(event.pointerId)) return;
  };

  const watchPointer = (pointerId: number) => {
    pointerWatchRef.current?.();
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      event.preventDefault();
      event.stopPropagation();
      movePenApproach(event);
      moveOutsideGesture(event);
    };
    let end: (event: PointerEvent) => void = () => undefined;
    const stop = () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", end, true);
      window.removeEventListener("pointercancel", end, true);
      if (pointerWatchRef.current === stop) pointerWatchRef.current = null;
    };
    end = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      event.preventDefault();
      event.stopPropagation();
      stop();
      endPenApproach(event);
      endOutsideGesture(event);
    };
    pointerWatchRef.current = stop;
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (pickModeRef.current) {
      if (event.button === 1) return;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (reducePreviewRef.current) {
      if (event.button === 1) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (renameIdRef.current || tabRenameIdRef.current || folderRenameIdRef.current) return;
    if (event.button === 1) {
      event.preventDefault();
      return;
    }
    if ((toolRef.current === "hand" || handHoldRef.current) && tipDown(event)) {
      event.preventDefault();
      event.stopPropagation();
      beginPan(event);
      return;
    }
    const editing = pasteRef.current != null || floatMoveRef.current?.mode === "menu" || (warpRef.current != null && warpRef.current.tabId === activeIdRef.current) || (trimRef.current != null && trimRef.current.tabId === activeIdRef.current);
    if (editing && event.button !== 0) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (floatMoveRef.current && event.button === 0) {
      event.preventDefault();
      event.stopPropagation();
      grabFloat(event.pointerId, event.clientX, event.clientY);
      return;
    }
    if (warpRef.current && warpRef.current.tabId === activeIdRef.current && event.button === 0) {
      event.preventDefault();
      event.stopPropagation();
      beginWarpPointer(event.clientX, event.clientY, event.pointerId);
      return;
    }
    const blocked = (canvasRef.current && canvasRef.current.tabId === activeIdRef.current) || (trimRef.current && trimRef.current.tabId === activeIdRef.current);
    if (blocked && (event.button === 0 || event.button === 2)) {
      event.preventDefault();
      return;
    }
    if (pasteRef.current && pixelClipboard.clip && event.button === 0) {
      event.preventDefault();
      event.stopPropagation();
      if (!readyRef.current || panDrag.current) return;
      const canvas = viewRef.current;
      if (!canvas) return;
      const open = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!open || !clipHas(pixelClipboard.clip, pasteRef.current.x, pasteRef.current.y, open.x, open.y)) return;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* the move still ends on pointerup */
      }
      pasteDrag.current = { pointer: event.pointerId, x: open.x, y: open.y, ox: pasteRef.current.x, oy: pasteRef.current.y };
      return;
    }
    if (event.button === 2) {
      event.preventDefault();
      event.stopPropagation();
      if (!readyRef.current || panDrag.current) return;
      const canvas = viewRef.current;
      if (!canvas) return;
      const cell = cellAt(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell) return;
      sampleAt(cell);
      return;
    }
    if (event.button !== 0 || !readyRef.current || panDrag.current) return;
    event.preventDefault();
    event.stopPropagation();
    const canvas = viewRef.current;
    if (!canvas) return;
    const cell = cellAt(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
    if (!cell) return;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      /* the stroke still ends on pointerup */
    }
    if (toolRef.current === "dropper") {
      sampleAt(cell);
      return;
    }
    if (toolRef.current === "move") {
      if (selectionRef.current) {
        if (!floatMoveRef.current) beginFloat("tool");
        grabFloat(event.pointerId, event.clientX, event.clientY);
        return;
      }
      if (denyHidden()) return;
      const tab = currentTab();
      const layer = tab?.layers.find((entry) => entry.id === tab.activeLayerId);
      if (!tab || !layer) return;
      if (layer.kind === "image") {
        moveRef.current = { pointer: event.pointerId, layerId: layer.id, kind: "image", x: cell.x, y: cell.y, dx: 0, dy: 0, plane: null, peers: movePeers(layer.id) };
      } else {
        moveRef.current = {
          pointer: event.pointerId,
          layerId: layer.id,
          kind: "pixel",
          x: cell.x,
          y: cell.y,
          dx: 0,
          dy: 0,
          plane: pixelLayerPlane(pixelsRef.current, sizeRef.current, heightRef.current, layer.rest),
          peers: movePeers(layer.id),
        };
      }
      setLayerMoving(true);
      return;
    }
    if (toolRef.current === "stamp") {
      if (denyHidden()) return;
      paintStampGhost(cell);
      placeChosenStamp(cell.x, cell.y);
      return;
    }
    const imageNow = activeImage();
    if (imageNow && toolRef.current !== "pen" && toolRef.current !== "eraser" && toolRef.current !== "select") {
      notify("画像レイヤーでは、ペン・消しゴム・移動・範囲の移動が使えます。通常レイヤーには描きません。");
      return;
    }
    const movingPixels = toolRef.current === "select" && moveArmedRef.current && selectionRef.current != null && selectionHas(selectionRef.current, cell.x, cell.y, spanRef.current);
    if ((toolRef.current !== "select" && toolRef.current !== "symmetry") || movingPixels) {
      if (denyHidden()) return;
    }
    if (toolRef.current === "select") {
      const current = selectionRef.current;
      const inside = current ? selectionHas(current, cell.x, cell.y, spanRef.current) : false;
      if (inside && current && moveArmedRef.current) {
        const image = activeImage();
        selectDrag.current = {
          kind: "pixels",
          x: cell.x,
          y: cell.y,
          origin: clonePixelSelection(current) ?? current,
          base: image ? new Uint8ClampedArray(0) : new Uint8ClampedArray(pixelsRef.current),
          plane: image ? { x: image.x, y: image.y, width: image.imgW, height: image.imgH, pixels: new Uint8ClampedArray(image.pixels) } : undefined,
          pointer: event.pointerId,
        };
        return;
      }
      if (selectKindRef.current === "wand") {
        const image = activeImage();
        const source = image ? projectImagePlane(toPlane(image), sizeRef.current, heightRef.current) : pixelsRef.current;
        const next = magicWandMask(source, spanRef.current, cell.x, cell.y);
        if (!next) return;
        pushHistory(clonePixelSelection(current), { mode: "none" });
        rememberSelection(next);
        return;
      }
      if (selectKindRef.current === "color") {
        const before = clonePixelSelection(current);
        const next = colorSelectMask(selectionSource(), spanRef.current, cell.x, cell.y);
        pushHistory(before, { mode: "none" });
        rememberSelection(next);
        return;
      }
      if (inside && current) {
        selectDrag.current = { kind: "box", x: cell.x, y: cell.y, origin: clonePixelSelection(current) ?? current, pointer: event.pointerId };
        return;
      }
      if (selectKindRef.current === "lasso") {
        selectDrag.current = { kind: "lasso", points: [{ x: cell.x, y: cell.y }], before: clonePixelSelection(current), moved: false, pointer: event.pointerId };
        setSelecting(true);
        if (current) rememberSelection(null);
        setLassoDraft([{ x: cell.x, y: cell.y }]);
        return;
      }
      selectDrag.current = { kind: "new", x: cell.x, y: cell.y, moved: false, pointer: event.pointerId };
      setSelecting(true);
      return;
    }
    if (toolRef.current === "grad") {
      gradDrag.current = { x: cell.x, y: cell.y, x1: cell.x, y1: cell.y, pointer: event.pointerId };
      setGradLine({ x0: cell.x, y0: cell.y, x1: cell.x, y1: cell.y });
      return;
    }
    const shape = toolRef.current === "line" || toolRef.current === "ellipse" || toolRef.current === "ellipseFill" || toolRef.current === "rect" || toolRef.current === "rectFill" ? toolRef.current : null;
    if (shape) {
      if (!alphaEditRef.current && !paintColor()) return;
      ellipseDrag.current = { x: cell.x, y: cell.y, pointer: event.pointerId, before: new Uint8ClampedArray(pixelsRef.current), kind: shape };
      previewEllipse(cell.x, cell.y);
      return;
    }
    if (toolRef.current === "symmetry") {
      symmetryDrag.current = { x: cell.x, y: cell.y, pointer: event.pointerId, moved: false };
      setSymmetryDraft(null);
      return;
    }
    if (toolRef.current === "fill") {
      const log = createPixelEditLog();
      let painted = 0;
      if (alphaEditRef.current) {
        painted = floodAlpha(pixelsRef.current, spanRef.current, cell.x, cell.y, alphaByte(alphaStepRef.current), selectionRef.current, log);
        if (painted > 0) noteAlpha();
      } else {
        const color = paintColor();
        if (!color) return;
        painted = floodRgb(pixelsRef.current, spanRef.current, cell.x, cell.y, color, selectionRef.current, log);
        if (painted > 0) {
          noteUsed(color);
          notePaint(color);
        }
      }
      if (painted > 0) commitPixelEdits(log);
      paint();
      scheduleSave();
      return;
    }
    if (toolRef.current === "replace") {
      const color = paintColor();
      if (!color || color.a <= 0) return;
      const log = createPixelEditLog();
      const painted = replaceRgb(pixelsRef.current, spanRef.current, cell.x, cell.y, color, selectionRef.current, log);
      if (painted <= 0) return;
      commitPixelEdits(log);
      noteUsed(color);
      notePaint(color);
      const tab = currentTab();
      if (tab) tab.pngDirty = true;
      paint();
      scheduleSave();
      return;
    }
    drawingRef.current = true;
    lastRef.current = cell;
    strokePoints.current = [];
    symmetryCursorRef.current = null;
    strokeCoverRef.current = null;
    strokeInkRef.current = null;
    penLiveRef.current = snapshotPenLive(false);
    const mirroring = Boolean(symmetryRef.current) && (toolRef.current === "pen" || toolRef.current === "eraser");
    strokeBefore.current =
      (mirroring || (perfectRef.current && toolRef.current === "pen")) && penLiveRef.current ? penLiveRef.current.before : null;
    dropRedo();
    drawDot(cell.x, cell.y);
    paintTouched();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (reducePreviewRef.current) return;
    if (toolRef.current === "stamp") {
      const hoverCanvas = viewRef.current;
      const hover = hoverCanvas ? cellAt(event.clientX, event.clientY, hoverCanvas, sizeRef.current, heightRef.current) : null;
      const previous = stampHoverRef.current;
      if (!hover || !previous || previous.x !== hover.x || previous.y !== hover.y) paintStampGhost(hover);
    }
    const moving = moveRef.current;
    if (moving && moving.pointer === event.pointerId) {
      const canvas = viewRef.current;
      if (!canvas) return;
      const open = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!open) return;
      const dx = open.x - moving.x;
      const dy = open.y - moving.y;
      if (dx === moving.dx && dy === moving.dy) return;
      moving.dx = dx;
      moving.dy = dy;
      paint();
      return;
    }
    const floating = pasteDrag.current;
    if (floating && floating.pointer === event.pointerId) {
      const canvas = viewRef.current;
      if (!canvas || !pasteRef.current) return;
      const open = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!open) return;
      const next = { x: floating.ox + open.x - floating.x, y: floating.oy + open.y - floating.y };
      pasteRef.current = next;
      setPaste(next);
      return;
    }
    const lifting = floatDrag.current;
    if (lifting && lifting.pointer === event.pointerId) {
      const canvas = viewRef.current;
      if (!canvas || !floatMoveRef.current) return;
      const open = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!open) return;
      placeFloat(lifting.ox + open.x - lifting.x, lifting.oy + open.y - lifting.y);
      return;
    }
    const symmetryDragNow = symmetryDrag.current;
    if (symmetryDragNow && symmetryDragNow.pointer === event.pointerId) {
      const canvas = viewRef.current;
      if (!canvas) return;
      const cell = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell || (cell.x === symmetryDragNow.x && cell.y === symmetryDragNow.y)) return;
      symmetryDragNow.moved = true;
      setSymmetryDraft({ x0: symmetryDragNow.x, y0: symmetryDragNow.y, x1: cell.x, y1: cell.y });
      return;
    }
    const ellipse = ellipseDrag.current;
    if (ellipse && ellipse.pointer === event.pointerId) {
      const canvas = viewRef.current;
      if (!canvas) return;
      const cell = cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell) return;
      previewEllipse(cell.x, cell.y);
      return;
    }
    const grad = gradDrag.current;
    if (grad && grad.pointer === event.pointerId) {
      const canvas = viewRef.current;
      if (!canvas) return;
      const cell = cellAt(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell || (cell.x === grad.x1 && cell.y === grad.y1)) return;
      grad.x1 = cell.x;
      grad.y1 = cell.y;
      setGradLine({ x0: grad.x, y0: grad.y, x1: cell.x, y1: cell.y });
      return;
    }
    const drag = selectDrag.current;
    if (drag && drag.pointer === event.pointerId) {
      const canvas = viewRef.current;
      if (!canvas) return;
      const cell = drag.kind === "new" || drag.kind === "lasso"
        ? cellAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current)
        : cellAt(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell) return;
      applySelectDrag(drag, cell);
      return;
    }
    if (!drawingRef.current || panDrag.current) return;
    const canvas = viewRef.current;
    if (!canvas) return;
    const native = event.nativeEvent;
    const samples = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
    const points = samples.length > 0 ? samples : [native];
    let changed = false;
    for (const point of points) {
      const cell = cellAt(point.clientX, point.clientY, canvas, sizeRef.current, heightRef.current);
      if (!cell) continue;
      const last = lastRef.current ?? cell;
      for (const step of bresenham(last.x, last.y, cell.x, cell.y)) drawDot(step.x, step.y);
      lastRef.current = cell;
      changed = true;
    }
    if (changed) paintTouched();
  };

  const beginPan = (event: ReactPointerEvent<HTMLElement>) => {
    const hand = (toolRef.current === "hand" || handHoldRef.current) && tipDown(event) && !pickModeRef.current && !reducePreviewRef.current;
    if (panDrag.current?.id === event.pointerId) return;
    if ((event.button !== 1 && !hand) || !readyRef.current) return;
    if (!hand && (pasteRef.current || warpRef.current || trimRef.current)) return;
    abandonEllipse(true);
    symmetryDrag.current = null;
    setSymmetryDraft(null);
    event.preventDefault();
    event.stopPropagation();
    if (!hand && (drawingRef.current || penLiveRef.current)) {
      if (commitStrokeHistory()) scheduleSave();
    } else drawingRef.current = false;
    lastRef.current = null;
    panDrag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, panX: panRef.current.x, panY: panRef.current.y };
    setPanning(true);
    if (hand) document.documentElement.classList.add("is-pixel-grabbing");
    const host = stageRef.current;
    try {
      (host ?? event.currentTarget).setPointerCapture(event.pointerId);
    } catch {
      /* the drag still ends on pointerup */
    }
    if (!hand) return;
    const pointerId = event.pointerId;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const drag = panDrag.current;
      if (!drag || drag.id !== pointerId) return;
      const next = { x: drag.panX + (ev.clientX - drag.x), y: drag.panY + (ev.clientY - drag.y) };
      panRef.current = next;
      setPan(next);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      if (panWatch.current === stop) panWatch.current = null;
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      stop();
      if (panDrag.current?.id !== pointerId) return;
      panDrag.current = null;
      setPanning(false);
      document.documentElement.classList.remove("is-pixel-grabbing");
      scheduleSave();
    };
    panWatch.current?.();
    panWatch.current = stop;
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
  };

  const movePan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = panDrag.current;
    if (!drag || drag.id !== event.pointerId) return;
    event.preventDefault();
    const next = { x: drag.panX + (event.clientX - drag.x), y: drag.panY + (event.clientY - drag.y) };
    panRef.current = next;
    setPan(next);
  };

  const endPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (panDrag.current?.id !== event.pointerId) return;
    panWatch.current?.();
    panDrag.current = null;
    setPanning(false);
    document.documentElement.classList.remove("is-pixel-grabbing");
    scheduleSave();
  };

  const chooseBackdrop = (next: PixelBackdrop) => {
    setBackdrop(next);
    const job = pixelTail.catch(() => undefined).then(() => writeKv(PIXEL_BACKDROP_KEY, next));
    pixelTail = job.then(
      () => undefined,
      () => undefined,
    );
  };

  const finishSymmetry = (pointerId: number, clientX: number, clientY: number) => {
    const drag = symmetryDrag.current;
    if (!drag || drag.pointer !== pointerId) return false;
    symmetryDrag.current = null;
    setSymmetryDraft(null);
    const canvas = viewRef.current;
    const cell = canvas ? cellAtOpen(clientX, clientY, canvas, sizeRef.current, heightRef.current) : null;
    const placed = drag.moved && cell && (cell.x !== drag.x || cell.y !== drag.y);
    if (!placed) {
      if (!drag.moved && symmetryRef.current) {
        symmetryRef.current = null;
        const tab = currentTab();
        if (tab) tab.symmetry = null;
        setSymmetry(null);
        scheduleSave();
      }
      return true;
    }
    const axis = { x0: drag.x, y0: drag.y, x1: cell.x, y1: cell.y };
    symmetryRef.current = axis;
    const tab = currentTab();
    if (tab) tab.symmetry = axis;
    setSymmetry(axis);
    scheduleSave();
    return true;
  };

  const finishEllipse = (pointerId: number, clientX: number, clientY: number) => {
    const drag = ellipseDrag.current;
    if (!drag || drag.pointer !== pointerId) return false;
    ellipseDrag.current = null;
    const canvas = viewRef.current;
    const cell = canvas ? cellAtOpen(clientX, clientY, canvas, sizeRef.current, heightRef.current) : null;
    if (!cell) {
      pixelsRef.current = drag.before;
      const tab = currentTab();
      if (tab) {
        tab.pixels = drag.before;
        const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
        if (layer) layer.pixels = drag.before;
      }
      paint();
      scheduleSave();
      return true;
    }
    const next = new Uint8ClampedArray(drag.before);
    const ink = ellipseInk();
    if (!ink) {
      pixelsRef.current = drag.before;
      paint();
      return true;
    }
    const changed = paintShape(next, spanRef.current, drag.x, drag.y, cell.x, cell.y, ink, selectionRef.current, drag.kind);
    if (changed <= 0) {
      pixelsRef.current = drag.before;
      const tab = currentTab();
      if (tab) {
        tab.pixels = drag.before;
        const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
        if (layer) layer.pixels = drag.before;
      }
      paint();
      scheduleSave();
      return true;
    }
    pixelsRef.current = next;
    pushHistory(selectionRef.current, saveActiveBefore(drag.before));
    if (ink.mode === "alpha") {
      if (ink.alpha < 255) noteAlpha();
    } else if (ink.color.a > 0) {
      noteUsed(ink.color);
      notePaint(ink.color);
    }
    const tab = currentTab();
    if (tab) {
      tab.pixels = next;
      const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
      if (layer) layer.pixels = next;
      tab.pngDirty = true;
    }
    paint();
    scheduleSave();
    return true;
  };

  const finishGrad = (pointerId: number, clientX: number, clientY: number) => {
    const drag = gradDrag.current;
    if (!drag || drag.pointer !== pointerId) return false;
    gradDrag.current = null;
    setGradLine(null);
    const canvas = viewRef.current;
    const cell = canvas ? cellAt(clientX, clientY, canvas, sizeRef.current, heightRef.current) : null;
    const endX = cell?.x ?? drag.x1;
    const endY = cell?.y ?? drag.y1;
    const before = new Uint8ClampedArray(pixelsRef.current);
    const changed = applyPixelGradient(pixelsRef.current, spanRef.current, drag.x, drag.y, endX, endY, selectionRef.current);
    const palette = reducedRef.current;
    const fitted = reducedOnRef.current ? fitReducedGradient(pixelsRef.current, before, palette?.slots ?? []) : null;
    if (!changed || !buffersDiffer(before, pixelsRef.current)) {
      pixelsRef.current = before;
      const tab = currentTab();
      if (tab) {
        tab.pixels = before;
        const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
        if (layer && layer.kind !== "image") layer.pixels = before;
      }
      paint();
      return true;
    }
    pushHistory(selectionRef.current, saveActiveBefore(before));
    if (palette && fitted && fitted.slots.some((slot, index) => !sameReducedSlot(slot, palette.slots[index] ?? null))) {
      publishReduced({ count: palette.count, slots: fitted.slots, generated: palette.generated.map((slot) => (slot ? { ...slot } : null)) }, true);
    }
    const mid = readPixel(pixelsRef.current, spanRef.current, (drag.x + endX) / 2, (drag.y + endY) / 2);
    if (mid.a > 0) noteUsed({ r: mid.r, g: mid.g, b: mid.b, a: 255 });
    const tab = currentTab();
    if (tab) tab.pngDirty = true;
    paint();
    scheduleSave();
    return true;
  };

  const movePeers = (activeId: string): MovePeer[] =>
    editTargets()
      .filter((layer) => layer.id !== activeId)
      .map((layer) => ({
        id: layer.id,
        kind: layer.kind === "image" ? "image" : "pixel",
        plane: layer.kind === "image" ? null : pixelLayerPlane(layer.pixels, sizeRef.current, heightRef.current, layer.rest),
      }));

  const applyMovePeers = (drag: { dx: number; dy: number; peers: MovePeer[] }) => {
    const tab = currentTab();
    if (!tab || drag.peers.length === 0) return;
    for (const peer of drag.peers) {
      const layer = tab.layers.find((entry) => entry.id === peer.id);
      if (!layer) continue;
      if (peer.kind === "image" && layer.kind === "image") {
        layer.x += drag.dx;
        layer.y += drag.dy;
        layer.png = "";
        continue;
      }
      if (layer.kind === "image" || !peer.plane) continue;
      const next = shiftContentPlane(peer.plane, drag.dx, drag.dy, sizeRef.current, heightRef.current);
      layer.pixels = next.pixels;
      layer.rest = next.rest;
      layer.restPng = "";
      layer.png = "";
    }
    tab.pngDirty = true;
  };

  const finishLayerMove = (pointerId: number | null, commit: boolean) => {
    const drag = moveRef.current;
    if (!drag || (pointerId != null && drag.pointer !== pointerId)) return false;
    moveRef.current = null;
    setLayerMoving(false);
    const tab = currentTab();
    const layer = tab?.layers.find((entry) => entry.id === drag.layerId);
    if (!commit || !tab || !layer || layer.id !== tab.activeLayerId || (drag.dx === 0 && drag.dy === 0)) {
      paint();
      return true;
    }
    if (layer.kind === "image") {
      const peerIds = drag.peers.filter((peer) => peer.kind !== "image").map((peer) => peer.id);
      pushHistory(selectionRef.current, saveIds(peerIds));
      layer.x += drag.dx;
      layer.y += drag.dy;
      layer.png = "";
      applyMovePeers(drag);
      tab.pngDirty = true;
      paint();
      scheduleSave();
      return true;
    }
    if (!drag.plane) {
      paint();
      return true;
    }
    const next = shiftContentPlane(drag.plane, drag.dx, drag.dy, sizeRef.current, heightRef.current);
    const peerIds = drag.peers.filter((peer) => peer.kind !== "image").map((peer) => peer.id);
    pushHistory(selectionRef.current, { mode: "layers", ids: [layer.id, ...peerIds] });
    pixelsRef.current = next.pixels;
    layer.pixels = next.pixels;
    layer.rest = next.rest;
    layer.restPng = "";
    layer.png = "";
    tab.pixels = next.pixels;
    tab.pngDirty = true;
    applyMovePeers(drag);
    const partial = pixelPartial(tab);
    alphaUsedRef.current = partial;
    tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (extractedRef.current) refreshUsed();
    paint();
    scheduleSave();
    return true;
  };

  const endStroke = (event?: ReactPointerEvent<HTMLCanvasElement>) => {
    if (finishLayerMove(event ? event.pointerId : null, true)) return;
    if (warpDrag.current && (!event || warpDrag.current.pointer === event.pointerId)) {
      warpDrag.current = null;
      return;
    }
    if (pasteDrag.current && (!event || pasteDrag.current.pointer === event.pointerId)) {
      pasteDrag.current = null;
      return;
    }
    if (floatDrag.current && (!event || floatDrag.current.pointer === event.pointerId)) {
      floatDrag.current = null;
      return;
    }
    if (event && finishSymmetry(event.pointerId, event.clientX, event.clientY)) return;
    if (event && finishEllipse(event.pointerId, event.clientX, event.clientY)) return;
    if (event && finishGrad(event.pointerId, event.clientX, event.clientY)) return;
    if (event && finishSelect(event.pointerId)) return;
    const live = penLiveRef.current;
    const drawing = drawingRef.current || live != null;
    const approach = live?.approach === true;
    const pushed = drawing ? commitStrokeHistory() : false;
    const painted = strokeInkRef.current;
    strokeInkRef.current = null;
    if (!drawing) return;
    if (painted && toolRef.current !== "eraser") notePaint(painted);
    if (!approach || pushed) scheduleSave();
  };

  const cancelStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (finishLayerMove(event.pointerId, false)) return;
    if (warpDrag.current?.pointer === event.pointerId) {
      warpDrag.current = null;
      return;
    }
    if (pasteDrag.current?.pointer === event.pointerId) {
      pasteDrag.current = null;
      return;
    }
    if (floatDrag.current?.pointer === event.pointerId) {
      floatDrag.current = null;
      return;
    }
    if (symmetryDrag.current?.pointer === event.pointerId) {
      symmetryDrag.current = null;
      setSymmetryDraft(null);
      return;
    }
    if (ellipseDrag.current?.pointer === event.pointerId) {
      abandonEllipse(true);
      return;
    }
    if (gradDrag.current?.pointer === event.pointerId) {
      gradDrag.current = null;
      setGradLine(null);
      return;
    }
    const drag = selectDrag.current;
    if (drag && drag.pointer === event.pointerId) {
      selectDrag.current = null;
      setSelecting(false);
      if (drag.kind === "lasso") {
        setLassoDraft(null);
        rememberSelection(drag.before);
        return;
      }
      if (drag.kind === "pixels") {
        if (drag.plane) {
          const image = activeImage();
          if (image) applyPlane(image, drag.plane);
        } else {
          const tab = currentTab();
          if (tab) pixelsRef.current = tab.pixels;
        }
        rememberSelection(drag.origin);
        setRev((value) => value + 1);
      }
      return;
    }
    endStroke();
  };

  const publishWarp = (next: WarpLive) => {
    warpRef.current = next;
    setWarp(next);
    paint();
  };

  const beginWarp = () => {
    if (reducePreviewRef.current) return;
    if (pasteRef.current || warpRef.current || canvasRef.current || trimRef.current) return;
    if (denyHidden()) return;
    if (activeImage()) {
      notify("画像レイヤーでは変形できません。通常レイヤーを選んでください。キャンバスは変えていません。");
      return;
    }
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const data = pixelsRef.current;
    const selectionNow = selectionRef.current;
    const tabId = activeIdRef.current;
    if (!tabId) return;
    let clip: PixelClip | null = null;
    let ox = 0;
    let oy = 0;
    let scope: WarpLive["scope"] = "canvas";
    if (selectionNow) {
      clip = copyPixelSelection(data, spanRef.current, selectionNow);
      if (!clip) return;
      const box = selectionBox(selectionNow);
      ox = box.x;
      oy = box.y;
      scope = "selection";
    } else {
      const mask = new Uint8Array(widthNow * heightNow);
      mask.fill(1);
      clip = { w: widthNow, h: heightNow, rgba: new Uint8ClampedArray(data), mask };
    }
    const peers: WarpPeer[] = [];
    const tab = currentTab();
    const beforeSelect = clonePixelSelection(selectionNow);
    if (tab) {
      for (const layer of editTargets()) {
        if (layer.id === tab.activeLayerId) continue;
        const base = layer.kind === "image" ? projectImagePlane(toPlane(layer), widthNow, heightNow) : new Uint8ClampedArray(layer.pixels);
        let peerClip: PixelClip | null = null;
        let peerOx = 0;
        let peerOy = 0;
        if (scope === "selection" && beforeSelect) {
          peerClip = copyPixelSelection(base, spanRef.current, beforeSelect);
          if (!peerClip) continue;
          const box = selectionBox(beforeSelect);
          peerOx = box.x;
          peerOy = box.y;
        } else {
          const mask = new Uint8Array(widthNow * heightNow);
          mask.fill(1);
          peerClip = { w: widthNow, h: heightNow, rgba: base, mask };
        }
        peers.push({ id: layer.id, image: layer.kind === "image", base, clip: peerClip, ox: peerOx, oy: peerOy });
      }
    }
    setWarpText(null);
    publishWarp({
      tabId,
      base: new Uint8ClampedArray(data),
      beforeSelect,
      clip,
      ox,
      oy,
      cx: ox + clip.w / 2,
      cy: oy + clip.h / 2,
      scaleX: 1,
      scaleY: 1,
      degrees: 0,
      filter: "dot",
      lock: false,
      scope,
      peers,
    });
  };

  const cancelWarp = () => {
    warpDrag.current = null;
    warpRef.current = null;
    setWarp(null);
    setWarpText(null);
    paint();
  };

  const beginCanvas = () => {
    if (reducePreviewRef.current) return;
    if (pasteRef.current || warpRef.current || canvasRef.current || trimRef.current) return;
    if (canvasDraft) {
      setCanvasDraft(null);
      return;
    }
    if (activeImage()) {
      notify("画像レイヤーを選択中はキャンバスサイズを変えません。通常レイヤーを選んでください。");
      return;
    }
    const tabId = activeIdRef.current;
    if (!tabId) return;
    setCanvasDraft({
      widthText: String(sizeRef.current),
      heightText: String(heightRef.current),
      nextW: sizeRef.current,
      nextH: heightRef.current,
      ax: 1,
      ay: 1,
    });
  };

  const cancelCanvas = () => {
    canvasRef.current = null;
    setCanvasSize(null);
    setCanvasDraft(null);
    paint();
  };

  const confirmCanvas = () => {
    const current = canvasRef.current;
    if (!current || current.tabId !== activeIdRef.current) return;
    const widthNow = current.width;
    const heightNow = current.height;
    if (current.base.length !== widthNow * heightNow * 4) return;
    const next = resizePixelCanvas(current.base, widthNow, heightNow, current.nextW, current.nextH, current.ax, current.ay);
    let changed = current.nextW !== widthNow || current.nextH !== heightNow;
    if (!changed) {
      for (let index = 0; index < next.length; index += 1) {
        if (next[index] !== current.base[index]) {
          changed = true;
          break;
        }
      }
    }
    const ox = canvasAnchorOffset(widthNow, current.nextW, current.ax);
    const oy = canvasAnchorOffset(heightNow, current.nextH, current.ay);
    canvasRef.current = null;
    setCanvasSize(null);
    setCanvasDraft(null);
    if (!changed) {
      haltMarkerPlay();
      paint();
      return;
    }
    pushHistory(current.beforeSelect, { mode: "all", beforeActive: current.base });
    const tab = currentTab();
    if (tab) {
      for (const layer of tab.layers) {
        if (layer.kind === "image") {
          layer.x += ox;
          layer.y += oy;
          layer.png = "";
          continue;
        }
        const source = layer.id === tab.activeLayerId ? current.base : layer.pixels;
        if (layer.rest) {
          const placed = rebasePixelRest(source, widthNow, heightNow, layer.rest, current.nextW, current.nextH, ox, oy);
          layer.pixels = placed.pixels;
          layer.rest = placed.rest;
          layer.restPng = "";
        } else {
          layer.pixels = resizePixelCanvas(source, widthNow, heightNow, current.nextW, current.nextH, current.ax, current.ay);
        }
        layer.imgW = current.nextW;
        layer.imgH = current.nextH;
        layer.png = "";
      }
      const active = tab.layers.find((layer) => layer.id === tab.activeLayerId);
      const pixelTarget = active && active.kind !== "image" ? active : tab.layers.find((layer) => layer.kind !== "image");
      if (pixelTarget) {
        pixelsRef.current = pixelTarget.pixels;
        tab.pixels = pixelTarget.pixels;
      }
      tab.pngDirty = true;
    }
    assignGrid(current.nextW, current.nextH);
    rememberSelection(shiftPixelSelection(current.beforeSelect, ox, oy, { width: widthNow, height: heightNow }, { width: current.nextW, height: current.nextH }));
    const partial = hasPartialAlpha(next);
    alphaUsedRef.current = partial;
    if (tab) tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (!alphaEditRef.current) refreshUsed();
    haltMarkerPlay();
    paint();
    scheduleSave();
    if (current.nextW !== widthNow || current.nextH !== heightNow) fitStageView(current.nextW, current.nextH);
    pickSyncGen.current += 1;
    pickWanted.current = false;
    endPickChrome();
    setPickMode(false);
  };

  const enterLayerPicks = () => {
    if (reducePreviewRef.current) return;
    const tab = currentTab();
    if (!tab || !readyRef.current) return;
    if (pickMode) {
      pickWanted.current = false;
      haltMarkerPlay();
      endPickChrome();
      setPickMode(false);
      paint();
      return;
    }
    if (pickSyncLock.current) return;
    if (pasteRef.current || warpRef.current || trimRef.current || canvasRef.current || floatMoveRef.current) return;
    pickWanted.current = true;
    const priorBasis = tab.picksBasis ? { width: tab.picksBasis.width, height: tab.picksBasis.height } : null;
    const prior = tab.layers.map((layer) => ({ id: layer.id, picks: layer.picks }));
    const result = syncPixelPicks({
      width: sizeRef.current,
      height: heightRef.current,
      basis: tab.picksBasis,
      layers: tab.layers.map((layer) => ({ id: layer.id, kind: layer.kind, picks: layer.picks })),
    });
    if (!result.ok || result.layers.length !== tab.layers.length || result.layers.some((layer, index) => layer.id !== tab.layers[index]?.id)) {
      notify("マーカーの位置を更新できませんでした。以前のマーカーを保持しています。");
      beginPickChrome();
      setPickMode(true);
      return;
    }
    if (!result.changed) {
      beginPickChrome();
      setPickMode(true);
      return;
    }
    for (let index = 0; index < tab.layers.length; index += 1) {
      tab.layers[index]!.picks = result.layers[index]!.picks;
    }
    const committed = { width: result.basis.width, height: result.basis.height };
    tab.picksBasis = committed;
    const gen = pickSyncGen.current;
    const tabId = tab.id;
    pickSyncLock.current = true;
    void persistRef.current().then(
      () => {
        pickSyncLock.current = false;
        if (!pickWanted.current || pickSyncGen.current !== gen || activeIdRef.current !== tabId) return;
        beginPickChrome();
        setPickMode(true);
      },
      () => {
        pickSyncLock.current = false;
        const live = tabsRef.current.find((entry) => entry.id === tabId);
        if (live && live.picksBasis === committed) {
          for (let index = 0; index < prior.length; index += 1) {
            const layer = live.layers[index];
            if (!layer || layer.id !== prior[index]!.id) continue;
            layer.picks = prior[index]!.picks;
          }
          live.picksBasis = priorBasis;
        }
        notify("マーカーの位置を保存できませんでした。以前のマーカーを保持しています。");
        if (pickWanted.current && pickSyncGen.current === gen && activeIdRef.current === tabId) {
          beginPickChrome();
          setPickMode(true);
        }
      },
    );
  };

  const markerPixelLayer = () => {
    const tab = currentTab();
    if (!tab) return null;
    const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    if (!layer || layer.kind === "image") return null;
    return layer;
  };

  const commitActivePicks = (picks: DotPickMarker[]) => {
    const layer = markerPixelLayer();
    if (!layer) return;
    layer.picks = picks.length > 0 ? picks.map(clonePickMarker) : undefined;
    setPickTick((value) => value + 1);
    scheduleSave();
  };

  const leaveMarkerStudio = () => {
    haltMarkerPlay();
    pickWanted.current = false;
    endPickChrome();
    setPickMode(false);
    setPickTool(null);
    setPickDraft(null);
    paint();
  };

  const placeMotionMarker = (motion: PickMotion, clientX: number, clientY: number) => {
    if (markerPlayRef.current) return;
    const layer = markerPixelLayer();
    const frame = frameRef.current;
    if (!layer || !frame) return;
    const rect = frame.getBoundingClientRect();
    if (!(rect.width > 0) || !(rect.height > 0)) return;
    const visualU = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const u = viewMirror.x ? 1 - visualU : visualU;
    const v = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    const existing = layer.picks ?? [];
    const marker = createPickMarker(nextPickId(existing));
    marker.motion = motion;
    marker.u = u;
    marker.v = v;
    marker.angle = 0;
    marker.span = PICK_SPAN_DEFAULT;
    const draft = pickDraftRef.current;
    // A draft is the uncommitted range that used to be saved by 「マーカー追加」.
    // Dropping copies that range into the new marker. An existing marker is left
    // alone, and the new one starts empty so the two ranges are never shared.
    marker.cells = draft ? draft.map((cell) => ({ x: cell.x, y: cell.y })) : [];
    commitActivePicks([...existing, marker]);
    setPickDraft(null);
    setPickSelected(marker.id);
    setPickTool((current) => current ?? "pen");
  };

  const pointInMarkerFrame = (x: number, y: number) => {
    const frame = frameRef.current;
    if (!frame) return false;
    const rect = frame.getBoundingClientRect();
    return x >= rect.left && y >= rect.top && x <= rect.right && y <= rect.bottom;
  };

  const beginMotionDrag = (event: ReactPointerEvent<HTMLButtonElement>, motion: PickMotion) => {
    if (event.button !== 0 || markerPlayRef.current || !markerPixelLayer()) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* a lost pointer still ends on pointerup */
    }
    motionDragRef.current = { pointerId: event.pointerId, motion, originX: event.clientX, originY: event.clientY, moved: false };
  };

  const moveMotionDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = motionDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    if (!drag.moved && pointerIsClick(event.clientX - drag.originX, event.clientY - drag.originY)) return;
    drag.moved = true;
    setMotionGhost({ motion: drag.motion, x: event.clientX, y: event.clientY, over: pointInMarkerFrame(event.clientX, event.clientY) });
  };

  const endMotionDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = motionDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    motionDragRef.current = null;
    setMotionGhost(null);
    if (!drag.moved || !pointInMarkerFrame(event.clientX, event.clientY)) return;
    placeMotionMarker(drag.motion, event.clientX, event.clientY);
  };

  const cancelMotionDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (motionDragRef.current?.pointerId !== event.pointerId) return;
    motionDragRef.current = null;
    setMotionGhost(null);
  };

  const deleteActiveMarker = () => {
    if (markerPlayRef.current) return;
    if (pickDraftRef.current) {
      setPickDraft([]);
      return;
    }
    const layer = markerPixelLayer();
    const id = pickSelectedRef.current;
    if (!layer || id == null) return;
    const next = (layer.picks ?? []).filter((marker) => marker.id !== id);
    commitActivePicks(next);
    const first = next[0]?.id ?? null;
    setPickSelected(first);
    if (first == null) {
      setPickDraft([]);
      setPickTool("pen");
    }
  };

  const duplicateMarker = (id: number) => {
    if (markerPlayRef.current || pickDraftRef.current) return;
    const layer = markerPixelLayer();
    if (!layer) return;
    const copy = duplicatePickMarker(layer.picks ?? [], id);
    if (!copy) return;
    copy.u = Math.min(1, copy.u + 0.08);
    copy.v = Math.min(1, copy.v + 0.08);
    if (copy.arrows) copy.arrows = copy.arrows.map((arrow) => ({ ...arrow, u: Math.min(1, arrow.u + 0.08), v: Math.min(1, arrow.v + 0.08) }));
    pickDraftRef.current = null;
    setPickDraft(null);
    commitActivePicks([...(layer.picks ?? []), copy]);
    setPickSelected(copy.id);
    setPickTool((current) => current ?? "pen");
  };

  const duplicateActiveMarker = () => {
    const id = pickSelectedRef.current;
    if (id == null) return;
    duplicateMarker(id);
  };

  const snapshotMarkerLayers = (onlyId: string | null) => {
    const tab = currentTab();
    const width = sizeRef.current;
    const height = heightRef.current;
    if (!tab || width < 1 || height < 1) return null;
    const chosen = onlyId == null ? tab.layers : tab.layers.filter((layer) => layer.id === onlyId);
    if (chosen.length === 0) return null;
    return chosen.map((layer) => {
      const image = layer.kind === "image";
      const planeW = image ? layer.imgW : width;
      const planeH = image ? layer.imgH : height;
      const live = !image && layer.id === tab.activeLayerId ? pixelsRef.current : null;
      const raw = live && planeW > 0 && planeH > 0 && live.length >= planeW * planeH * 4 ? live : layer.pixels;
      const need = planeW * planeH * 4;
      const pixels = planeW > 0 && planeH > 0 && raw.length >= need ? new Uint8ClampedArray(raw.subarray(0, need)) : createPixels(Math.max(planeW, 1), Math.max(planeH, 1));
      return {
        id: layer.id,
        visible: layer.visible,
        opacity: layer.opacity,
        kind: layer.kind,
        x: image ? layer.x : 0,
        y: image ? layer.y : 0,
        imgW: image ? layer.imgW : undefined,
        imgH: image ? layer.imgH : undefined,
        pixels,
        picks: image ? undefined : (layer.picks ?? []).map(clonePickMarker),
      };
    });
  };

  const openMarkerGif = (scope: "all" | "layer", layerId: string | null) => {
    if (gifLock.current || gifAsk) return;
    const width = sizeRef.current;
    const height = heightRef.current;
    if (width < 1 || height < 1) {
      notify("GIFを作れなかったので、フォルダには追加していません。キャンバスとマーカーはそのままです。");
      return;
    }
    if (scope === "layer" && !currentTab()?.layers.some((layer) => layer.id === layerId)) {
      notify("書き出すレイヤーが見つからないので、GIFは追加していません。キャンバスとマーカーはそのままです。");
      return;
    }
    setMarkerMenu(null);
    setLayerMenu(null);
    setGifAsk({ scope, layerId, scale: defaultMarkerGifScale(width, height), dest: "library", busy: false, step: 0 });
  };

  const runMarkerGif = () => {
    if (gifLock.current) return;
    const ask = gifAsk;
    if (!ask || ask.busy) return;
    const width = sizeRef.current;
    const height = heightRef.current;
    if (!markerGifScaleFits(width, height, ask.scale)) {
      notify("この倍率ではGIFにできないので、追加していません。キャンバスとマーカーはそのままです。");
      return;
    }
    const tab = currentTab();
    const layerName = ask.scope === "layer" ? tab?.layers.find((entry) => entry.id === ask.layerId)?.name : undefined;
    if (ask.scope === "layer" && layerName == null) {
      notify("書き出すレイヤーが見つからないので、GIFは追加していません。キャンバスとマーカーはそのままです。");
      return;
    }
    const layers = snapshotMarkerLayers(ask.scope === "layer" ? ask.layerId : null);
    if (!layers) {
      notify("GIFを作れなかったので、フォルダには追加していません。キャンバスとマーカーはそのままです。");
      return;
    }
    const baseName = tab?.origin?.name || tab?.name || "pixel";
    const solo = ask.scope === "layer";
    const encode = () =>
      encodeMarkerGif({
        layers,
        width,
        height,
        scale: ask.scale,
        solo,
        onFrame: (done) => {
          setGifAsk((current) => (current && current.busy ? { ...current, step: done } : current));
        },
      });
    gifLock.current = true;
    setGifAsk({ ...ask, busy: true, step: 0 });
    void (async () => {
      let saved = false;
      let cancelled = false;
      try {
        if (ask.dest === "pick") {
          const suggested = markerGifFileName(baseName, ask.scale, [], layerName);
          const destination = openMarkerGifDestination(suggested);
          if (!destination) {
            notify("この環境では保存先を選べません。GIFは作っていません。キャンバスとマーカーはそのままです。");
            return;
          }
          let target: Awaited<typeof destination.ready>;
          try {
            target = await destination.ready;
          } catch (error) {
            if (markerSaveCancel(error)) {
              cancelled = true;
              notify("保存先の選択をキャンセルしたので、GIFは作っていません。");
              return;
            }
            notify("保存先を選べませんでした。GIFは作っていません。キャンバスとマーカーはそのままです。");
            return;
          }
          const bytes = await encode();
          if (!bytes) {
            notify("GIFを作れなかったので、保存していません。キャンバスとマーカーはそのままです。");
            return;
          }
          try {
            if (destination.kind === "directory") {
              const name = await writeGifIntoDirectory(target as Awaited<(typeof destination & { kind: "directory" })["ready"]>, bytes, baseName, ask.scale, layerName);
              notify(`「${name}」を選んだフォルダに保存しました。キャンバスとマーカーはそのままです。`);
            } else if (destination.kind === "desktop") {
              const name = await writeGifOnDesktop(target as string, bytes, baseName, ask.scale, layerName);
              notify(`「${name}」を選んだフォルダに保存しました。キャンバスとマーカーはそのままです。`);
            } else {
              const handle = target as Awaited<(typeof destination & { kind: "file" })["ready"]>;
              await writeGifToHandle(handle, bytes);
              notify(`「${handle.name || destination.suggested}」を選んだ場所に保存しました。キャンバスとマーカーはそのままです。`);
            }
            saved = true;
          } catch {
            notify("選んだ保存先に書き込めなかったので、GIFは保存していません。キャンバスとマーカーはそのままです。");
          }
          return;
        }
        const bytes = await encode();
        if (!bytes) {
          notify("GIFを作れなかったので、フォルダには追加していません。キャンバスとマーカーはそのままです。");
          return;
        }
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        const id = await addMarkerGif({
          gif: new Blob([copy], { type: "image/gif" }),
          baseName,
          scale: ask.scale,
          layerName,
        });
        saved = id != null;
      } catch {
        notify("GIFを作れなかったので、フォルダには追加していません。キャンバスとマーカーはそのままです。");
      } finally {
        gifLock.current = false;
        if (saved || cancelled) setGifAsk(null);
        else setGifAsk((current) => (current ? { ...current, busy: false } : current));
      }
    })();
  };

  const patchActivePick = (patch: { angle?: number; span?: number }) => {
    if (markerPlayRef.current || pickDraftRef.current) return;
    const layer = markerPixelLayer();
    const id = pickSelectedRef.current;
    if (!layer || id == null) return;
    const next = (layer.picks ?? []).map((marker) => {
      if (marker.id !== id) return marker;
      const arrows = marker.arrows ?? [];
      const target = arrows.length > 0 ? arrows[arrows.length - 1]?.id : undefined;
      return {
        ...marker,
        ...patch,
        arrows:
          target == null
            ? marker.arrows
            : arrows.map((arrow) =>
                arrow.id === target
                  ? {
                      ...arrow,
                      ...(patch.angle != null ? { angle: patch.angle } : {}),
                      ...(patch.span != null ? { span: patch.span } : {}),
                    }
                  : arrow,
              ),
      };
    });
    commitActivePicks(next);
  };

  const paintMarkerSelection = (cells: readonly DotPickCell[], mode: "add" | "erase") => {
    if (markerPlayRef.current) return;
    const draft = pickDraftRef.current;
    if (draft) {
      const base = createPickMarker(0);
      base.cells = draft;
      const next = withPickCells(base, cells, mode).cells;
      pickDraftRef.current = next;
      setPickDraft(next);
      return;
    }
    const layer = markerPixelLayer();
    const id = pickSelectedRef.current;
    if (!layer || id == null) return;
    const current = layer.picks ?? [];
    if (!current.some((marker) => marker.id === id)) return;
    commitActivePicks(current.map((marker) => (marker.id === id ? withPickCells(marker, cells, mode) : marker)));
  };

  const setActiveCells = (cells: readonly DotPickCell[]) => {
    if (markerPlayRef.current) return;
    const clean = withPickCells({ ...createPickMarker(0), cells: [] }, cells, "add").cells;
    const draft = pickDraftRef.current;
    if (draft) {
      pickDraftRef.current = clean;
      setPickDraft(clean);
      return;
    }
    const layer = markerPixelLayer();
    const id = pickSelectedRef.current;
    if (!layer || id == null) return;
    const current = layer.picks ?? [];
    if (!current.some((marker) => marker.id === id)) return;
    commitActivePicks(current.map((marker) => (marker.id === id ? { ...marker, cells: clean } : marker)));
  };

  const selectAllOpaque = () => {
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const data = pixelsRef.current;
    if (data.length !== widthNow * heightNow * 4) return;
    setActiveCells(opaquePickCells(widthNow, heightNow, (x, y) => (data[(y * widthNow + x) * 4 + 3] ?? 0) > 0));
  };

  const aimMarker = (id: number, angle: number) => {
    if (markerPlayRef.current) return;
    const layer = markerPixelLayer();
    if (!layer) return;
    const wrapped = wrapAngle(angle);
    const next = (layer.picks ?? []).map((marker) => {
      if (marker.id !== id) return marker;
      const arrows = marker.arrows ?? [];
      const target = arrows.length > 0 ? arrows[arrows.length - 1]?.id : undefined;
      return {
        ...marker,
        angle: wrapped,
        arrows: target == null ? marker.arrows : arrows.map((arrow) => (arrow.id === target ? { ...arrow, angle: wrapped } : arrow)),
      };
    });
    commitActivePicks(next);
  };

  const selectMarker = (id: number) => {
    pickDraftRef.current = null;
    setPickDraft(null);
    setPickSelected(id);
    setPickTool((current) => current ?? "pen");
  };

  const toggleMarkerPlay = () => {
    if (markerPlayRef.current) {
      haltMarkerPlay();
      paint();
      return;
    }
    const tab = currentTab();
    if (!tab || !tab.layers.some((layer) => layer.kind !== "image" && pickMarkersMove(layer.picks ?? []))) return;
    playOriginRef.current = performance.now();
    markerPlayRef.current = true;
    setMarkerPlay(true);
    const loop = (now: number) => {
      if (!markerPlayRef.current) return;
      const canvas = viewRef.current;
      const live = currentTab();
      const widthNow = sizeRef.current;
      const heightNow = heightRef.current;
      if (!canvas || !live || widthNow < 1 || heightNow < 1) {
        playRafRef.current = requestAnimationFrame(loop);
        return;
      }
      const frame = compositeMarkerFrame(live.layers, widthNow, heightNow, now - playOriginRef.current);
      if (canvas.width !== widthNow || canvas.height !== heightNow) {
        canvas.width = widthNow;
        canvas.height = heightNow;
      }
      const ctx = canvas.getContext("2d");
      if (ctx && frame.length === widthNow * heightNow * 4) ctx.putImageData(new ImageData(new Uint8ClampedArray(frame), widthNow, heightNow), 0, 0);
      playRafRef.current = requestAnimationFrame(loop);
    };
    playRafRef.current = requestAnimationFrame(loop);
  };

  const applyCanvasDraft = () => {
    if (reducePreviewRef.current) return;
    const draft = canvasDraft;
    const tabId = activeIdRef.current;
    if (!draft || !tabId) return;
    const nextW = readCanvasEdge(draft.widthText);
    const nextH = readCanvasEdge(draft.heightText);
    if (nextW == null || nextH == null) return;
    if (pasteRef.current || warpRef.current || trimRef.current) return;
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const widthKept = nextW === widthNow;
    const heightKept = nextH === heightNow;
    if ((!widthKept || !heightKept) && !newCanvasSize(widthKept ? PIXEL_CANVAS_MIN : nextW, heightKept ? PIXEL_CANVAS_MIN : nextH)) return;
    if (pixelsRef.current.length !== widthNow * heightNow * 4) return;
    canvasRef.current = {
      tabId,
      base: new Uint8ClampedArray(pixelsRef.current),
      width: widthNow,
      height: heightNow,
      nextW,
      nextH,
      ax: draft.ax,
      ay: draft.ay,
      beforeSelect: clonePixelSelection(selectionRef.current),
    };
    confirmCanvas();
  };

  const beginTrim = () => {
    if (reducePreviewRef.current) return;
    if (pasteRef.current || warpRef.current || canvasRef.current || trimRef.current) return;
    if (activeImage()) {
      notify("画像レイヤーを選択中はトリミングしません。通常レイヤーを選んでください。");
      return;
    }
    const tabId = activeIdRef.current;
    if (!tabId) return;
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const data = pixelsRef.current;
    if (data.length !== widthNow * heightNow * 4) return;
    const tab = currentTab();
    const buffers = tab ? tab.layers.filter((layer) => layer.kind !== "image").map((layer) => (layer.id === tab.activeLayerId ? data : layer.pixels)) : [data];
    const bounds = unionOpaqueBounds(buffers, spanRef.current);
    if (!bounds) {
      notify("画像内にトリミング対象となるピクセルがありません");
      return;
    }
    const next = {
      tabId,
      base: new Uint8ClampedArray(data),
      width: widthNow,
      height: heightNow,
      bounds,
      beforeSelect: clonePixelSelection(selectionRef.current),
    };
    trimRef.current = next;
    setTrim(next);
    paint();
  };

  const cancelTrim = () => {
    trimRef.current = null;
    setTrim(null);
    paint();
  };

  const confirmTrim = () => {
    const current = trimRef.current;
    if (!current || current.tabId !== activeIdRef.current) return;
    const widthNow = current.width;
    const heightNow = current.height;
    if (current.base.length !== widthNow * heightNow * 4) return;
    const box = current.bounds;
    const next = cropPixelCanvas(current.base, widthNow, heightNow, box.x, box.y, box.w, box.h);
    const changed = box.left !== 0 || box.right !== 0 || box.top !== 0 || box.bottom !== 0;
    trimRef.current = null;
    setTrim(null);
    if (!changed || next.length !== box.w * box.h * 4) {
      paint();
      return;
    }
    pushHistory(current.beforeSelect, { mode: "all", beforeActive: current.base });
    const tab = currentTab();
    if (tab) {
      for (const layer of tab.layers) {
        if (layer.kind === "image") {
          layer.x -= box.x;
          layer.y -= box.y;
          layer.png = "";
          continue;
        }
        const source = layer.id === tab.activeLayerId ? current.base : layer.pixels;
        if (layer.rest) {
          const placed = rebasePixelRest(source, widthNow, heightNow, layer.rest, box.w, box.h, -box.x, -box.y);
          layer.pixels = placed.pixels;
          layer.rest = placed.rest;
          layer.restPng = "";
        } else {
          layer.pixels = cropPixelCanvas(source, widthNow, heightNow, box.x, box.y, box.w, box.h);
        }
        layer.imgW = box.w;
        layer.imgH = box.h;
        layer.png = "";
      }
      const active = tab.layers.find((layer) => layer.id === tab.activeLayerId);
      const pixelTarget = active && active.kind !== "image" ? active : tab.layers.find((layer) => layer.kind !== "image");
      if (pixelTarget) {
        pixelsRef.current = pixelTarget.pixels;
        tab.pixels = pixelTarget.pixels;
      }
      tab.pngDirty = true;
    }
    assignGrid(box.w, box.h);
    rememberSelection(shiftPixelSelection(current.beforeSelect, -box.left, -box.top, { width: widthNow, height: heightNow }, { width: box.w, height: box.h }));
    const partial = hasPartialAlpha(next);
    alphaUsedRef.current = partial;
    if (tab) tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    scheduleSave();
  };

  const confirmWarp = () => {
    const current = warpRef.current;
    if (!current || current.tabId !== activeIdRef.current) return;
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    if (current.base.length !== widthNow * heightNow * 4) return;
    warpDrag.current = null;
    const result = warpPixels(current.base, spanRef.current, current.clip, current.ox, current.oy, current, null, warpSample("final"));
    let changed = buffersDiffer(current.base, result.data);
    const peerResults: { peer: WarpPeer; data: Uint8ClampedArray }[] = [];
    for (const peer of current.peers) {
      const warped = warpPixels(peer.base, spanRef.current, peer.clip, peer.ox, peer.oy, current, null, warpSample("final"));
      if (buffersDiffer(peer.base, warped.data)) peerResults.push({ peer, data: warped.data });
    }
    const nextSelect = current.scope === "selection" ? result.selection : current.beforeSelect;
    warpRef.current = null;
    setWarp(null);
    setWarpText(null);
    setShapeOpen(false);
    setTool("select");
    if (!changed && peerResults.length === 0 && current.scope !== "selection") {
      paint();
      return;
    }
    if (!changed && peerResults.length === 0 && current.scope === "selection") {
      rememberSelection(nextSelect);
      paint();
      return;
    }
    const tab = currentTab();
    if (changed) {
      pixelsRef.current = result.data;
      if (tab) {
        tab.pixels = result.data;
        const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
        if (layer && layer.kind !== "image") layer.pixels = result.data;
        tab.pngDirty = true;
      }
    }
    if (changed || peerResults.length > 0) {
      const ids: string[] = [];
      const before = new Map<string, { pixels: Uint8ClampedArray }>();
      const activeId = currentTab()?.activeLayerId;
      if (changed && activeId) {
        ids.push(activeId);
        before.set(activeId, { pixels: current.base });
      }
      for (const job of peerResults) ids.push(job.peer.id);
      pushHistory(current.beforeSelect, { mode: "layers", ids, before });
    }
    if (tab) {
      for (const job of peerResults) {
        const layer = tab.layers.find((entry) => entry.id === job.peer.id);
        if (!layer) continue;
        if (job.peer.image && layer.kind === "image") applyPlane(layer, commitCanvasDiff(toPlane(layer), job.peer.base, job.data, widthNow, heightNow));
        else if (layer.kind !== "image") {
          layer.pixels = job.data;
          layer.png = "";
        }
      }
      if (peerResults.length > 0) tab.pngDirty = true;
    }
    rememberSelection(nextSelect);
    const partial = hasPartialAlpha(result.data);
    alphaUsedRef.current = partial;
    if (tab) tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    scheduleSave();
  };

  const moveWarp = (event: { clientX: number; clientY: number; pointerId: number }) => {
    const drag = warpDrag.current;
    const current = warpRef.current;
    const canvas = viewRef.current;
    if (!drag || !current || !canvas || drag.pointer !== event.pointerId) return;
    const point = pointAtOpen(event.clientX, event.clientY, canvas, sizeRef.current, heightRef.current);
    if (!point) return;
    if (drag.kind === "move") {
      const dx = Math.round(point.x - drag.startX);
      const dy = Math.round(point.y - drag.startY);
      publishWarp({ ...current, cx: drag.cx + dx, cy: drag.cy + dy });
      return;
    }
    if (drag.kind === "rotate") {
      const start = Math.atan2(drag.startY - drag.cy, drag.startX - drag.cx);
      const now = Math.atan2(point.y - drag.cy, point.x - drag.cx);
      const degrees = Math.round(drag.degrees + ((now - start) * 180) / Math.PI);
      if (!Number.isFinite(degrees)) return;
      publishWarp({ ...current, degrees });
      return;
    }
    const { sin, cos } = warpSinCos(drag.degrees);
    const dx = point.x - drag.cx;
    const dy = point.y - drag.cy;
    const unX = dx * cos + dy * sin;
    const unY = -dx * sin + dy * cos;
    const alongX = Math.abs(unX) / (current.clip.w / 2);
    const alongY = Math.abs(unY) / (current.clip.h / 2);
    let scaleX = drag.scaleX;
    let scaleY = drag.scaleY;
    const corner = drag.kind === "nw" || drag.kind === "ne" || drag.kind === "se" || drag.kind === "sw";
    if (corner) {
      const locked = warpLockedScales(current.clip.w, current.clip.h, drag.scaleX, drag.scaleY, unX, unY);
      scaleX = locked.scaleX;
      scaleY = locked.scaleY;
    } else if (drag.kind === "e" || drag.kind === "w") {
      scaleX = alongX;
      if (drag.lock) scaleY = alongX;
    } else {
      scaleY = alongY;
      if (drag.lock) scaleX = alongY;
    }
    publishWarp({
      ...current,
      scaleX: clampWarpScale(current.clip.w, scaleX),
      scaleY: clampWarpScale(current.clip.h, scaleY),
    });
  };
  moveWarpRef.current = moveWarp;

  const askWipe = () => {
    if (reducePreviewRef.current) return;
    if (!readyRef.current || askRef.current || warpRef.current || canvasRef.current || trimRef.current) return;
    if (denyHidden()) return;
    const tab = currentTab();
    if (!tab) return;
    const selectionNow = selectionRef.current;
    const mode = alphaEditRef.current ? "alpha" : "rgba";
    type WipeJob =
      | { kind: "image"; layer: PixelLayer; before: Uint8ClampedArray; after: Uint8ClampedArray }
      | { kind: "pixel"; layer: PixelLayer; after: Uint8ClampedArray; clearRest: boolean };
    const jobs: WipeJob[] = [];
    for (const layer of editTargets()) {
      if (layer.kind === "image") {
        const before = projectImagePlane(toPlane(layer), sizeRef.current, heightRef.current);
        const after = new Uint8ClampedArray(before);
        clearSelection(after, spanRef.current, selectionNow, "rgba");
        if (buffersDiffer(before, after)) jobs.push({ kind: "image", layer, before, after });
        continue;
      }
      const source = layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
      const after = new Uint8ClampedArray(source);
      clearSelection(after, spanRef.current, selectionNow, mode);
      const clearRest = !selectionNow && mode === "rgba";
      if (buffersDiffer(source, after) || (clearRest && layer.rest != null) || layer.id === tab.activeLayerId) jobs.push({ kind: "pixel", layer, after, clearRest });
    }
    if (jobs.length === 0) return;
    const wiped = jobs.flatMap((job) => {
      if (job.kind === "image") return [job.layer.id];
      const source = job.layer.id === tab.activeLayerId ? pixelsRef.current : job.layer.pixels;
      if (buffersDiffer(source, job.after) || (job.clearRest && job.layer.rest != null)) return [job.layer.id];
      return [];
    });
    rememberEdit(saveIds(wiped));
    for (const job of jobs) {
      if (job.kind === "image") {
        applyPlane(job.layer, commitCanvasDiff(toPlane(job.layer), job.before, job.after, sizeRef.current, heightRef.current));
        continue;
      }
      job.layer.pixels = job.after;
      job.layer.png = "";
      if (job.clearRest) {
        job.layer.rest = null;
        job.layer.restPng = "";
      }
      if (job.layer.id === tab.activeLayerId) {
        pixelsRef.current = job.after;
        tab.pixels = job.after;
      }
    }
    tab.pngDirty = true;
    const partial = pixelPartial(tab);
    alphaUsedRef.current = partial;
    tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    scheduleSave();
  };

  const clearPartialInk = () => {
    if (reducePreviewRef.current) return;
    if (!readyRef.current || askRef.current || warpRef.current || canvasRef.current || trimRef.current || pasteRef.current || floatMoveRef.current) return;
    if (denyHidden()) return;
    const tab = currentTab();
    if (!tab) return;
    const width = sizeRef.current;
    const height = heightRef.current;
    const need = width * height * 4;
    const next = new Map<string, Uint8ClampedArray>();
    const nextRest = new Map<string, Uint8ClampedArray>();
    for (const layer of tab.layers) {
      if (layer.kind === "image") continue;
      const source = layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
      if (source.length === need) {
        const cleared = clearTransparencyEdits(source);
        if (cleared) next.set(layer.id, cleared);
      }
      if (layer.rest) {
        const clearedRest = clearTransparencyEdits(layer.rest.pixels);
        if (clearedRest) nextRest.set(layer.id, clearedRest);
      }
    }
    if (next.size === 0 && nextRest.size === 0) return;
    pushHistory(selectionRef.current, saveIds([...next.keys(), ...nextRest.keys()]), {
      edit: alphaEditRef.current,
      step: alphaStepRef.current,
      on: alphaOnRef.current,
    });
    for (const layer of tab.layers) {
      const copy = next.get(layer.id);
      if (copy) {
        layer.pixels = copy;
        layer.png = "";
        if (layer.id === tab.activeLayerId) {
          pixelsRef.current = copy;
          tab.pixels = copy;
        }
      }
      const restPixels = nextRest.get(layer.id);
      if (restPixels && layer.rest) {
        layer.rest = { ...layer.rest, pixels: restPixels };
        layer.restPng = "";
      }
    }
    tab.pngDirty = true;
    alphaEditRef.current = false;
    alphaStepRef.current = 50;
    alphaOnRef.current = true;
    tab.alphaOn = true;
    setAlphaEdit(false);
    setAlphaStep(50);
    setAlphaOn(true);
    const partial = pixelPartial(tab);
    alphaUsedRef.current = partial;
    tab.alphaUsed = partial;
    setAlphaUsed(partial);
    refreshUsed();
    paint();
    scheduleSave();
  };

  const beginSplit = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const pane = paneRef.current;
    const dock = event.currentTarget.nextElementSibling;
    if (!pane || !(dock instanceof HTMLElement)) return;
    const startY = event.clientY;
    const startH = dock.getBoundingClientRect().height;
    const move = (pointer: PointerEvent) => {
      const paneH = pane.getBoundingClientRect().height;
      const next = Math.round(startH + (startY - pointer.clientY));
      const floor = dockMinRef.current;
      const clamped = Math.max(floor, Math.min(Math.max(floor, paneH - 80), next));
      setDockPx(clamped);
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  };

  const clearTargetsSelection = (selectionNow: PixelSelection) => {
    const tab = currentTab();
    if (!tab) return;
    const mode = alphaEditRef.current ? "alpha" : "rgba";
    type ClearJob =
      | { kind: "image"; layer: PixelLayer; before: Uint8ClampedArray; after: Uint8ClampedArray }
      | { kind: "pixel"; layer: PixelLayer; after: Uint8ClampedArray };
    const jobs: ClearJob[] = [];
    for (const layer of editTargets()) {
      if (layer.kind === "image") {
        const before = projectImagePlane(toPlane(layer), sizeRef.current, heightRef.current);
        const after = new Uint8ClampedArray(before);
        clearSelection(after, spanRef.current, selectionNow, "rgba");
        if (buffersDiffer(before, after)) jobs.push({ kind: "image", layer, before, after });
        continue;
      }
      const source = layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
      const after = new Uint8ClampedArray(source);
      clearSelection(after, spanRef.current, selectionNow, mode);
      if (buffersDiffer(source, after) || layer.id === tab.activeLayerId) jobs.push({ kind: "pixel", layer, after });
    }
    if (jobs.length === 0) return;
    const cleared = jobs.flatMap((job) => {
      if (job.kind === "image") return [job.layer.id];
      const source = job.layer.id === tab.activeLayerId ? pixelsRef.current : job.layer.pixels;
      if (buffersDiffer(source, job.after)) return [job.layer.id];
      return [];
    });
    rememberEdit(saveIds(cleared));
    for (const job of jobs) {
      if (job.kind === "image") {
        applyPlane(job.layer, commitCanvasDiff(toPlane(job.layer), job.before, job.after, sizeRef.current, heightRef.current));
        continue;
      }
      job.layer.pixels = job.after;
      job.layer.png = "";
      if (job.layer.id === tab.activeLayerId) {
        pixelsRef.current = job.after;
        tab.pixels = job.after;
      }
    }
    tab.pngDirty = true;
    const partial = pixelPartial(tab);
    if (alphaEditRef.current && partial) noteAlpha();
    alphaUsedRef.current = partial;
    tab.alphaUsed = partial;
    tab.alphaOn = alphaOnRef.current;
    setAlphaUsed(partial);
    setAlphaOn(alphaOnRef.current);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    scheduleSave();
  };

  const invertSelectionMask = () => {
    if (reducePreviewRef.current) return;
    const current = selectionRef.current;
    if (!current) return;
    const next = invertPixelSelection(current, spanRef.current);
    pushHistory(current, { mode: "none" });
    rememberSelection(next);
  };

  const selectAllDrawn = () => {
    if (pickModeRef.current || reducePreviewRef.current) return;
    if (!readyRef.current || askRef.current || warpRef.current || canvasRef.current || trimRef.current || pasteRef.current || floatMoveRef.current) return;
    const tab = currentTab();
    if (!tab) return;
    const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    if (!layer) return;
    const span = { width: sizeRef.current, height: heightRef.current };
    const transparency = alphaEditRef.current && layer.kind !== "image";
    const data = transparency ? pixelsRef.current : layer.kind === "image" ? projectImagePlane(toPlane(layer), span.width, span.height) : pixelsRef.current;
    const next = selectDrawnPixels(data, span, transparency ? "alpha" : "rgba");
    const prev = selectionRef.current;
    if (samePixelSelection(prev, next)) return;
    selectDrag.current = null;
    setSelecting(false);
    setLassoDraft(null);
    pushHistory(prev, { mode: "none" });
    rememberSelection(next);
  };

  const penRgb = (): { r: number; g: number; b: number } | null => {
    if (colorRef.current === "clear") return null;
    if (isRgbPick(colorRef.current)) return { r: colorRef.current.r, g: colorRef.current.g, b: colorRef.current.b };
    const cube = PIXEL_PALETTE[colorRef.current];
    return cube ? { r: cube.r, g: cube.g, b: cube.b } : null;
  };

  const publishReduced = (palette: ReducedPalette | null, on: boolean) => {
    const tab = currentTab();
    reducedRef.current = palette;
    reducedOnRef.current = on;
    if (tab) {
      tab.reduced = palette;
      tab.reducedOn = on;
    }
    if (tab && on) reduceModeIds.current.add(tab.id);
    else if (tab) reduceModeIds.current.delete(tab.id);
    setReduced(palette);
    setReducedOn(on);
    setReduceMode(on);
    scheduleSave();
  };

  const adoptReducedPen = (palette: ReducedPalette | null) => {
    if (!palette) return;
    const pen = penRgb();
    if (pen && palette.slots.some((slot) => slot != null && slot.r === pen.r && slot.g === pen.g && slot.b === pen.b)) return;
    const first = palette.slots.find((slot) => slot != null);
    if (!first) return;
    chooseColor(paletteIndex(first) ?? first);
  };

  const reduceBlocked = () => !readyRef.current || askRef.current != null || warpRef.current != null || canvasRef.current != null || trimRef.current != null || pasteRef.current != null || floatMoveRef.current != null;

  const dropReducePreview = () => {
    const had = reducePreviewRef.current != null;
    reducePreviewRef.current = null;
    reducePrepRef.current = null;
    reducePaletteRef.current = null;
    reduceDitherRef.current = null;
    reduceEdgeRef.current = null;
    setReducePreview(null);
    setReduceConfirm(null);
    return had;
  };

  const cancelReducePreview = () => {
    if (!dropReducePreview()) return;
    setRecolorIndex(null);
    setReduceMenu(null);
    paint();
  };

  const captureReduceSource = (): ReducePreviewLayer[] | null => {
    const tab = currentTab();
    if (!tab) return null;
    const need = sizeRef.current * heightRef.current * 4;
    const source: ReducePreviewLayer[] = [];
    for (const layer of tab.layers) {
      if (layer.kind === "image") continue;
      const live = layer.id === tab.activeLayerId || layer.pixels === pixelsRef.current;
      if (live) {
        layer.pixels = pixelsRef.current;
        tab.pixels = pixelsRef.current;
      }
      const pixels = live ? pixelsRef.current : layer.pixels;
      if (pixels.length !== need) return null;
      source.push({
        id: layer.id,
        pixels: new Uint8ClampedArray(pixels),
        rest: cloneRest(layer.rest),
      });
    }
    return source;
  };

  const reduceHueChoice = (): { r: number; g: number; b: number } | null => {
    if (!reduceHueOnRef.current) return null;
    const key = reduceHuePreviewKeyRef.current ?? reduceHueKeyRef.current;
    const found = REDUCE_HUE_COLORS.find((color) => reduceHueKey(color) === key);
    return found ? { r: found.r, g: found.g, b: found.b } : null;
  };

  const refreshReduceDialog = () => {
    const existing = reduceDialogRef.current;
    if (!existing) return;
    const next = previewFromSource(existing.count, existing.source);
    if (!next) return;
    reduceDialogRef.current = next;
    setReduceDialog((current) => (current ? { count: current.count, nonce: current.nonce + 1, palette: cloneReducedPalette(next.palette) ?? next.palette } : current));
  };

  const setReduceHueTune = (on: boolean, key = reduceHueKeyRef.current) => {
    reduceHuePreviewKeyRef.current = null;
    reduceHueDragRef.current = null;
    reduceHueOnRef.current = on;
    reduceHueKeyRef.current = key;
    setReduceHueOn(on);
    setReduceHuePick(key);
    setReduceHueLive(null);
    if (!on) setReduceHueOpen(false);
    refreshReduceDialog();
  };

  const previewHueDrag = (key: string | null) => {
    if (reduceHuePreviewKeyRef.current === key) return;
    reduceHuePreviewKeyRef.current = key;
    setReduceHueLive(key);
    refreshReduceDialog();
  };

  const endHueDrag = (event: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
    const drag = reduceHueDragRef.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    const key = commit ? hueChipAt(event.clientX, event.clientY) : null;
    reduceHueDragRef.current = null;
    reduceHuePreviewKeyRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (key) {
      setReduceHueTune(true, key);
      setReduceHueOpen(false);
      return;
    }
    setReduceHueLive(null);
    refreshReduceDialog();
  };

  const setReduceValueTune = (on: boolean) => {
    const count = reduceDialogRef.current?.count;
    if (on && (count === 4 || count === 8)) return;
    reduceValueOnRef.current = on;
    setReduceValueOn(on);
    refreshReduceDialog();
  };

  const setReduceDitherTune = (on: boolean) => {
    reduceDitherOnRef.current = on;
    setReduceDitherOn(on);
    refreshReduceDialog();
  };

  const setReduceDitherStrengthTune = (value: number) => {
    const next = Math.min(100, Math.max(0, Math.round(value)));
    reduceDitherStrengthRef.current = next;
    setReduceDitherStrength(next);
    if (reduceDitherOnRef.current) refreshReduceDialog();
  };

  const setReduceGrade = (which: "brightness" | "contrast", value: number) => {
    const next = Math.min(100, Math.max(-100, Math.round(value)));
    if (which === "brightness") {
      reduceBrightnessRef.current = next;
      setReduceBrightness(next);
    } else {
      reduceContrastRef.current = next;
      setReduceContrast(next);
    }
    refreshReduceDialog();
  };

  const resetReduceGrade = () => {
    reduceBrightnessRef.current = 0;
    reduceContrastRef.current = 0;
    setReduceBrightness(0);
    setReduceContrast(0);
    refreshReduceDialog();
  };

  const setReduceEdgeTune = (on: boolean) => {
    reduceEdgeOnRef.current = on;
    setReduceEdgeOn(on);
    refreshReduceDialog();
  };

  const setReduceEdgeStrengthTune = (value: number) => {
    const next = Math.min(100, Math.max(0, Math.round(value)));
    reduceEdgeStrengthRef.current = next;
    setReduceEdgeStrength(next);
    if (reduceEdgeOnRef.current) refreshReduceDialog();
  };

  const previewFromSource = (count: ReducedCount, source: readonly ReducePreviewLayer[]): ReducePreview | null => {
    const tab = currentTab();
    if (!tab) return null;
    const sources: Uint8ClampedArray[] = [];
    for (const layer of source) {
      sources.push(layer.pixels);
      const rest = layer.rest;
      if (rest && rest.width >= 1 && rest.height >= 1 && rest.pixels.length >= rest.width * rest.height * 4) sources.push(rest.pixels);
    }
    const prepared = prepareReduceWork(sources, reduceBrightnessRef.current, reduceContrastRef.current, reducePrepRef.current);
    reducePrepRef.current = prepared.prep;
    let gradedAt = 0;
    const view: ReducePreviewLayer[] = source.map((layer) => {
      const pixels = new Uint8ClampedArray(prepared.prep.graded[gradedAt] ?? layer.pixels);
      gradedAt += 1;
      const rest = layer.rest;
      const restOk = rest != null && rest.width >= 1 && rest.height >= 1 && rest.pixels.length >= rest.width * rest.height * 4;
      const nextRest = restOk
        ? { x: rest.x, y: rest.y, width: rest.width, height: rest.height, pixels: new Uint8ClampedArray(prepared.prep.graded[gradedAt] ?? rest.pixels) }
        : null;
      if (restOk) gradedAt += 1;
      return { id: layer.id, pixels, rest: nextRest };
    });
    const buffers: Uint8ClampedArray[] = [];
    for (const layer of view) {
      buffers.push(layer.pixels);
      if (layer.rest) buffers.push(layer.rest.pixels);
    }
    const edgeOn = reduceEdgeOnRef.current && reduceEdgeStrengthRef.current > 0;
    const planned = prepareReducePalette(
      prepared.prep,
      count,
      { hue: reduceHueChoice(), value: reduceValueOnRef.current },
      reducePaletteRef.current,
    );
    reducePaletteRef.current = planned.cache;
    const palette = planned.palette;
    const storedPalette = planned.cache.palette;
    if (reduceDitherRef.current && reduceDitherRef.current.palette !== storedPalette) reduceDitherRef.current = null;
    if (reduceDitherOnRef.current) {
      const width = sizeRef.current;
      const height = heightRef.current;
      const plans: (CheckerDitherPlan | null)[] = [];
      let gradedIndex = 0;
      const paintDither = (pixels: Uint8ClampedArray, spanW: number, spanH: number, originX: number, originY: number) => {
        const source = prepared.prep.graded[gradedIndex];
        gradedIndex += 1;
        if (!source) return;
        const ready = prepareCheckerDither(source, spanW, spanH, storedPalette, originX, originY, reduceDitherRef.current?.plans[plans.length] ?? null);
        plans.push(ready.plan);
        if (ready.plan) applyCheckerDitherPlan(pixels, ready.plan, reduceDitherStrengthRef.current);
      };
      for (const layer of view) {
        paintDither(layer.pixels, width, height, 0, 0);
        if (layer.rest) paintDither(layer.rest.pixels, layer.rest.width, layer.rest.height, layer.rest.x, layer.rest.y);
      }
      reduceDitherRef.current = { palette: storedPalette, plans };
    } else {
      applyReducedImage(buffers, palette);
    }
    const dithered = reduceDitherOnRef.current;
    const ditherStrength = reduceDitherStrengthRef.current;
    if (
      reduceEdgeRef.current &&
      (reduceEdgeRef.current.palette !== storedPalette ||
        reduceEdgeRef.current.dithered !== dithered ||
        reduceEdgeRef.current.ditherStrength !== ditherStrength)
    ) {
      reduceEdgeRef.current = null;
    }
    if (edgeOn) {
      const width = sizeRef.current;
      const height = heightRef.current;
      const plans: (EdgePreservePlan | null)[] = [];
      let edgeIndex = 0;
      const paintEdge = (pixels: Uint8ClampedArray, spanW: number, spanH: number, originX: number, originY: number) => {
        const source = prepared.prep.graded[edgeIndex];
        const previous = reduceEdgeRef.current?.plans[plans.length] ?? null;
        edgeIndex += 1;
        if (!source) {
          plans.push(null);
          return;
        }
        const ready = prepareEdgePreserve(pixels, source, spanW, spanH, storedPalette, dithered, ditherStrength, originX, originY, previous);
        plans.push(ready.plan);
        if (ready.plan) applyEdgePreservePlan(pixels, source, ready.plan, reduceEdgeStrengthRef.current);
      };
      for (const layer of view) {
        paintEdge(layer.pixels, width, height, 0, 0);
        if (layer.rest) paintEdge(layer.rest.pixels, layer.rest.width, layer.rest.height, layer.rest.x, layer.rest.y);
      }
      reduceEdgeRef.current = { palette: storedPalette, dithered, ditherStrength, plans };
    }
    return { tabId: tab.id, count, palette, source: source.map((layer) => ({ id: layer.id, pixels: layer.pixels, rest: layer.rest })), view };
  };

  const showReducePreview = (count: ReducedCount) => {
    if (reduceBlocked() || pickModeRef.current) return;
    abandonEllipse(false);
    const existing = reducePreviewRef.current;
    const sameTab = existing != null && existing.tabId === activeIdRef.current;
    if (sameTab && existing.count === count) return;
    const source = sameTab ? existing.source : captureReduceSource();
    if (!source) return;
    const next = previewFromSource(count, source);
    if (!next) return;
    reducePreviewRef.current = next;
    setReducePreview({ count: next.count, palette: cloneReducedPalette(next.palette) ?? next.palette });
    setReduceCount(count);
    setRecolorIndex(null);
    setReduceMenu(null);
    setReduceConfirm(null);
    paint();
  };

  const commitReducePreview = () => {
    const preview = reducePreviewRef.current;
    if (!preview || reduceBlocked() || pickModeRef.current || preview.tabId !== activeIdRef.current) return;
    const tab = currentTab();
    if (!tab) return;
    const need = sizeRef.current * heightRef.current * 4;
    if (preview.view.some((layer) => layer.pixels.length !== need)) {
      cancelReducePreview();
      return;
    }
    setReduceConfirm(null);
    setRecolorIndex(null);
    setReduceMenu(null);
    const changedIds: string[] = [];
    for (const layer of tab.layers) {
      if (layer.kind === "image") continue;
      const view = preview.view.find((entry) => entry.id === layer.id);
      if (!view) continue;
      const live = layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
      const restDiffers =
        Boolean(layer.rest) !== Boolean(view.rest) ||
        (layer.rest != null &&
          view.rest != null &&
          (layer.rest.x !== view.rest.x ||
            layer.rest.y !== view.rest.y ||
            layer.rest.width !== view.rest.width ||
            layer.rest.height !== view.rest.height ||
            buffersDiffer(layer.rest.pixels, view.rest.pixels)));
      if (buffersDiffer(live, view.pixels) || restDiffers) changedIds.push(layer.id);
    }
    pushHistory(selectionRef.current, saveIds(changedIds), undefined, {
      reduceMode: reduceModeIds.current.has(tab.id),
      palettePick: palettePickRef.current,
    });
    const byId = new Map(preview.view.map((layer) => [layer.id, layer]));
    for (const layer of tab.layers) {
      if (layer.kind === "image") continue;
      const view = byId.get(layer.id);
      if (!view) continue;
      const nextPixels = new Uint8ClampedArray(view.pixels);
      const live = layer.pixels === pixelsRef.current || layer.id === tab.activeLayerId;
      layer.pixels = nextPixels;
      if (live) {
        pixelsRef.current = nextPixels;
        tab.pixels = nextPixels;
      }
      layer.rest = cloneRest(view.rest);
      layer.png = "";
      layer.restPng = "";
    }
    tab.pngDirty = true;
    const palette = cloneReducedPalette(preview.palette) ?? preview.palette;
    reducePreviewRef.current = null;
    reducePrepRef.current = null;
    reducePaletteRef.current = null;
    reduceDitherRef.current = null;
    reduceEdgeRef.current = null;
    setReducePreview(null);
    publishReduced(palette, true);
    const initial = cloneReducedPalette(palette);
    tab.reducedInitial = initial;
    setReducedInitial(initial);
    adoptReducedPen(palette);
    setReduceCount(palette.count);
    reduceModeIds.current.add(tab.id);
    setReduceMode(true);
    if (extractedRef.current) refreshUsed();
    paint();
  };

  const requestCommitReduce = () => {
    const preview = reducePreviewRef.current;
    if (!preview || reduceBlocked() || pickModeRef.current) return;
    const current = reducedRef.current;
    if (current && reducedCustomized(current)) {
      setReduceConfirm(preview.count);
      return;
    }
    commitReducePreview();
  };

  const dialogComposite = (preview: ReducePreview) => {
    const tab = currentTab();
    if (!tab || preview.tabId !== tab.id) return null;
    const byId = new Map(preview.view.map((layer) => [layer.id, layer.pixels]));
    return compositePixelLayers(
      tab.layers.map((layer) => ({
        id: layer.id,
        visible: layer.visible,
        opacity: layer.opacity,
        kind: layer.kind,
        x: layer.x,
        y: layer.y,
        imgW: layer.imgW,
        imgH: layer.imgH,
        pixels: byId.get(layer.id) ?? layer.pixels,
      })),
      sizeRef.current,
      heightRef.current,
      null,
      { guides: true },
    );
  };

  const paintReduceDialog = (preview: ReducePreview) => {
    const canvas = reduceDialogCanvas.current;
    const pixels = dialogComposite(preview);
    if (!canvas || !pixels) return;
    const width = sizeRef.current;
    const height = heightRef.current;
    const max = 256;
    const scale = Math.max(1, Math.floor(Math.min(max / Math.max(1, width), max / Math.max(1, height))));
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    const source = document.createElement("canvas");
    source.width = width;
    source.height = height;
    const sourceCtx = source.getContext("2d");
    if (!ctx || !sourceCtx) return;
    sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  };

  const openReduceDialog = () => {
    if (reduceBlocked() || pickModeRef.current || reducePreviewRef.current) return;
    reduceHueOnRef.current = false;
    reduceValueOnRef.current = false;
    reduceDitherOnRef.current = false;
    reduceDitherStrengthRef.current = 100;
    reduceBrightnessRef.current = 0;
    reduceContrastRef.current = 0;
    reduceEdgeOnRef.current = false;
    reduceEdgeStrengthRef.current = 100;
    setReduceHueOn(false);
    setReduceHueOpen(false);
    setReduceValueOn(false);
    setReduceDitherOn(false);
    setReduceDitherStrength(100);
    setReduceBrightness(0);
    setReduceContrast(0);
    setReduceEdgeOn(false);
    setReduceEdgeStrength(100);
    const count: ReducedCount = reduceMode ? 16 : (reducedRef.current?.count ?? reduceCount);
    const source = captureReduceSource();
    if (!source) return;
    const next = previewFromSource(count, source);
    if (!next) return;
    reduceDialogRef.current = next;
    setReduceDialog({ count, nonce: 1, palette: cloneReducedPalette(next.palette) ?? next.palette });
  };

  const chooseReduceCount = (count: ReducedCount) => {
    const existing = reduceDialogRef.current;
    if (!existing || existing.count === count) return;
    const wasOn = reduceValueOnRef.current;
    if ((count === 4 || count === 8) && wasOn) reduceValueOnRef.current = false;
    const next = previewFromSource(count, existing.source);
    if (!next) {
      reduceValueOnRef.current = wasOn;
      return;
    }
    if ((count === 4 || count === 8) && wasOn) setReduceValueOn(false);
    reduceDialogRef.current = next;
    setReduceCount(count);
    setReduceDialog((current) => ({ count, nonce: (current?.nonce ?? 0) + 1, palette: cloneReducedPalette(next.palette) ?? next.palette }));
  };

  const closeReduceDialog = () => {
    reduceHueDragRef.current = null;
    reduceHuePreviewKeyRef.current = null;
    reduceDitherOnRef.current = false;
    reduceDitherStrengthRef.current = 100;
    reduceBrightnessRef.current = 0;
    reduceContrastRef.current = 0;
    reduceEdgeOnRef.current = false;
    reduceEdgeStrengthRef.current = 100;
    reduceDialogRef.current = null;
    reducePrepRef.current = null;
    reducePaletteRef.current = null;
    reduceDitherRef.current = null;
    reduceEdgeRef.current = null;
    setReduceDialog(null);
    setReduceConfirm(null);
    setReduceHueLive(null);
    setReduceHueOpen(false);
  };

  const commitReduceDialog = () => {
    const preview = reduceDialogRef.current;
    if (!preview || reduceBlocked() || pickModeRef.current) return;
    reducePreviewRef.current = preview;
    reduceDialogRef.current = null;
    reduceBrightnessRef.current = 0;
    reduceContrastRef.current = 0;
    reduceEdgeOnRef.current = false;
    reduceEdgeStrengthRef.current = 100;
    setReduceBrightness(0);
    setReduceContrast(0);
    setReduceEdgeOn(false);
    setReduceEdgeStrength(100);
    setReduceDialog(null);
    commitReducePreview();
  };

  const requestReduceDialog = () => {
    const preview = reduceDialogRef.current;
    if (!preview || reduceBlocked() || pickModeRef.current) return;
    const current = reducedRef.current;
    if (current && reducedCustomized(current)) {
      setReduceConfirm(preview.count);
      return;
    }
    commitReduceDialog();
  };

  useLayoutEffect(() => {
    const preview = reduceDialogRef.current;
    if (!reduceDialog || !preview) return;
    paintReduceDialog(preview);
  }, [reduceDialog]);

  const setPaletteMode = (on: boolean) => {
    setRecolorIndex(null);
    setReduceMenu(null);
    if (!on) {
      const hadPreview = dropReducePreview();
      if (!hadPreview && !reducedOnRef.current) return;
      publishReduced(reducedRef.current, false);
      if (hadPreview) paint();
      return;
    }
    if (reducedOnRef.current) return;
    publishReduced(reducedRef.current, true);
    if (reducedRef.current) adoptReducedPen(reducedRef.current);
  };

  const leaveReduceMode = () => {
    const id = activeIdRef.current;
    const inMode = id != null && reduceModeIds.current.has(id);
    if (inMode || reducedOnRef.current || reducePreviewRef.current) {
      pushHistory(selectionRef.current, { mode: "none" }, undefined, {
        reduceMode: inMode,
        palettePick: palettePickRef.current,
      });
    }
    if (id) reduceModeIds.current.delete(id);
    setReduceMode(false);
    setReduceModeAsk(false);
    setPalettePick("normal");
    palettePickRef.current = "normal";
    if (reducedOnRef.current || reducePreviewRef.current) setPaletteMode(false);
  };

  const commitReducedColor = (index: number, rgb: { r: number; g: number; b: number }) => {
    const palette = reducedRef.current;
    if (!palette || reduceBlocked() || reducePreviewRef.current || index < 0 || index >= palette.slots.length) return;
    const current = palette.slots[index] ?? null;
    if (current && current.r === rgb.r && current.g === rgb.g && current.b === rgb.b) {
      setRecolorIndex(null);
      return;
    }
    if (palette.slots.some((slot, slotIndex) => slotIndex !== index && slot != null && slot.r === rgb.r && slot.g === rgb.g && slot.b === rgb.b)) {
      notify("その色はすでに減色パレットにあります。");
      return;
    }
    const tab = currentTab();
    if (!tab) return;
    const pen = penRgb();
    pushHistory(selectionRef.current, saveIds(current ? pixelLayerIdsTouching((data) => bufferHasExactRgb(data, current)) : []));
    if (current) {
      for (const layer of tab.layers) {
        const live = layer.kind !== "image" && (layer.id === tab.activeLayerId || layer.pixels === pixelsRef.current);
        const pixels = live ? pixelsRef.current : layer.pixels;
        const painted = replaceExactRgb(pixels, current, rgb);
        const restPainted = layer.kind !== "image" && layer.rest ? replaceExactRgb(layer.rest.pixels, current, rgb) : 0;
        if (painted === 0 && restPainted === 0) continue;
        if (live) {
          layer.pixels = pixelsRef.current;
          tab.pixels = pixelsRef.current;
        }
        if (painted > 0) layer.png = "";
        if (restPainted > 0) layer.restPng = "";
        tab.pngDirty = true;
      }
    }
    const slots = palette.slots.map((slot, slotIndex) => (slotIndex === index ? { r: rgb.r, g: rgb.g, b: rgb.b } : slot ? { ...slot } : null));
    publishReduced({ count: palette.count, slots, generated: palette.generated.map((slot) => (slot ? { ...slot } : null)) }, true);
    if (current && pen && pen.r === current.r && pen.g === current.g && pen.b === current.b) chooseColor(paletteIndex(rgb) ?? rgb);
    if (extractedRef.current) refreshUsed();
    paint();
    setRecolorIndex(null);
    setReduceMenu(null);
  };

  const recolorSwaps = (slots: ReducedSlot[]) => {
    const palette = reducedRef.current;
    const swaps = new Map<number, { r: number; g: number; b: number }>();
    if (!palette) return swaps;
    palette.slots.forEach((slot, index) => {
      const next = slots[index];
      if (!slot || !next) return;
      if (slot.r === next.r && slot.g === next.g && slot.b === next.b) return;
      swaps.set(((slot.r & 255) << 16) | ((slot.g & 255) << 8) | (slot.b & 255), next);
    });
    return swaps;
  };

  const paintRecolor = (slots: ReducedSlot[]) => {
    const snap = recolorSnapRef.current;
    const tab = currentTab();
    if (!snap || !tab) return;
    const swaps = recolorSwaps(slots);
    for (const layer of tab.layers) {
      if (layer.kind === "image") continue;
      const saved = snap.find((entry) => entry.id === layer.id);
      if (!saved) continue;
      const live = layer.id === tab.activeLayerId || layer.pixels === pixelsRef.current;
      const pixels = live ? pixelsRef.current : layer.pixels;
      restoreRemappedRgb(pixels, saved.pixels, swaps);
      if (live) {
        layer.pixels = pixelsRef.current;
        tab.pixels = pixelsRef.current;
      }
      if (layer.rest && saved.rest) restoreRemappedRgb(layer.rest.pixels, saved.rest, swaps);
    }
    paint();
    paintRecolorPreview();
  };

  const paintRecolorPreview = () => {
    const canvas = recolorPreviewRef.current;
    if (!canvas || !recolorDraftRef.current) return;
    const width = sizeRef.current;
    const height = heightRef.current;
    const pixels = stackView();
    if (width < 1 || height < 1 || pixels.length !== width * height * 4) return;
    const scale = Math.max(1, Math.floor(Math.min(256 / width, 256 / height)));
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    const source = document.createElement("canvas");
    source.width = width;
    source.height = height;
    const sourceCtx = source.getContext("2d");
    if (!ctx || !sourceCtx) return;
    sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  };

  const beginRecolor = (index: number) => {
    const palette = reducedRef.current;
    const tab = currentTab();
    if (!palette || !tab || reduceBlocked() || reducePreviewRef.current || pickModeRef.current) return;
    if (index < 0 || index >= palette.slots.length) return;
    const snap = tab.layers.flatMap((layer) => {
      if (layer.kind === "image") return [];
      const live = layer.id === tab.activeLayerId || layer.pixels === pixelsRef.current;
      return [{
        id: layer.id,
        pixels: new Uint8ClampedArray(live ? pixelsRef.current : layer.pixels),
        rest: layer.rest ? new Uint8ClampedArray(layer.rest.pixels) : null,
      }];
    });
    const draft = {
      index,
      pick: "normal" as const,
      light: 0,
      slots: palette.slots.map((slot) => (slot ? { r: slot.r, g: slot.g, b: slot.b } : null)),
    };
    recolorSnapRef.current = snap;
    recolorDraftRef.current = draft;
    const trail = emptyRecolorTrail(draft.slots);
    recolorOriginRef.current = trail.slots;
    recolorTrailRef.current = trail;
    setRecolorTrail(trail);
    setRecolorDraft(draft);
    setRecolorIndex(null);
    setReduceMenu(null);
  };

  const cancelRecolor = () => {
    if (!recolorDraftRef.current) return;
    const palette = reducedRef.current;
    if (palette) paintRecolor(palette.slots);
    recolorSnapRef.current = null;
    recolorDraftRef.current = null;
    recolorOriginRef.current = [];
    const trail = emptyRecolorTrail([]);
    recolorTrailRef.current = trail;
    setRecolorTrail(trail);
    setRecolorDraft(null);
  };
  cancelRecolorRef.current = cancelRecolor;

  const previewRecolor = (rgb: { r: number; g: number; b: number }) => {
    const draft = recolorDraftRef.current;
    if (!draft) return;
    const current = draft.slots[draft.index] ?? null;
    if (current && current.r === rgb.r && current.g === rgb.g && current.b === rgb.b) return;
    if (draft.slots.some((slot, index) => index !== draft.index && slot != null && slot.r === rgb.r && slot.g === rgb.g && slot.b === rgb.b)) {
      notify("その色はすでに減色パレットにあります。");
      return;
    }
    const slots = draft.slots.map((slot, index) => (index === draft.index ? { r: rgb.r, g: rgb.g, b: rgb.b } : slot ? { ...slot } : null));
    const trail = noteRecolorTrail(recolorTrailRef.current, slots);
    recolorTrailRef.current = trail;
    setRecolorTrail(trail);
    const next = { ...draft, slots: trail.slots };
    recolorDraftRef.current = next;
    setRecolorDraft(next);
    paintRecolor(trail.slots);
  };

  const showRecolorTrail = (trail: RecolorTrail) => {
    const draft = recolorDraftRef.current;
    if (!draft) return;
    recolorTrailRef.current = trail;
    setRecolorTrail(trail);
    const next = { ...draft, slots: trail.slots.map((slot) => (slot ? { ...slot } : null)) };
    recolorDraftRef.current = next;
    setRecolorDraft(next);
    paintRecolor(next.slots);
  };

  const undoRecolorDraft = () => {
    const trail = undoRecolorTrail(recolorTrailRef.current);
    if (trail === recolorTrailRef.current) return;
    showRecolorTrail(trail);
  };

  const redoRecolorDraft = () => {
    const trail = redoRecolorTrail(recolorTrailRef.current);
    if (trail === recolorTrailRef.current) return;
    showRecolorTrail(trail);
  };

  const resetRecolorDraft = () => {
    const origin = recolorOriginRef.current;
    const draft = recolorDraftRef.current;
    if (!draft || origin.length === 0) return;
    if (draft.slots.every((slot, index) => sameReducedSlot(slot, origin[index] ?? null))) return;
    showRecolorTrail(resetRecolorTrail(origin));
  };

  const commitRecolor = () => {
    const draft = recolorDraftRef.current;
    const palette = reducedRef.current;
    const tab = currentTab();
    if (!draft || !palette || !tab) return;
    const changed = draft.slots.some((slot, index) => {
      const base = palette.slots[index] ?? null;
      if (!slot && !base) return false;
      if (!slot || !base) return true;
      return slot.r !== base.r || slot.g !== base.g || slot.b !== base.b;
    });
    if (!changed) {
      cancelRecolor();
      return;
    }
    paintRecolor(palette.slots);
    pushHistory(selectionRef.current, saveIds(pixelLayerIdsTouching((data) => bufferHasSwap(data, recolorSwaps(draft.slots)))));
    paintRecolor(draft.slots);
    for (const layer of tab.layers) {
      if (layer.kind === "image") continue;
      layer.png = "";
      if (layer.rest) layer.restPng = "";
    }
    tab.pngDirty = true;
    const pen = penRgb();
    publishReduced({
      count: palette.count,
      slots: draft.slots.map((slot) => (slot ? { r: slot.r, g: slot.g, b: slot.b } : null)),
      generated: palette.generated.map((slot) => (slot ? { ...slot } : null)),
    }, true);
    if (pen) {
      const index = palette.slots.findIndex((slot) => slot != null && slot.r === pen.r && slot.g === pen.g && slot.b === pen.b);
      const next = index >= 0 ? draft.slots[index] : null;
      if (next && (next.r !== pen.r || next.g !== pen.g || next.b !== pen.b)) chooseColor(paletteIndex(next) ?? next);
    }
    if (extractedRef.current) refreshUsed();
    paint();
    recolorSnapRef.current = null;
    recolorDraftRef.current = null;
    recolorOriginRef.current = [];
    const trail = emptyRecolorTrail([]);
    recolorTrailRef.current = trail;
    setRecolorTrail(trail);
    setRecolorDraft(null);
  };

  const editReducedPalette = () => {
    const palette = reducedRef.current;
    if (!palette) return;
    const pen = penRgb();
    const match = pen ? palette.slots.findIndex((slot) => slot != null && slot.r === pen.r && slot.g === pen.g && slot.b === pen.b) : -1;
    beginRecolor(match >= 0 ? match : 0);
  };

  const rememberPaletteBank = (next: PaletteBank) => {
    paletteBankRef.current = next;
    setPaletteBank(next);
    const job = pixelTail.catch(() => undefined).then(() => writeKv(PIXEL_PALETTE_BANK_KEY, encodePaletteBank(next)));
    pixelTail = job.then(
      () => undefined,
      () => undefined,
    );
  };

  const storeSavedPalette = (slotIndex: number) => {
    const palette = reducedRef.current;
    if (!palette || slotIndex < 0 || slotIndex >= 5) return;
    rememberPaletteBank(putPaletteBank(paletteBankRef.current, palette.count, slotIndex, palette.slots));
    setBankOverwrite(null);
    setBankOpen(false);
  };

  const askSavePalette = (slotIndex: number) => {
    const palette = reducedRef.current;
    if (!palette) return;
    const existing = paletteBankRef.current[palette.count]?.[slotIndex];
    if (existing) {
      setBankOverwrite(slotIndex);
      return;
    }
    storeSavedPalette(slotIndex);
  };

  const applyPaletteSlots = (saved: readonly ReducedSlot[]) => {
    const palette = reducedRef.current;
    const tab = currentTab();
    if (!palette || !tab || reduceBlocked() || reducePreviewRef.current || recolorDraftRef.current || pickModeRef.current) return;
    if (saved.length !== palette.slots.length) return;
    if (saved.every((slot, index) => sameReducedSlot(slot, palette.slots[index] ?? null))) return;
    const swaps = paletteSlotSwaps(palette.slots, saved);
    pushHistory(selectionRef.current, saveIds(pixelLayerIdsTouching((data) => bufferHasSwap(data, swaps))));
    for (const layer of tab.layers) {
      if (layer.kind === "image") continue;
      const live = layer.id === tab.activeLayerId || layer.pixels === pixelsRef.current;
      const pixels = live ? pixelsRef.current : layer.pixels;
      const painted = applyRgbSwaps(pixels, swaps);
      const restPainted = layer.rest ? applyRgbSwaps(layer.rest.pixels, swaps) : 0;
      if (live) {
        layer.pixels = pixelsRef.current;
        tab.pixels = pixelsRef.current;
      }
      if (painted > 0) layer.png = "";
      if (restPainted > 0) layer.restPng = "";
      if (painted > 0 || restPainted > 0) tab.pngDirty = true;
    }
    const pen = penRgb();
    publishReduced({
      count: palette.count,
      slots: saved.map((slot) => (slot ? { r: slot.r, g: slot.g, b: slot.b } : null)),
      generated: palette.generated.map((slot) => (slot ? { ...slot } : null)),
      ...(palette.value ? { value: true } : {}),
    }, true);
    if (pen) {
      const key = ((pen.r & 255) << 16) | ((pen.g & 255) << 8) | (pen.b & 255);
      const next = swaps.get(key);
      if (next) chooseColor(paletteIndex(next) ?? next);
    }
    if (extractedRef.current) refreshUsed();
    paint();
  };

  const applySavedPalette = (slotIndex: number) => {
    const palette = reducedRef.current;
    if (!palette) return;
    const saved = paletteBankRef.current[palette.count]?.[slotIndex];
    if (!saved) return;
    applyPaletteSlots(saved);
  };

  const applyInitialPalette = () => {
    const palette = reducedRef.current;
    const initial = currentTab()?.reducedInitial ?? null;
    if (!initial || !initialPaletteReady(palette, initial)) return;
    applyPaletteSlots(initial.slots);
  };

  const deleteSelectionMask = () => {
    if (reducePreviewRef.current) return;
    const current = selectionRef.current;
    if (!current) return;
    pushHistory(current, { mode: "none" });
    rememberSelection(null);
  };

  const runSelection = (action: "clear" | "fill") => {
    if (reducePreviewRef.current) return;
    const rect = selectionRef.current;
    if (!rect) return;
    if (denyHidden()) return;
    if (action === "clear") {
      clearTargetsSelection(rect);
      return;
    }
    const color = alphaEditRef.current ? null : paintColor();
    if (!alphaEditRef.current && !color) return;
    if (activeImage()) {
      editImageView((data) => {
        fillSelection(data, spanRef.current, rect, color ?? activeColor(), "rgba");
      });
      return;
    }
    const paintedId = currentTab()?.activeLayerId;
    const before = new Uint8ClampedArray(pixelsRef.current);
    if (alphaEditRef.current) fillSelection(pixelsRef.current, spanRef.current, rect, { r: 0, g: 0, b: 0, a: alphaByte(alphaStepRef.current) }, "alpha");
    else if (color) fillSelection(pixelsRef.current, spanRef.current, rect, color, "rgba");
    if (paintedId) pushPixelChange(paintedId, before, pixelsRef.current);
    else if ((countChangedPixels(before, pixelsRef.current) ?? 1) > 0) pushHistory(selectionRef.current, { mode: "all", beforeActive: before });
    const partial = hasPartialAlpha(pixelsRef.current);
    if (alphaEditRef.current && partial) noteAlpha();
    alphaUsedRef.current = partial;
    const tab = currentTab();
    if (tab) {
      tab.pixels = pixelsRef.current;
      const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
      if (layer) layer.pixels = pixelsRef.current;
      tab.alphaUsed = partial;
      tab.alphaOn = alphaOnRef.current;
      tab.pngDirty = true;
    }
    setAlphaUsed(partial);
    setAlphaOn(alphaOnRef.current);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    scheduleSave();
  };

  const mirrorWarp = (axis: "x" | "y") => {
    const current = warpRef.current;
    if (!current) return;
    publishWarp({
      ...current,
      degrees: -current.degrees,
      clip: flipPixelClip(current.clip, axis),
      peers: current.peers.map((peer) => ({ ...peer, clip: flipPixelClip(peer.clip, axis) })),
    });
  };

  const flipHorizontal = () => {
    if (reducePreviewRef.current) return;
    if (warpRef.current) {
      mirrorWarp("x");
      return;
    }
    if (selectionRef.current && !floatMoveRef.current && !pasteRef.current && !canvasRef.current && !trimRef.current && !askRef.current && readyRef.current) {
      if (denyHidden()) return;
      abandonEllipse(true);
      symmetryDrag.current = null;
      setSymmetryDraft(null);
      beginWarp();
      if (warpRef.current) {
        setTool("warp");
        mirrorWarp("x");
      }
      return;
    }
    if (!readyRef.current || askRef.current || canvasRef.current || trimRef.current || floatMoveRef.current?.mode === "menu") return;
    if (floatMoveRef.current) confirmFloat();
    if (denyHidden()) return;
    const selectionNow = selectionRef.current;
    const tab = currentTab();
    if (!tab) return;
    abandonEllipse(true);
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    const mirrorSelection = (selection: PixelSelection): PixelSelection => {
      if (selection.kind === "rect") {
        const rect = selection.rect;
        return { kind: "rect", rect: { x: widthNow - rect.x - rect.w, y: rect.y, w: rect.w, h: rect.h } };
      }
      const mask = new Uint8Array(widthNow * heightNow);
      let minX = widthNow;
      let minY = heightNow;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < heightNow; y += 1) {
        for (let x = 0; x < widthNow; x += 1) {
          if (selection.mask[y * widthNow + x] !== 1) continue;
          const mx = widthNow - 1 - x;
          mask[y * widthNow + mx] = 1;
          if (mx < minX) minX = mx;
          if (y < minY) minY = y;
          if (mx > maxX) maxX = mx;
          if (y > maxY) maxY = y;
        }
      }
      if (maxX < minX) return selection;
      return { kind: "lasso", mask, bounds: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
    };
    type FlipJob =
      | { kind: "image"; layer: PixelLayer; pixels: Uint8ClampedArray; x: number }
      | { kind: "pixel"; layer: PixelLayer; pixels: Uint8ClampedArray; rest: ImagePlane | null };
    const jobs: FlipJob[] = [];
    for (const layer of tab.layers) {
      if (layer.kind === "image") {
        if (layer.imgW < 1 || layer.imgH < 1 || layer.pixels.length < layer.imgW * layer.imgH * 4) continue;
        const pixels = new Uint8ClampedArray(layer.pixels);
        flipSelectionHorizontal(pixels, { width: layer.imgW, height: layer.imgH }, null);
        const x = widthNow - layer.imgW - layer.x;
        if (x === layer.x && !buffersDiffer(pixels, layer.pixels)) continue;
        jobs.push({ kind: "image", layer, pixels, x });
        continue;
      }
      const source = layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
      const plane = pixelLayerPlane(source, widthNow, heightNow, layer.rest);
      const flipped = new Uint8ClampedArray(plane.pixels);
      flipSelectionHorizontal(flipped, { width: plane.width, height: plane.height }, null);
      const placed = shiftContentPlane({ ...plane, x: widthNow - plane.x - plane.width, pixels: flipped }, 0, 0, widthNow, heightNow);
      const samePixels = !buffersDiffer(placed.pixels, source);
      const sameRest = (placed.rest == null && layer.rest == null) || (placed.rest != null && layer.rest != null && placed.rest.x === layer.rest.x && placed.rest.y === layer.rest.y && placed.rest.width === layer.rest.width && placed.rest.height === layer.rest.height && !buffersDiffer(placed.rest.pixels, layer.rest.pixels));
      if (samePixels && sameRest) continue;
      jobs.push({ kind: "pixel", layer, pixels: placed.pixels, rest: placed.rest });
    }
    const nextSelect = selectionNow ? mirrorSelection(selectionNow) : null;
    const selectMoved = selectionNow != null && nextSelect != null && !samePixelSelection(selectionNow, nextSelect);
    if (jobs.length === 0 && !selectMoved) return;
    rememberEdit(saveIds(jobs.map((job) => job.layer.id)));
    for (const job of jobs) {
      if (job.kind === "image") {
        job.layer.pixels = job.pixels;
        job.layer.x = job.x;
        job.layer.png = "";
        continue;
      }
      job.layer.pixels = job.pixels;
      job.layer.rest = job.rest;
      job.layer.restPng = "";
      job.layer.png = "";
      if (job.layer.id === tab.activeLayerId) {
        pixelsRef.current = job.pixels;
        tab.pixels = job.pixels;
      }
    }
    if (selectMoved && nextSelect) rememberSelection(nextSelect);
    tab.pngDirty = true;
    const partial = pixelPartial(tab);
    alphaUsedRef.current = partial;
    tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    scheduleSave();
  };

  const flipVertical = () => {
    if (reducePreviewRef.current) return;
    if (warpRef.current) {
      mirrorWarp("y");
      return;
    }
    if (selectionRef.current && !floatMoveRef.current && !pasteRef.current && !canvasRef.current && !trimRef.current && !askRef.current && readyRef.current) {
      if (denyHidden()) return;
      abandonEllipse(true);
      symmetryDrag.current = null;
      setSymmetryDraft(null);
      beginWarp();
      if (warpRef.current) {
        setTool("warp");
        mirrorWarp("y");
      }
      return;
    }
    if (!readyRef.current || askRef.current || canvasRef.current || trimRef.current || floatMoveRef.current?.mode === "menu") return;
    if (floatMoveRef.current) confirmFloat();
    if (denyHidden()) return;
    const tab = currentTab();
    if (!tab) return;
    const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    if (!layer) return;
    abandonEllipse(true);
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    if (layer.kind === "image") {
      if (layer.imgW < 1 || layer.imgH < 2 || layer.pixels.length < layer.imgW * layer.imgH * 4) return;
      const pixels = new Uint8ClampedArray(layer.pixels);
      if (!flipBufferVertical(pixels, layer.imgW, layer.imgH) || !buffersDiffer(pixels, layer.pixels)) return;
      rememberEdit({ mode: "layers", ids: [layer.id] });
      layer.pixels = pixels;
      layer.png = "";
    } else {
      const source = pixelsRef.current;
      if (source.length < widthNow * heightNow * 4) return;
      const pixels = new Uint8ClampedArray(source);
      if (!flipBufferVertical(pixels, widthNow, heightNow) || !buffersDiffer(pixels, source)) return;
      rememberEdit({ mode: "layers", ids: [layer.id] });
      layer.pixels = pixels;
      layer.png = "";
      pixelsRef.current = pixels;
      tab.pixels = pixels;
    }
    tab.pngDirty = true;
    const partial = pixelPartial(tab);
    alphaUsedRef.current = partial;
    tab.alphaUsed = partial;
    setAlphaUsed(partial);
    if (!alphaEditRef.current) refreshUsed();
    paint();
    scheduleSave();
  };

  const stageBlob = async (blob: Blob, name?: string, sourceId?: string | null) => {
    if (reducePreviewRef.current) {
      notify("減色プレビュー中は画像を取り込みません。生成かキャンセルのあとで試してください。");
      return;
    }
    if (askRef.current?.kind === "blank") {
      notify("キャンバスの確認が終わるまで、画像は取り込みません。ピクセルキャンバスは変えていません。");
      return;
    }
    const decoded = await rgbaFromBlob(blob);
    if (!decoded) {
      notify("この画像は読み取れません。ピクセルキャンバスは変えていません。");
      return;
    }
    const originName = name?.trim() ?? "";
    setImportEdge(64);
    setAsk({
      kind: "import",
      width: decoded.width,
      height: decoded.height,
      rgba: decoded.rgba,
      dotFit: isDotStillName(name),
      origin: originName || sourceId ? { id: sourceId ?? null, name: originName } : null,
    });
  };

  const stageLibrary = async (imageId: string, name?: string) => {
    if (libraryStageRef.current === imageId) return;
    if (askRef.current?.kind === "import" && askRef.current.origin?.id === imageId) return;
    libraryStageRef.current = imageId;
    try {
      const blob = await readPixels(imageId, "original");
      if (libraryStageRef.current !== imageId) return;
      if (!blob || blob.size < 1) {
        notify("この画像は読み取れません。ピクセルキャンバスは変えていません。");
        return;
      }
      await stageBlob(blob, name, imageId);
    } finally {
      const token = imageId;
      window.setTimeout(() => {
        if (libraryStageRef.current === token) libraryStageRef.current = null;
      }, 0);
    }
  };

  const exportPixels = () => {
    const tab = currentTab();
    const widthNow = sizeRef.current;
    const heightNow = heightRef.current;
    let override = pixelsRef.current;
    const warpNow = warpRef.current;
    const image = activeImage();
    if (!image && warpNow && warpNow.tabId === activeIdRef.current && warpNow.base.length === widthNow * heightNow * 4) {
      override = warpPixels(warpNow.base, spanRef.current, warpNow.clip, warpNow.ox, warpNow.oy, warpNow, null, warpSample("final")).data;
    }
    const flat = tab
      ? compositePixelLayers(tab.layers, widthNow, heightNow, image ? null : { id: tab.activeLayerId, pixels: override }, { guides: false })
      : override;
    const partial = pixelPartial(tab);
    return partial && !alphaOnRef.current ? bakeOpaque(flat) : flat;
  };

  const copyPng = async () => {
    if (!readyRef.current) {
      notify("ピクセルキャンバスの準備ができるまでコピーできません。");
      return;
    }
    const clip = navigator.clipboard;
    if (!clip || typeof clip.write !== "function" || typeof ClipboardItem === "undefined") {
      notify("この環境では画像をクリップボードにコピーできません。ピクセルキャンバスの内容は変えていません。");
      return;
    }
    const pending = pngBlobRect(exportPixels(), sizeRef.current, heightRef.current).then((blob) => {
      if (!blob) throw new Error("empty");
      return blob;
    });
    try {
      await clip.write([new ClipboardItem({ "image/png": pending as unknown as Blob })]);
      notify("ピクセルキャンバスをコピーしました。");
    } catch {
      notify("クリップボードへのコピーに失敗しました。ピクセルキャンバスの内容は変えていません。");
    }
  };

  const savePng = async () => {
    if (saveLock.current) return;
    if (!readyRef.current) {
      notify("ピクセルキャンバスの準備ができるまで保存できません。");
      return;
    }
    const pick = pngSavePicker();
    if (!pick) {
      notify("この環境では保存先を選べません。ピクセルキャンバスの内容は変えていません。");
      return;
    }
    saveLock.current = true;
    const pending = pngBlobRect(exportPixels(), sizeRef.current, heightRef.current);
    try {
      let handle: SaveHandle;
      try {
        handle = await pick({
          suggestedName: `pixel-${sizeRef.current}x${heightRef.current}.png`,
          types: [{ description: "PNG", accept: { "image/png": [".png"] } }],
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        notify("保存先を選べませんでした。ピクセルキャンバスの内容は変えていません。");
        return;
      }
      const blob = await pending;
      if (!blob) {
        notify("ピクセルキャンバスを画像にできませんでした。内容は変えていません。");
        return;
      }
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      notify("ピクセルキャンバスを保存しました。");
    } catch {
      notify("ピクセルキャンバスを保存できませんでした。内容は変えていません。");
    } finally {
      saveLock.current = false;
    }
  };

  /** Visible layers only. A warp, resize, or trim preview is not baked in. */
  const folderPixels = () => {
    const width = sizeRef.current;
    const height = heightRef.current;
    const tab = currentTab();
    const activePixels = pixelsRef.current;
    if (!tab || tab.layers.length === 0) return activePixels;
    const pixelVisible = tab.layers.filter((layer) => layer.visible && layer.kind !== "image");
    if (pixelVisible.length === 1) {
      const only = pixelVisible[0];
      if (only && only.opacity >= 100) {
        const src = only.id === tab.activeLayerId ? activePixels : only.pixels;
        if (src && src.length >= width * height * 4) return src;
      }
    }
    return compositePixelLayers(tab.layers, width, height, activeImage() ? null : { id: tab.activeLayerId, pixels: activePixels }, { guides: false });
  };

  const addToFolder = async (scale: number) => {
    if (folderLock.current) {
      notify("拡大画像を追加しています。");
      return;
    }
    folderLock.current = true;
    try {
      if (!readyRef.current) {
        notify("ピクセルキャンバスの準備ができるまでフォルダには追加できません。");
        return;
      }
      if (!isPixelExportScale(scale)) {
        notify("拡大画像を作れなかったので、フォルダには追加していません。");
        return;
      }
      const tab = currentTab();
      const width = sizeRef.current;
      const height = heightRef.current;
      if (!tab || width < 1 || height < 1) {
        notify("拡大画像を作れなかったので、フォルダには追加していません。");
        return;
      }
      const scaled = scalePixelsNearest(folderPixels(), width, height, scale);
      const outW = width * scale;
      const outH = height * scale;
      if (scaled.length < outW * outH * 4) {
        notify("拡大画像を作れなかったので、フォルダには追加していません。");
        return;
      }
      const bytes = await encodeRgbaPng(scaled, outW, outH);
      if (!bytes) {
        notify("拡大画像を作れなかったので、フォルダには追加していません。");
        return;
      }
      const origin = tab.origin;
      await addPixelScaled({
        png: new Blob([new Uint8Array(bytes)], { type: "image/png" }),
        sourceId: origin?.id ?? null,
        baseName: origin?.name || tab.name || "pixel",
        scale,
      });
    } catch {
      notify("拡大画像を作れなかったので、フォルダには追加していません。");
    } finally {
      folderLock.current = false;
    }
  };

  const projectDocFromTab = (tab: TabLive): PixelProject => {
    const live = tab.id === activeIdRef.current;
    const width = live ? sizeRef.current : tab.width;
    const height = live ? heightRef.current : tab.height;
    const layers = tab.layers.map((layer) => {
      const planeW = layer.kind === "image" ? layer.imgW : width;
      const planeH = layer.kind === "image" ? layer.imgH : height;
      const source = layer.kind !== "image" && live && layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels;
      const need = planeW * planeH * 4;
      const pixels = source.length >= need ? new Uint8ClampedArray(source.subarray(0, need)) : createPixels(planeW, planeH);
      return {
        id: layer.id,
        name: layer.name,
        visible: layer.visible,
        opacity: layer.opacity,
        kind: layer.kind,
        x: layer.kind === "image" ? layer.x : 0,
        y: layer.kind === "image" ? layer.y : 0,
        width: planeW,
        height: planeH,
        pixels,
        rest: layer.kind === "image" ? null : cloneRest(layer.rest),
        picks: layer.kind === "image" ? undefined : layer.picks?.map(clonePickMarker),
      };
    });
    const active = Math.max(0, tab.layers.findIndex((layer) => layer.id === tab.activeLayerId));
    const symmetry = live ? symmetryRef.current : tab.symmetry;
    return {
      version: 1,
      name: tab.name,
      width,
      height,
      active,
      alphaOn: live ? alphaOnRef.current : tab.alphaOn,
      alphaUsed: live ? alphaUsedRef.current : tab.alphaUsed,
      extracted: live ? extractedRef.current : tab.extracted,
      used: (live ? usedRef.current : tab.used).map((color) => ({ r: color.r, g: color.g, b: color.b, a: color.a })),
      color: live ? colorRef.current : tab.color,
      zoom: live ? zoomPickRef.current : tab.zoom,
      panX: live ? panRef.current.x : tab.panX,
      panY: live ? panRef.current.y : tab.panY,
      symmetry: symmetry ? { ...symmetry } : null,
      selection: clonePixelSelection(live ? selectionRef.current : tab.select),
      originName: tab.origin?.name ?? "",
      originId: tab.origin?.id ?? null,
      picksBasis: tab.picksBasis,
      reduced: cloneReducedPalette(live ? reducedRef.current : tab.reduced),
      reducedOn: live ? reducedOnRef.current : tab.reducedOn,
      layers,
    };
  };

  const rememberProject = (tabId: string, name: string, handle: SaveHandle | null) => {
    const tab = tabsRef.current.find((entry) => entry.id === tabId);
    if (!tab) return;
    tab.projectName = name;
    if (handle) projectLinks.current.set(tabId, { name, handle });
    scheduleSave();
  };

  const writeProjectBytes = async (tabId: string, bytes: Uint8Array, suggested: string, handle: SaveHandle | null) => {
    let target = handle;
    let name = suggested;
    if (!target) {
      const pick = pngSavePicker();
      if (!pick) {
        const blob = new Blob([new Uint8Array(bytes)], { type: "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = suggested;
        link.click();
        URL.revokeObjectURL(url);
        rememberProject(tabId, suggested, null);
        notify("プロジェクトを保存しました。");
        return;
      }
      try {
        target = await pick({ suggestedName: suggested, types: [PROJECT_FILE_TYPE] });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        notify("保存先を選べませんでした。キャンバスの内容は変えていません。");
        return;
      }
      if (target.name) name = target.name;
    }
    try {
      const writable = await target.createWritable();
      await writable.write(new Blob([new Uint8Array(bytes)], { type: "application/octet-stream" }));
      await writable.close();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      notify("プロジェクトを保存できませんでした。キャンバスの内容は変えていません。");
      return;
    }
    rememberProject(tabId, name, target);
    notify("プロジェクトを保存しました。");
  };

  const saveProject = async () => {
    if (projectLock.current) return;
    if (!readyRef.current) {
      notify("ピクセルキャンバスの準備ができるまで保存できません。");
      return;
    }
    if (askRef.current) return;
    const tab = currentTab();
    if (!tab) return;
    const doc = projectDocFromTab(tab);
    const suggested = pixelProjectFileName(tab.projectName || tab.origin?.name || tab.name);
    projectLock.current = true;
    try {
      const bytes = await encodePixelProject(doc);
      const link = projectLinks.current.get(tab.id);
      if (link?.handle) {
        projectSaveRef.current = { tabId: tab.id, bytes, name: link.name || suggested };
        setAsk({ kind: "project", name: link.name || suggested });
        return;
      }
      await writeProjectBytes(tab.id, bytes, suggested, null);
    } catch (error) {
      const message = error instanceof PixelProjectError ? error.message : "プロジェクトを保存できませんでした";
      notify(`${message}。キャンバスの内容は変えていません。`);
    } finally {
      if (!projectSaveRef.current) projectLock.current = false;
    }
  };

  const finishProjectAsk = () => {
    projectSaveRef.current = null;
    projectLock.current = false;
    setAsk(null);
  };

  const overwriteSavedProject = async () => {
    const pending = projectSaveRef.current;
    const link = pending ? projectLinks.current.get(pending.tabId) : null;
    if (!pending || !link?.handle) {
      finishProjectAsk();
      return;
    }
    setAsk(null);
    try {
      await writeProjectBytes(pending.tabId, pending.bytes, link.name, link.handle);
    } finally {
      projectSaveRef.current = null;
      projectLock.current = false;
    }
  };

  const saveProjectElsewhere = async () => {
    const pending = projectSaveRef.current;
    if (!pending) {
      finishProjectAsk();
      return;
    }
    setAsk(null);
    try {
      await writeProjectBytes(pending.tabId, pending.bytes, pixelProjectFileName(pending.name), null);
    } finally {
      projectSaveRef.current = null;
      projectLock.current = false;
    }
  };

  const tabFromProject = (doc: PixelProject, tabName: string, fileName: string): TabLive => {
    const width = doc.width;
    const height = doc.height;
    const layers: PixelLayer[] = doc.layers.map((layer) => {
      if (layer.kind === "image") {
        return {
          id: layer.id && layer.id.trim() ? layer.id.trim().slice(0, 80) : layerId(),
          name: layer.name.slice(0, 24) || "画像",
          visible: layer.visible,
          opacity: clampLayerOpacity(layer.opacity),
          kind: "image",
          x: layer.x,
          y: layer.y,
          imgW: layer.width,
          imgH: layer.height,
          pixels: layer.pixels,
          png: "",
          rest: null,
          restPng: "",
        };
      }
      return {
        id: layer.id && layer.id.trim() ? layer.id.trim().slice(0, 80) : layerId(),
        name: layer.name.slice(0, 24) || nextPixelLayerName([]),
        visible: layer.visible,
        opacity: clampLayerOpacity(layer.opacity),
        kind: "pixel",
        x: 0,
        y: 0,
        imgW: width,
        imgH: height,
        pixels: layer.pixels.length >= width * height * 4 ? layer.pixels : createPixels(width, height),
        png: "",
        rest: cloneRest(layer.rest),
        restPng: "",
        picks: layer.picks?.map(clonePickMarker),
      };
    });
    if (!layers.some((layer) => layer.kind !== "image")) layers.push(makeLayer(width, height));
    const index = doc.active >= 0 && doc.active < doc.layers.length ? doc.active : 0;
    const active = layers[index] ?? layers[0]!;
    const pixelTarget = active.kind !== "image" ? active : (layers.find((layer) => layer.kind !== "image") ?? active);
    const originName = doc.originName.trim();
    const square: PixelSize = width === height && isPixelSize(width) ? width : 64;
    return {
      id: `pix-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9)}`,
      name: tabName,
      size: square,
      width,
      height,
      pixels: pixelTarget.pixels,
      layers,
      activeLayerId: active.id,
      alphaOn: doc.alphaOn,
      alphaUsed: doc.alphaUsed,
      extracted: doc.extracted,
      used: doc.used.map((color) => ({ ...color })),
      color: doc.color,
      zoom: doc.zoom,
      panX: doc.panX,
      panY: doc.panY,
      png: "",
      pngDirty: true,
      select: clonePixelSelection(doc.selection),
      symmetry: doc.symmetry ? { ...doc.symmetry } : null,
      origin: originName || doc.originId ? { id: doc.originId, name: originName } : null,
      projectName: fileName,
      picksBasis: doc.picksBasis ? { ...doc.picksBasis } : null,
      reduced: cloneReducedPalette(doc.reduced ?? null),
      reducedOn: doc.reducedOn === true,
      reducedInitial: null,
    };
  };

  const ingestProject = async (file: File, handle: SaveHandle | null) => {
    if (file.size > PIXEL_PROJECT_MAX_BYTES) {
      notify("ファイルが大きすぎます。開いているタブは変えていません。");
      return;
    }
    let doc: PixelProject;
    try {
      doc = await decodePixelProject(new Uint8Array(await file.arrayBuffer()));
    } catch (error) {
      const message = error instanceof PixelProjectError ? error.message : "プロジェクトの内容が壊れています";
      notify(`${message}。開いているタブは変えていません。`);
      return;
    }
    if (!readyRef.current) return;
    const fileName = file.name.trim() || handle?.name || "pixel.pdxpixel";
    const taken = tabsRef.current.map((entry) => entry.name);
    const stored = doc.name.trim().slice(0, PIXEL_TAB_NAME_MAX);
    const tabName = stored ? (taken.includes(stored) ? duplicatePixelTabName(stored, taken) : stored) : pixelProjectTabName(fileName, taken);
    const tab = tabFromProject(doc, tabName, fileName);
    storeActive();
    tabsRef.current = [...tabsRef.current, tab];
    if (handle?.createWritable) projectLinks.current.set(tab.id, { name: handle.name || fileName, handle });
    showTab(tab);
    if (doc.zoom != null) {
      const next = clampZoom(doc.zoom);
      setZoomPick(next);
      setPan({ x: doc.panX, y: doc.panY });
    } else {
      fitCanvas();
    }
    chooseColor(doc.color);
    syncSheet();
    scheduleSave();
    notify("プロジェクトを新しいタブで開きました。");
  };

  const openProject = async () => {
    if (projectLock.current || askRef.current) return;
    if (!readyRef.current) {
      notify("ピクセルキャンバスの準備ができるまで読み込めません。");
      return;
    }
    const pick = projectOpenPicker();
    if (!pick) {
      projectFileRef.current?.click();
      return;
    }
    projectLock.current = true;
    try {
      let handle: SaveHandle;
      try {
        const handles = await pick({ multiple: false, types: [PROJECT_FILE_TYPE] });
        const first = handles[0];
        if (!first?.getFile) {
          notify("プロジェクトを読み込めませんでした。開いているタブは変えていません。");
          return;
        }
        handle = first;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        notify("プロジェクトを読み込めませんでした。開いているタブは変えていません。");
        return;
      }
      const file = await handle.getFile!();
      await ingestProject(file, handle);
    } catch {
      notify("プロジェクトを読み込めませんでした。開いているタブは変えていません。");
    } finally {
      projectLock.current = false;
    }
  };

  const actionsRef = useRef({ copy: copyPng, save: savePng, file: stageBlob, library: stageLibrary, folder: addToFolder, projectSave: saveProject, projectOpen: openProject });
  actionsRef.current = { copy: copyPng, save: savePng, file: stageBlob, library: stageLibrary, folder: addToFolder, projectSave: saveProject, projectOpen: openProject };

  useEffect(() => {
    const onSave = () => void actionsRef.current.save();
    const onCopy = () => void actionsRef.current.copy();
    const onFile = (event: Event) => {
      const file = (event as CustomEvent<{ file?: Blob & { name?: string } }>).detail?.file;
      if (file) void actionsRef.current.file(file, file.name);
    };
    const onLibrary = (event: Event) => {
      const detail = (event as CustomEvent<{ imageId?: string; name?: string }>).detail;
      if (detail?.imageId) void actionsRef.current.library(detail.imageId, detail.name);
    };
    const onFolder = (event: Event) => {
      const scale = (event as CustomEvent<{ scale?: number }>).detail?.scale;
      if (typeof scale === "number") void actionsRef.current.folder(scale);
    };
    const onProjectSave = () => void actionsRef.current.projectSave();
    const onProjectOpen = () => void actionsRef.current.projectOpen();
    window.addEventListener("komacho-pixel-save", onSave);
    window.addEventListener("komacho-pixel-copy", onCopy);
    window.addEventListener("komacho-pixel-file", onFile);
    window.addEventListener("komacho-pixel-library", onLibrary);
    window.addEventListener("komacho-pixel-folder", onFolder);
    window.addEventListener("komacho-pixel-project-save", onProjectSave);
    window.addEventListener("komacho-pixel-project-open", onProjectOpen);
    return () => {
      window.removeEventListener("komacho-pixel-save", onSave);
      window.removeEventListener("komacho-pixel-copy", onCopy);
      window.removeEventListener("komacho-pixel-file", onFile);
      window.removeEventListener("komacho-pixel-library", onLibrary);
      window.removeEventListener("komacho-pixel-folder", onFolder);
      window.removeEventListener("komacho-pixel-project-save", onProjectSave);
      window.removeEventListener("komacho-pixel-project-open", onProjectOpen);
    };
  }, []);

  const fitStageView = (canvasW: number, canvasH: number) => {
    const stage = stageRef.current;
    if (!stage || canvasW < 1 || canvasH < 1) return;
    const availW = stage.clientWidth;
    const availH = stage.clientHeight;
    if (availW < 1 || availH < 1) return;
    let next = fitPixelHeight(availH, canvasH);
    if (next * canvasW > availW) next = fitPixelZoom(availW, canvasW);
    zoomRef.current = next;
    zoomPickRef.current = next;
    setZoomPick(next);
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
    const tab = currentTab();
    if (tab) {
      tab.zoom = next;
      tab.panX = 0;
      tab.panY = 0;
    }
  };

  const fitCanvas = () => {
    const fitted = fitPixelZoom(spaceRef.current, Math.max(sizeRef.current, heightRef.current));
    zoomPickRef.current = fitted;
    setZoomPick(fitted);
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
  };

  const installFitImport = (data: Uint8ClampedArray, origin: PixelOrigin) => {
    rememberEdit();
    const colors = collectUsedColors(data, spanRef.current);
    const tab = currentTab();
    if (tab) {
      const solo = soloLayers(data);
      tab.layers = solo.layers;
      tab.activeLayerId = solo.activeLayerId;
      tab.pixels = data;
      tab.pngDirty = true;
      tab.origin = cloneOrigin(origin);
    }
    pixelsRef.current = data;
    extractedRef.current = true;
    usedRef.current = colors;
    const partial = hasPartialAlpha(data);
    alphaUsedRef.current = partial || alphaUsedRef.current;
    if (partial) alphaOnRef.current = true;
    setExtracted(true);
    setUsed(colors);
    setAlphaUsed(alphaUsedRef.current);
    setAlphaOn(alphaOnRef.current);
    alphaEditRef.current = false;
    setAlphaEdit(false);
    rememberSelection(null);
    const first = colors[0];
    if (first) chooseColor({ r: first.r, g: first.g, b: first.b });
    fitStageView(sizeRef.current, heightRef.current);
    storeActive();
    clearMultiRef();
    syncLayers();
    setImportDetail(null);
    setAsk(null);
    setRev((value) => value + 1);
    scheduleSave();
  };

  const installNewImport = (data: Uint8ClampedArray, square: number, origin: PixelOrigin) => {
    storeActive();
    const tab = makeTab(square, tabsRef.current.map((entry) => entry.name));
    const colors = collectUsedColors(data, square);
    const solo = soloLayers(data);
    tab.layers = solo.layers;
    tab.activeLayerId = solo.activeLayerId;
    tab.pixels = data;
    tab.extracted = true;
    tab.used = colors;
    tab.alphaUsed = hasPartialAlpha(data);
    tab.alphaOn = true;
    tab.pngDirty = true;
    tab.origin = cloneOrigin(origin);
    tabsRef.current = [...tabsRef.current, tab];
    showTab(tab);
    fitStageView(square, square);
    syncSheet();
    setImportDetail(null);
    setAsk(null);
    scheduleSave();
  };

  const confirmAsk = () => {
    const current = askRef.current;
    if (!current || !readyRef.current) return;
    if (reducePreviewRef.current && current.kind !== "project") return;
    if (current.kind === "project") return;
    if (current.kind === "close") {
      const list = tabsRef.current;
      if (list.length <= 1) {
        const only = list[0];
        if (only) {
          histories.current.set(only.id, { undo: [], redo: [] });
          selectHistories.current.set(only.id, { undo: [], redo: [] });
          dimHistories.current.set(only.id, { undo: [], redo: [] });
          setHistRev((value) => value + 1);
          const blank = createPixels(only.width, only.height);
          const solo = soloLayers(blank);
          only.layers = solo.layers;
          only.activeLayerId = solo.activeLayerId;
          only.pixels = blank;
          only.alphaOn = true;
          only.alphaUsed = false;
          only.extracted = false;
          only.used = [];
          only.zoom = null;
          only.panX = 0;
          only.panY = 0;
          only.png = "";
          only.pngDirty = true;
          only.select = null;
          only.origin = null;
          only.projectName = "";
          projectLinks.current.delete(only.id);
          showTab(only);
          chooseColor(PIXEL_DEFAULT_INDEX);
        }
      } else {
        const index = list.findIndex((tab) => tab.id === current.id);
        const next = list.filter((tab) => tab.id !== current.id);
        histories.current.delete(current.id);
        selectHistories.current.delete(current.id);
        dimHistories.current.delete(current.id);
        projectLinks.current.delete(current.id);
        tabsRef.current = next;
        if (current.id === activeIdRef.current) {
          const pick = next[Math.max(0, index - 1)] ?? next[0];
          if (pick) {
            showTab(pick);
            fitCanvas();
          }
        }
      }
      syncSheet();
      setAsk(null);
      scheduleSave();
      return;
    }
    if (current.kind === "blank") {
      if (current.size !== sizeRef.current || current.size !== heightRef.current) {
        const id = activeIdRef.current;
        if (id) histories.current.set(id, { undo: [], redo: [] });
        if (id) selectHistories.current.set(id, { undo: [], redo: [] });
        if (id) dimHistories.current.set(id, { undo: [], redo: [] });
        setHistRev((value) => value + 1);
      } else rememberEdit();
      assignGrid(current.size, current.size);
      const pixels = createPixels(current.size);
      const tab = currentTab();
      if (tab) {
        const solo = soloLayers(pixels);
        tab.layers = solo.layers;
        tab.activeLayerId = solo.activeLayerId;
        tab.pixels = pixels;
        tab.pngDirty = true;
        tab.origin = null;
      }
      pixelsRef.current = pixels;
      extractedRef.current = false;
      usedRef.current = [];
      alphaUsedRef.current = false;
      alphaOnRef.current = true;
      alphaEditRef.current = false;
      setExtracted(false);
      setUsed([]);
      setAlphaUsed(false);
      setAlphaOn(true);
      setAlphaEdit(false);
      chooseColor(PIXEL_DEFAULT_INDEX);
      rememberSelection(null);
    } else {
      const data = blitContain(current.rgba, current.width, current.height, sizeRef.current, heightRef.current);
      installFitImport(data, current.origin);
      return;
    }
    storeActive();
    clearMultiRef();
    syncLayers();
    setAsk(null);
    setRev((value) => value + 1);
    scheduleSave();
  };

  const dismissAsk = () => {
    if (askRef.current?.kind === "project") {
      projectSaveRef.current = null;
      projectLock.current = false;
    }
    setImportDetail(null);
    setAsk(null);
  };

  const confirmImportAsNew = () => {
    const current = askRef.current;
    if (!current || current.kind !== "import" || !readyRef.current) return;
    const square = clampCanvasEdge(importEdge);
    if (square == null || !newCanvasSize(square, square)) {
      notify("このサイズでは新しいキャンバスを作れません。今のキャンバスは変えていません。");
      return;
    }
    installNewImport(blitContain(current.rgba, current.width, current.height, square, square), square, current.origin);
  };

  const openImportDetail = () => {
    if (askRef.current?.kind !== "import") return;
    setImportDetail({
      mode: "fit",
      edge: importEdge,
      brightness: 0,
      contrast: 0,
      value: false,
      edgeOn: false,
      edgeStrength: 100,
    });
  };

  const runImportDetail = () => {
    const current = askRef.current;
    const detail = importDetail;
    if (!current || current.kind !== "import" || !detail || !readyRef.current) return;
    const fitted = detail.mode === "fit";
    const square = fitted ? null : clampCanvasEdge(detail.edge);
    if (!fitted && (square == null || !newCanvasSize(square, square))) {
      notify("このサイズでは新しいキャンバスを作れません。今のキャンバスは変えていません。");
      return;
    }
    const dstW = fitted ? sizeRef.current : square;
    const dstH = fitted ? heightRef.current : square;
    if (dstW == null || dstH == null) return;
    const data = composeImportedDots(current.rgba, current.width, current.height, dstW, dstH, importDotTune(detail));
    if (fitted) installFitImport(data, current.origin);
    else installNewImport(data, dstW, current.origin);
  };

  useLayoutEffect(() => {
    const canvas = importPreviewCanvas.current;
    const current = askRef.current;
    if (!importDetail || !canvas || !current || current.kind !== "import") return;
    const fitted = importDetail.mode === "fit";
    const square = fitted ? null : clampCanvasEdge(importDetail.edge);
    const dstW = fitted ? size : square;
    const dstH = fitted ? height : square;
    if (dstW == null || dstH == null || dstW < 1 || dstH < 1) return;
    const data = composeImportedDots(current.rgba, current.width, current.height, dstW, dstH, importDotTune(importDetail));
    paintPixelPreview(canvas, data, dstW, dstH);
  }, [importDetail, size, height]);

  const openTab = (id: string) => {
    if (!readyRef.current || askRef.current || id === activeIdRef.current) return;
    if (recolorDraftRef.current) return;
    if (floatMoveRef.current?.mode === "menu") return;
    if (floatMoveRef.current) confirmFloat();
    storeActive();
    const tab = tabsRef.current.find((entry) => entry.id === id);
    if (!tab) return;
    showTab(tab);
    fitCanvas();
  };
  openTabRef.current = openTab;

  useEffect(() => {
    const end = () => setGifOver(false);
    window.addEventListener("dragend", end);
    return () => window.removeEventListener("dragend", end);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) return;
      }
      if (tabRenameIdRef.current || folderRenameIdRef.current || renameIdRef.current) return;
      if (recolorDraftRef.current) return;
      if (!readyRef.current || askRef.current) return;
      if (pickModeRef.current) return;
      if (pasteRef.current || warpRef.current || trimRef.current || floatMoveRef.current) return;
      if (document.querySelector("[role='dialog'][data-state='open'], [role='alertdialog']")) return;
      const tabs = sheetRef.current.filter((row) => row.kind === "tab").map((row) => row.id);
      const index = tabs.indexOf(activeIdRef.current);
      if (index < 0) return;
      const next = event.key === "ArrowUp" ? index - 1 : index + 1;
      event.preventDefault();
      const id = tabs[next];
      if (!id) return;
      openTabRef.current(id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!tabMenu) return;
    let hold = false;
    const close = (event: Event) => {
      if (event.type === "scroll") {
        const target = event.target;
        if (!(target instanceof Element) || !target.closest(".pixel-tabs, .pixel-tab-board")) return;
        if (hold) return;
        setTabMenu(null);
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest(".pixel-tab-menu")) {
        hold = true;
        return;
      }
      setTabMenu(null);
    };
    const release = () => {
      hold = false;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTabMenu(null);
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [tabMenu]);

  useEffect(() => {
    if (!layerMenu) return;
    const close = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".pixel-layer-menu")) return;
      setLayerMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLayerMenu(null);
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [layerMenu]);

  useEffect(() => {
    if (!reduceMenu) return;
    const close = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".pixel-layer-menu")) return;
      setReduceMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReduceMenu(null);
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [reduceMenu]);

  useEffect(() => {
    if (!markerMenu) return;
    const close = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".pixel-marker-menu")) return;
      setMarkerMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMarkerMenu(null);
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [markerMenu]);

  useEffect(() => {
    if (!gifAsk || gifAsk.busy) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setGifAsk((current) => (current && !current.busy ? null : current));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gifAsk]);

  const reorderTab = (id: string, drop: PixelTabDrop | null) => {
    if (!drop || askRef.current) return;
    const next = movePixelTab(foldersRef.current, orderRef.current, id, drop);
    if (!next) return;
    foldersRef.current = next.folders;
    orderRef.current = next.order;
    syncSheet();
    flushLayout();
    scheduleSave();
  };

  const tabGapDrop = (scroller: HTMLElement, y: number): PixelTabDrop | null => {
    const rows = [...scroller.querySelectorAll("[data-pixel-tab], [data-pixel-folder]")].filter((row): row is HTMLElement => row instanceof HTMLElement);
    let above: HTMLElement | null = null;
    for (const row of rows) {
      if (row.getBoundingClientRect().bottom <= y + 0.5) above = row;
      else break;
    }
    if (!above) return null;
    const aboveTab = above.dataset.pixelTab;
    if (aboveTab && above.classList.contains("is-nested")) return { kind: "after", id: aboveTab };
    const last = rows[rows.length - 1];
    if (above === last && y > above.getBoundingClientRect().bottom) return { kind: "end" };
    if (aboveTab) return { kind: "after", id: aboveTab };
    return null;
  };

  const tabUnder = (x: number, y: number): PixelTabDrop | null => {
    const hit = document.elementFromPoint(x, y);
    if (!(hit instanceof Element)) return null;
    const folder = hit.closest("[data-pixel-folder]");
    if (folder instanceof HTMLElement && folder.dataset.pixelFolder) {
      const rect = folder.getBoundingClientRect();
      if (y <= rect.top + 8) return { kind: "before", id: folder.dataset.pixelFolder };
      return { kind: "into", folderId: folder.dataset.pixelFolder };
    }
    const tab = hit.closest("[data-pixel-tab]");
    if (tab instanceof HTMLElement && tab.dataset.pixelTab) {
      const rect = tab.getBoundingClientRect();
      const id = tab.dataset.pixelTab;
      if (y >= rect.top + rect.height / 2) return { kind: "after", id };
      return { kind: "before", id };
    }
    const scroller = hit.closest(".pixel-tabs");
    if (scroller instanceof HTMLElement) return tabGapDrop(scroller, y);
    return null;
  };

  const showTabDrop = (drop: PixelTabDrop | null, movingId: string) => {
    if (drop?.kind === "into" && foldersRef.current.some((folder) => folder.id === movingId)) {
      return { kind: "before" as const, id: drop.folderId };
    }
    return drop;
  };

  const onTabNameDown = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0 || askRef.current || tabRenameIdRef.current || folderRenameIdRef.current) return;
    suppressTabClick.current = false;
    tabEdge.current.stop();
    tabDrag.current = { id, x: event.clientX, y: event.clientY, moved: false };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* the pointer still ends on pointerup */
    }
  };

  const onTabNameMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = tabDrag.current;
    if (!drag || drag.id !== event.currentTarget.dataset.pixelName) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    drag.moved = true;
    const over = showTabDrop(tabUnder(event.clientX, event.clientY), drag.id);
    tabOverRef.current = over;
    setTabOver((current) => (JSON.stringify(current) === JSON.stringify(over) ? current : over));
    const scroller = event.currentTarget.closest(".pixel-tabs");
    tabEdge.current.track(scroller instanceof HTMLElement ? scroller : null, event.clientX, event.clientY, () => {
      const next = showTabDrop(tabUnder(event.clientX, event.clientY), drag.id);
      tabOverRef.current = next;
      setTabOver((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    });
  };

  const onTabNameUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = tabDrag.current;
    const before = tabOverRef.current ?? showTabDrop(tabUnder(event.clientX, event.clientY), drag?.id ?? "");
    tabDrag.current = null;
    tabOverRef.current = null;
    tabEdge.current.stop();
    setTabOver(null);
    if (!drag || drag.id !== event.currentTarget.dataset.pixelName) return;
    if (!drag.moved) return;
    suppressTabClick.current = true;
    reorderTab(drag.id, before);
  };

  const commitTabName = (id: string, value: string) => {
    if (tabRenameCancel.current) {
      tabRenameCancel.current = false;
      setTabRenameId(null);
      return;
    }
    const tab = tabsRef.current.find((entry) => entry.id === id);
    const name = value.trim().slice(0, PIXEL_TAB_NAME_MAX);
    setTabRenameId(null);
    if (!tab || !name || name === tab.name) return;
    tab.name = name;
    syncSheet();
    scheduleSave();
  };
  commitTabNameRef.current = commitTabName;

  const commitFolderName = (id: string, value: string) => {
    if (tabRenameCancel.current) {
      tabRenameCancel.current = false;
      setFolderRenameId(null);
      return;
    }
    const folder = foldersRef.current.find((entry) => entry.id === id);
    const name = value.trim().slice(0, PIXEL_TAB_NAME_MAX);
    setFolderRenameId(null);
    if (!folder || !name || name === folder.name) return;
    folder.name = name;
    syncSheet();
    flushLayout();
    scheduleSave();
  };

  const beginTabRename = (id: string) => {
    if (!readyRef.current || askRef.current) return;
    tabRenameCancel.current = false;
    tabDrag.current = null;
    tabOverRef.current = null;
    tabEdge.current.stop();
    setTabOver(null);
    setTabMenu(null);
    setFolderRenameId(null);
    setTabRenameId(id);
  };

  const beginFolderRename = (id: string) => {
    if (!readyRef.current || askRef.current) return;
    tabRenameCancel.current = false;
    tabDrag.current = null;
    tabOverRef.current = null;
    tabEdge.current.stop();
    setTabOver(null);
    setTabMenu(null);
    setTabRenameId(null);
    setFolderRenameId(id);
  };

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const tabId = tabRenameIdRef.current;
      const folderId = folderRenameIdRef.current;
      if (!tabId && !folderId) {
        swallowTabClickRef.current = false;
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest("input.pixel-tab-name")) return;
      const input = document.querySelector<HTMLInputElement>("input.pixel-tab-name");
      if (!input) return;
      swallowTabClickRef.current = true;
      event.preventDefault();
      event.stopPropagation();
      if (folderId) commitFolderName(folderId, input.value);
      else if (tabId) commitTabNameRef.current(tabId, input.value);
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      const input = document.querySelector<HTMLInputElement>("input.pixel-tab-name");
      const inside = target instanceof Element && !!target.closest("input.pixel-tab-name");
      if (input && !inside && (tabRenameIdRef.current || folderRenameIdRef.current)) {
        swallowTabClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
        if (folderRenameIdRef.current) commitFolderName(folderRenameIdRef.current, input.value);
        else if (tabRenameIdRef.current) commitTabNameRef.current(tabRenameIdRef.current, input.value);
        return;
      }
      if (!swallowTabClickRef.current) return;
      swallowTabClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  const addTab = () => {
    if (!readyRef.current || askRef.current) return;
    storeActive();
    const tab = makeTab(newTabEdge(sizeRef.current, heightRef.current), tabsRef.current.map((entry) => entry.name));
    tabsRef.current = [...tabsRef.current, tab];
    showTab(tab);
    syncSheet();
    scheduleSave();
  };

  const addFolder = () => {
    if (!readyRef.current || askRef.current) return;
    const folder: PixelTabFolder = {
      id: `fld-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9)}`,
      name: nextPixelFolderName(foldersRef.current.map((entry) => entry.name)),
      collapsed: false,
      tabIds: [],
    };
    foldersRef.current = [...foldersRef.current, folder];
    orderRef.current = [...orderRef.current, { kind: "folder", id: folder.id }];
    syncSheet();
    flushLayout();
    scheduleSave();
    beginFolderRename(folder.id);
  };

  const toggleFolder = (id: string) => {
    const folder = foldersRef.current.find((entry) => entry.id === id);
    if (!folder) return;
    folder.collapsed = !folder.collapsed;
    syncSheet();
    flushLayout();
    scheduleSave();
  };

  const tabDotBlob = async (tab: TabLive): Promise<Blob | null> => {
    const activeLayer = tab.layers.find((layer) => layer.id === tab.activeLayerId);
    const live = tab.id === activeIdRef.current && activeLayer && activeLayer.kind !== "image" ? { id: tab.activeLayerId, pixels: pixelsRef.current } : null;
    const flat = compositePixelLayers(tab.layers, tab.width, tab.height, live, { guides: false });
    const bytes = await encodeRgbaPng(flat, tab.width, tab.height);
    if (!bytes) return null;
    return new Blob([new Uint8Array(bytes)], { type: "image/png" });
  };

  const addTabToLibrary = async (id: string) => {
    if (!readyRef.current) return;
    storeActive();
    const tab = tabsRef.current.find((entry) => entry.id === id);
    if (!tab) return;
    const png = await tabDotBlob(tab);
    if (!png) {
      notify("ドット絵を作れなかったので、画像一覧には追加していません。タブはそのままです。");
      return;
    }
    await addPixelDots([{ png, baseName: tab.name }]);
  };

  const addFolderToLibrary = async (id: string) => {
    if (!readyRef.current) return;
    const folder = foldersRef.current.find((entry) => entry.id === id);
    if (!folder || folder.tabIds.length === 0) {
      notify("このフォルダにはタブがないので、画像一覧には追加していません。");
      return;
    }
    storeActive();
    const files: { png: Blob; baseName: string }[] = [];
    const seen = new Set<string>();
    for (const tabId of folder.tabIds) {
      if (seen.has(tabId)) continue;
      seen.add(tabId);
      const tab = tabsRef.current.find((entry) => entry.id === tabId);
      if (!tab) continue;
      const png = await tabDotBlob(tab);
      if (png) files.push({ png, baseName: tab.name });
    }
    if (files.length === 0) {
      notify("ドット絵を作れなかったので、画像一覧には追加していません。タブはそのままです。");
      return;
    }
    await addPixelDots(files);
  };

  const duplicateTab = (id: string) => {
    if (!readyRef.current || askRef.current) return;
    storeActive();
    const source = tabsRef.current.find((entry) => entry.id === id);
    if (!source) return;
    const layers = source.layers.map((layer) => ({
      id: layerId(),
      name: layer.name,
      visible: layer.visible,
      opacity: layer.opacity,
      kind: layer.kind,
      x: layer.x,
      y: layer.y,
      imgW: layer.imgW,
      imgH: layer.imgH,
      pixels: new Uint8ClampedArray(layer.kind === "image" ? layer.pixels : layer.id === source.activeLayerId ? source.pixels : layer.pixels),
      png: "",
      rest: cloneRest(layer.rest),
      restPng: "",
      picks: layer.picks?.map(clonePickMarker),
    }));
    const active = layers[Math.max(0, source.layers.findIndex((layer) => layer.id === source.activeLayerId))] ?? layers[0];
    const pixelCopy = active && active.kind !== "image" ? active : layers.find((layer) => layer.kind !== "image");
    const copy: TabLive = {
      id: `pix-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9)}`,
      name: duplicatePixelTabName(source.name, tabsRef.current.map((entry) => entry.name)),
      size: source.size,
      width: source.width,
      height: source.height,
      pixels: pixelCopy?.pixels ?? new Uint8ClampedArray(source.pixels),
      layers,
      activeLayerId: active?.id ?? "",
      alphaOn: source.alphaOn,
      alphaUsed: source.alphaUsed,
      extracted: source.extracted,
      used: source.used.map((color) => ({ ...color })),
      color: source.color,
      zoom: source.zoom,
      panX: source.panX,
      panY: source.panY,
      png: "",
      pngDirty: true,
      select: clonePixelSelection(source.select),
      symmetry: source.symmetry ? { ...source.symmetry } : null,
      origin: cloneOrigin(source.origin),
      projectName: "",
      picksBasis: source.picksBasis ? { ...source.picksBasis } : null,
      reduced: cloneReducedPalette(source.reduced),
      reducedOn: source.reducedOn,
      reducedInitial: cloneReducedPalette(source.reducedInitial),
    };
    const index = tabsRef.current.findIndex((entry) => entry.id === id);
    const next = tabsRef.current.slice();
    next.splice(index + 1, 0, copy);
    const placed = placeNewPixelTab(foldersRef.current, orderRef.current, copy.id, id);
    foldersRef.current = placed.folders;
    orderRef.current = placed.order;
    tabsRef.current = next;
    showTab(copy);
    fitCanvas();
    syncSheet();
    flushLayout();
    scheduleSave();
  };

  const openSheet = async (blob: Blob, name: string) => {
    if (!readyRef.current || askRef.current) return;
    const decoded = await rgbaFromBlob(blob);
    if (!decoded) {
      notify("スプライトシートを読めません。キャンバスは変えていません。");
      return;
    }
    setSheetDraft({ name, width: decoded.width, height: decoded.height, rgba: decoded.rgba, cols: 4, rows: 2 });
  };

  const confirmSheet = () => {
    if (!sheetDraft || !readyRef.current) return;
    const plan = splitPlan(sheetDraft.width, sheetDraft.height, sheetDraft.cols, sheetDraft.rows);
    if (!plan.ok) return;
    const square = fitPixelSquare(plan.frameW, plan.frameH);
    if (!square) {
      notify("分割後の画像が256を超えるため、キャンバスには入れていません。");
      return;
    }
    const base = sheetDraft.name.replace(/\.[^.]+$/, "").trim().slice(0, 10) || "シート";
    storeActive();
    const names = tabsRef.current.map((entry) => entry.name);
    const added: TabLive[] = [];
    for (let row = 0; row < sheetDraft.rows; row += 1) {
      for (let col = 0; col < sheetDraft.cols; col += 1) {
        const slice = sliceFrame(sheetDraft.rgba, sheetDraft.width, plan.frameW, plan.frameH, col, row);
        const pixels = placeSlice(slice, plan.frameW, plan.frameH, square);
        const tab = makeTab(square, names);
        tab.name = `${base} ${row + 1}-${col + 1}`.slice(0, 24);
        const solo = soloLayers(pixels);
        tab.layers = solo.layers;
        tab.activeLayerId = solo.activeLayerId;
        tab.pixels = pixels;
        tab.extracted = usesOffCube(pixels);
        tab.used = tab.extracted ? collectUsedColors(pixels, square) : [];
        tab.alphaUsed = hasPartialAlpha(pixels);
        tab.alphaOn = true;
        tab.pngDirty = true;
        added.push(tab);
        names.push(tab.name);
      }
    }
    tabsRef.current = [...tabsRef.current, ...added];
    const first = added[0];
    if (first) showTab(first);
    syncSheet();
    packHint.current = sheetDraft.cols;
    setSheetDraft(null);
    scheduleSave();
  };

  const openPack = () => {
    if (!readyRef.current || askRef.current) return;
    storeActive();
    const frames = orderedPixelTabIds(foldersRef.current, orderRef.current).flatMap((tabId) => {
      const tab = tabsRef.current.find((entry) => entry.id === tabId);
      if (!tab) return [];
      return [{
      id: tab.id,
      width: tab.width,
      height: tab.height,
      rgba: compositePixelLayers(
        tab.layers,
        tab.width,
        tab.height,
        tab.id === activeIdRef.current && tab.layers.find((layer) => layer.id === tab.activeLayerId)?.kind !== "image"
          ? { id: tab.activeLayerId, pixels: pixelsRef.current }
          : null,
        { guides: false },
      ),
      durationMs: null as null,
      flipX: false as const,
      flipY: false as const,
    }];
    });
    if (frames.length === 0) return;
    setPack({ cols: Math.max(1, Math.min(frames.length, packHint.current || frames.length)), frames });
  };

  const savePacked = async () => {
    if (!pack) return;
    const built = composeSheet({ frames: pack.frames, layout: "wrap", columns: pack.cols });
    const pick = pngSavePicker();
    if (!pick) {
      notify("この環境では保存先を選べません。キャンバスは変えていません。");
      return;
    }
    const blob = await pngBlobRect(built.rgba, built.width, built.height);
    if (!blob) {
      notify("シートを画像にできませんでした。キャンバスは変えていません。");
      return;
    }
    try {
      const handle = await pick({
        suggestedName: "sprite-sheet.png",
        types: [{ description: "PNG", accept: { "image/png": [".png"] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      notify("スプライトシートを保存しました。元のタブは変えていません。");
      setPack(null);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      notify("シートを保存できませんでした。キャンバスは変えていません。");
    }
  };

  const askClose = (id: string) => {
    if (reducePreviewRef.current && id === activeIdRef.current) return;
    if (!readyRef.current || askRef.current) return;
    const tab = tabsRef.current.find((entry) => entry.id === id);
    if (!tab) return;
    if (!tab.layers.some((layer) => canvasHasInk(tab.id === activeIdRef.current && layer.id === tab.activeLayerId ? pixelsRef.current : layer.pixels))) {
      askRef.current = { kind: "close", id, last: tabsRef.current.length <= 1 };
      confirmAsk();
      return;
    }
    setAsk({ kind: "close", id, last: tabsRef.current.length <= 1 });
  };

  const onDrop = (event: ReactDragEvent<HTMLElement>) => {
    if (pickModeRef.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const types = Array.from(event.dataTransfer.types);
    if (types.includes(GIF_FRAME_DRAG)) {
      event.preventDefault();
      event.stopPropagation();
      setGifOver(false);
      notify("キャンバスにドロップしてください。今のキャンバスとフレーム一覧は変えていません。");
      return;
    }
    if (isGalleryShotDrag(types)) {
      event.preventDefault();
      event.stopPropagation();
      const id = event.dataTransfer.getData(SHOT_DRAG) || event.dataTransfer.getData(OWN_FILE_DRAG);
      if (id) {
        const name = getPortfolioState().items.find((item) => item.id === id)?.name;
        void stageLibrary(id, name);
        return;
      }
    } else if (isInternalDrag(types)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    void stageExternalDrop(event.dataTransfer);
  };

  const stageExternalDrop = async (transfer: DataTransfer) => {
    const files = imageFilesFrom(transfer);
    const first = files[0];
    const pending = first ? first.arrayBuffer() : null;
    if (files.length > 1) {
      notify("取り込みメニューは1枚分です。先頭の画像だけ開きます。ほかの画像は入れていません。");
    }
    if (first && pending) {
      try {
        const copy = new File([new Uint8Array(await pending)], first.name || "画像", { type: first.type || "application/octet-stream" });
        await stageBlob(copy, copy.name);
      } catch {
        notify("この画像は読み取れません。ピクセルキャンバスは変えていません。");
      }
      return;
    }
    const plan = chooseDroppedPayload(
      dragText(transfer, "text/uri-list"),
      dragText(transfer, "text/html"),
      dragText(transfer, "text/plain"),
      dragText(transfer, "DownloadURL"),
    );
    const dataUrl = plan.primary.dataUrls[0];
    if (dataUrl) {
      const file = fileFromDataUrl(dataUrl, 0);
      if (file) {
        await stageBlob(file, file.name);
        return;
      }
    }
    const url = plan.primary.urls[0] ?? plan.fallback.urls[0];
    if (!url) {
      notify("このドロップからは画像を読み取れません。ピクセルキャンバスは変えていません。");
      return;
    }
    try {
      const fetched = await fetchBrowserMedia(url, new AbortController().signal);
      if (!fetched.ok) {
        notify(fetched.message);
        return;
      }
      if (!fetched.file.type.startsWith("image/")) {
        notify("このデータは画像として読み取れません。ピクセルキャンバスは変えていません。");
        return;
      }
      await stageBlob(fetched.file, fetched.file.name);
    } catch {
      notify("この画像は読み取れません。ピクセルキャンバスは変えていません。");
    }
  };

  const addImageLayers = async (files: File[]) => {
    if (!readyRef.current || askRef.current) {
      notify("キャンバスの確認が終わるまで、画像レイヤーは追加しません。");
      return;
    }
    if (warpRef.current || canvasRef.current || trimRef.current || pasteRef.current) {
      notify("確定が終わるまで、画像レイヤーは追加しません。");
      return;
    }
    const tabId = currentTab()?.id;
    if (!tabId) return;
    const prepared: { name: string; width: number; height: number; rgba: Uint8ClampedArray }[] = [];
    for (const file of files) {
      const decoded = await readImageExact(file);
      if (!decoded) {
        notify(`「${file.name || "画像"}」は読み取れません。ほかの画像はそのままです。`);
        continue;
      }
      if (decoded.width > IMAGE_PLANE_MAX || decoded.height > IMAGE_PLANE_MAX) {
        notify(`「${file.name || "画像"}」は大きすぎるので、画像レイヤーには入れていません。`);
        continue;
      }
      prepared.push({ name: file.name.replace(/\.[^.]+$/, "").trim(), width: decoded.width, height: decoded.height, rgba: decoded.rgba });
    }
    const live = tabsRef.current.find((entry) => entry.id === tabId);
    if (!live || prepared.length === 0) return;
    if (activeIdRef.current === tabId) pushHistory(selectionRef.current, { mode: "none" });
    for (const image of prepared) {
      const layer = makeImageLayer(image.width, image.height, image.rgba, image.name);
      const index = Math.max(0, live.layers.findIndex((entry) => entry.id === live.activeLayerId));
      live.layers.splice(index, 0, layer);
      live.activeLayerId = layer.id;
    }
    live.pngDirty = true;
    if (activeIdRef.current === tabId) {
      syncLayers();
      paint();
    }
    scheduleSave();
  };
  // Kept while image layers are frozen. Drops open the shared import menu instead of calling this.
  void addImageLayers;

  const beginOpacity = (id: string) => {
    opacityDrag.current = { id, armed: false };
  };

  const changeOpacity = (id: string, value: number) => {
    const tab = currentTab();
    if (!tab) return;
    const layer = tab.layers.find((entry) => entry.id === id);
    if (!layer) return;
    const next = clampLayerOpacity(value);
    if (next === layer.opacity) return;
    const drag = opacityDrag.current;
    if (!drag || drag.id !== id || !drag.armed) {
      pushHistory(selectionRef.current, { mode: "none" });
      opacityDrag.current = { id, armed: true };
    }
    layer.opacity = next;
    tab.pngDirty = true;
    syncLayers();
    paint();
  };

  const endOpacity = () => {
    if (opacityDrag.current?.armed) scheduleSave();
    opacityDrag.current = null;
  };

  const opacityPopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const editing = paste != null || (floatMove != null && floatMove.mode === "menu") || (warp != null && warp.tabId === activeId) || (trim != null && trim.tabId === activeId);
    if (!editing) return;
    const allowed = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      if (target.closest(".pixel-select-menu")) return true;
      if (target.closest(".pixel-frame")) return true;
      if (target.closest(".pixel-warp")) return true;
      if (target.closest("[data-warp-flip]")) return true;
      return false;
    };
    const block = (event: Event) => {
      if (allowed(event.target)) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!target.closest(".pixel-pane, .pixel-select-kinds, .pixel-tab-menu, .pixel-layer-menu, .pixel-opacity-pop")) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("pointerdown", block, true);
    window.addEventListener("click", block, true);
    window.addEventListener("contextmenu", block, true);
    return () => {
      window.removeEventListener("pointerdown", block, true);
      window.removeEventListener("click", block, true);
      window.removeEventListener("contextmenu", block, true);
    };
  }, [paste, warp, trim, activeId, floatMove]);

  useEffect(() => {
    if (!opacityOpenId) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".pixel-opacity-pop, .pixel-layer-opacity-mini")) return;
      setOpacityOpenId(null);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [opacityOpenId]);

  useEffect(() => {
    return () => {
      if (opacityDrag.current?.armed) scheduleSave();
      opacityDrag.current = null;
    };
  }, [opacityOpenId]);

  useLayoutEffect(() => {
    if (!opacityOpenId) return;
    const place = () => {
      if (!layerRows.some((layer) => layer.id === opacityOpenId)) {
        setOpacityOpenId(null);
        return;
      }
      const anchor = document.querySelector(`[data-opacity-for="${CSS.escape(opacityOpenId)}"]`);
      const pop = opacityPopRef.current;
      if (!(anchor instanceof HTMLElement) || !pop) return;
      const rect = anchor.getBoundingClientRect();
      const margin = 8;
      const next = placeOpacityPanel(
        { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
        { w: pop.offsetWidth, h: pop.offsetHeight },
        { left: margin, top: margin, right: window.innerWidth - margin, bottom: window.innerHeight - margin },
      );
      setOpacityPos((current) => (current && Math.abs(current.x - next.x) < 0.5 && Math.abs(current.y - next.y) < 0.5 ? current : next));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [opacityOpenId, layerRows]);

  const takeGifFrame = (raw: string) => {
    if (pickModeRef.current || reducePreviewRef.current) return;
    const job = gifTake.current.catch(() => undefined).then(async () => {
      if (!readyRef.current || askRef.current) {
        notify("キャンバスの確認が終わるまで、フレームは取り込みません。今のキャンバスは変えていません。");
        return;
      }
      const drag = readGifFrameDrag(raw);
      if (!drag) {
        notify("このフレームは読めません。キャンバスは変えていません。");
        return;
      }
      const blob = await readPixels(drag.itemId, "original");
      if (!blob) {
        notify("元のGIFを読めません。フレーム一覧とキャンバスは変えていません。");
        return;
      }
      const session = openGifFrameSession(new Uint8Array(await blob.arrayBuffer()), browserFramePainter());
      try {
        const png = await session.png(drag.index);
        if (!png) {
          notify("このフレームは読み出せません。キャンバスは変えていません。");
          return;
        }
        const decoded = await rgbaFromBlob(png.blob);
        if (!decoded) {
          notify("このフレームは読めません。キャンバスは変えていません。");
          return;
        }
        const square = importCanvasSize(decoded.width, decoded.height);
        if (!square) {
          notify("このフレームのサイズでは新しいキャンバスを作れません。今のキャンバスは変えていません。");
          return;
        }
        const data = blitContain(decoded.rgba, decoded.width, decoded.height, square);
        storeActive();
        const tab = makeTab(square, tabsRef.current.map((entry) => entry.name));
        const colors = collectUsedColors(data, square);
        const solo = soloLayers(data);
        tab.layers = solo.layers;
        tab.activeLayerId = solo.activeLayerId;
        tab.pixels = data;
        tab.extracted = true;
        tab.used = colors;
        tab.alphaUsed = hasPartialAlpha(data);
        tab.alphaOn = true;
        tab.pngDirty = true;
        tabsRef.current = [...tabsRef.current, tab];
        showTab(tab);
        fitCanvas();
        tab.zoom = zoomPickRef.current;
        tab.panX = 0;
        tab.panY = 0;
        syncSheet();
        scheduleSave();
      } finally {
        session.release();
      }
    });
    gifTake.current = job.then(
      () => undefined,
      () => undefined,
    );
  };

  const touchLayer = () => {
    const tab = currentTab();
    if (!tab) return null;
    const layer = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    if (layer && layer.kind !== "image") {
      layer.pixels = pixelsRef.current;
      tab.pixels = pixelsRef.current;
    }
    tab.pngDirty = true;
    return tab;
  };

  const selectLayer = (id: string) => {
    if (floatMoveRef.current) return;
    const tab = touchLayer();
    if (!tab || tab.activeLayerId === id) return;
    const layer = tab.layers.find((entry) => entry.id === id);
    if (!layer) return;
    tab.activeLayerId = id;
    if (layer.kind !== "image") {
      tab.pixels = layer.pixels;
      pixelsRef.current = layer.pixels;
    }
    clearMultiRef();
    syncLayers();
    paint();
    scheduleSave();
    if (!pickModeRef.current) return;
    if (layer.kind === "image") {
      setPickSelected(null);
      setPickDraft(null);
      setPickTool(null);
      return;
    }
    const first = layer.picks?.[0]?.id ?? null;
    setPickSelected(first);
    setPickDraft(first == null ? [] : null);
    setPickTool("pen");
  };

  const addLayer = () => {
    if (pickModeRef.current || reducePreviewRef.current) return;
    if (!readyRef.current || askRef.current || warpRef.current || canvasRef.current || trimRef.current || pasteRef.current) return;
    const tab = touchLayer();
    if (!tab) return;
    pushHistory(selectionRef.current, { mode: "none" });
    const layer = makeLayer(sizeRef.current, heightRef.current, tab.layers.map((entry) => entry.name));
    const index = Math.max(0, tab.layers.findIndex((entry) => entry.id === tab.activeLayerId));
    tab.layers.splice(index, 0, layer);
    tab.activeLayerId = layer.id;
    tab.pixels = layer.pixels;
    pixelsRef.current = layer.pixels;
    clearMultiRef();
    syncLayers();
    paint();
    scheduleSave();
  };

  const duplicateLayer = (id: string) => {
    if (pickModeRef.current || reducePreviewRef.current) return;
    if (!readyRef.current || askRef.current || warpRef.current || canvasRef.current || trimRef.current || pasteRef.current) return;
    const tab = touchLayer();
    if (!tab) return;
    const placed = duplicateLayerBelow(tab.layers, id, layerId());
    if (!placed) return;
    pushHistory(selectionRef.current, { mode: "none" });
    tab.layers = placed.layers;
    tab.activeLayerId = placed.id;
    const copy = tab.layers.find((entry) => entry.id === placed.id);
    if (copy && copy.kind !== "image") {
      tab.pixels = copy.pixels;
      pixelsRef.current = copy.pixels;
    }
    clearMultiRef();
    tab.pngDirty = true;
    syncLayers();
    paint();
    scheduleSave();
  };

  const usePenForOutline = () => {
    const pick = colorRef.current;
    if (pick === "clear") {
      notify("透明はアウトライン色にできません。いまの色のままです。");
      return;
    }
    const color = isRgbPick(pick) ? { r: pick.r, g: pick.g, b: pick.b, a: 255 } : (PIXEL_PALETTE[pick] ?? null);
    if (!color) return;
    setOutlineColor({ r: color.r, g: color.g, b: color.b, a: 255 });
  };

  const generateOutline = (): boolean => {
    if (pickModeRef.current || reducePreviewRef.current) return false;
    if (!readyRef.current || askRef.current || warpRef.current || canvasRef.current || trimRef.current || pasteRef.current || floatMoveRef.current) return false;
    const tab = currentTab();
    if (!tab) return false;
    const source = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    if (!source) return false;
    if (source.kind === "image") {
      notify("画像レイヤーではアウトラインを作りません。通常レイヤーを選んでください。キャンバスは変えていません。");
      return false;
    }
    source.pixels = pixelsRef.current;
    tab.pixels = pixelsRef.current;
    const width = sizeRef.current;
    const height = heightRef.current;
    if (source.pixels.length !== width * height * 4) {
      notify("レイヤーの大きさがキャンバスと違うので、アウトラインは作っていません。キャンバスは変えていません。");
      return false;
    }
    const snapshot = new Uint8ClampedArray(source.pixels);
    const fringe = pixelOutline(snapshot, width, height, outlineColorRef.current, outlineNeighborsRef.current);
    let ink = false;
    for (let index = 3; index < fringe.length; index += 4) {
      if ((fringe[index] ?? 0) > 0) {
        ink = true;
        break;
      }
    }
    if (!ink) {
      notify("外側に置ける透明なドットがないので、アウトラインは作っていません。キャンバスは変えていません。");
      return false;
    }
    const merged = new Uint8ClampedArray(snapshot);
    blendPixelOver(merged, fringe);
    pushHistory(selectionRef.current, outlineNewLayerRef.current ? { mode: "none" } : { mode: "layers", ids: [source.id] });
    if (outlineNewLayerRef.current) {
      const names = tab.layers.map((entry) => entry.name);
      const layer = makeLayer(width, height, names, fringe);
      layer.name = nextOutlineLayerName(names);
      const index = tab.layers.findIndex((entry) => entry.id === source.id);
      tab.layers.splice(index < 0 ? 0 : index, 0, layer);
      tab.activeLayerId = layer.id;
      tab.pixels = fringe;
      pixelsRef.current = fringe;
      clearMultiRef();
    } else {
      source.pixels = merged;
      tab.pixels = merged;
      pixelsRef.current = merged;
    }
    tab.pngDirty = true;
    syncLayers();
    paint();
    scheduleSave();
    return true;
  };

  useLayoutEffect(() => {
    if (!outlineOpen) return;
    const canvas = outlinePreviewRef.current;
    const tab = currentTab();
    if (!canvas || !tab) return;
    const width = sizeRef.current;
    const height = heightRef.current;
    const source = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    const pixels = pixelsRef.current;
    const fit = !!source && source.kind !== "image" && pixels.length === width * height * 4;
    const copied = tab.layers.map((layer) => (fit && layer.id === source?.id ? { ...layer, pixels } : layer));
    if (fit && source) {
      const fringe = pixelOutline(pixels, width, height, outlineColor, outlineNeighbors);
      const index = copied.findIndex((layer) => layer.id === source.id);
      if (outlineNewLayer) {
        const preview = makeLayer(width, height, [], fringe);
        copied.splice(index < 0 ? copied.length : index, 0, preview);
      } else if (index >= 0) {
        const merged = new Uint8ClampedArray(pixels);
        blendPixelOver(merged, fringe);
        copied[index] = { ...copied[index], pixels: merged };
      }
    }
    const stack = compositePixelLayers(copied, width, height, null);
    const guidesOn = copied.some((layer) => layer.kind === "image" && layer.visible);
    const partial = copied.some((layer) => layer.kind !== "image" && hasPartialAlpha(layer.pixels));
    const shown = guidesOn ? stack : alphaEditRef.current ? previewAlpha(stack, { width, height }) : partial && !alphaOnRef.current ? bakeOpaque(stack) : stack;
    if (width < 1 || height < 1 || shown.length !== width * height * 4) return;
    canvas.width = width;
    canvas.height = height;
    const edge = Math.max(width, height);
    const scale = Math.max(1, Math.min(6, Math.floor(220 / edge)));
    canvas.style.width = `${width * scale}px`;
    canvas.style.height = `${height * scale}px`;
    canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(shown), width, height), 0, 0);
  }, [outlineOpen, outlineColor, outlineNeighbors, outlineNewLayer, size, height, rev]);

  const deleteLayer = (id: string) => {
    if (pickModeRef.current || reducePreviewRef.current) return;
    const tab = touchLayer();
    if (!tab || tab.layers.length <= 1) return;
    const index = tab.layers.findIndex((entry) => entry.id === id);
    const layer = tab.layers[index];
    if (index < 0 || !layer) return;
    if (layer.kind !== "image" && tab.layers.filter((entry) => entry.kind !== "image").length <= 1) {
      notify("通常レイヤーは最後の1枚を消せません。");
      return;
    }
    pushHistory(selectionRef.current, { mode: "layers", ids: [layer.id] });
    const removedActive = layer.id === tab.activeLayerId;
    const heldPixels = layer.kind !== "image" && pixelsRef.current === layer.pixels;
    tab.layers.splice(index, 1);
    if (removedActive) {
      const next = tab.layers[Math.min(index, tab.layers.length - 1)];
      if (next) tab.activeLayerId = next.id;
      clearMultiRef();
    } else if (multiRefRef.current.has(id)) {
      replaceMultiRef([...multiRefRef.current].filter((entry) => entry !== id));
    }
    const activeNow = tab.layers.find((entry) => entry.id === tab.activeLayerId);
    if (activeNow && activeNow.kind !== "image") {
      tab.pixels = activeNow.pixels;
      pixelsRef.current = activeNow.pixels;
    } else if (heldPixels) {
      const pixelTarget = tab.layers.find((entry) => entry.kind !== "image");
      if (pixelTarget) {
        tab.pixels = pixelTarget.pixels;
        pixelsRef.current = pixelTarget.pixels;
      }
    }
    syncLayers();
    paint();
    scheduleSave();
  };

  const toggleLayer = (id: string) => {
    const tab = touchLayer();
    if (!tab) return;
    const layer = tab.layers.find((entry) => entry.id === id);
    if (!layer) return;
    layer.visible = !layer.visible;
    syncLayers();
    paint();
    scheduleSave();
  };

  const commitLayerName = (id: string, value: string) => {
    if (renameCancel.current) {
      renameCancel.current = false;
      setRenameId(null);
      return;
    }
    const tab = currentTab();
    const layer = tab?.layers.find((entry) => entry.id === id);
    const name = value.trim().slice(0, 24);
    setRenameId(null);
    if (!tab || !layer || !name || name === layer.name) return;
    touchLayer();
    pushHistory(selectionRef.current, { mode: "none" });
    layer.name = name;
    syncLayers();
    scheduleSave();
  };
  commitNameRef.current = commitLayerName;

  const beginLayerRename = (id: string) => {
    if (pickModeRef.current) return;
    layerDrag.current = null;
    setLayerDragId(null);
    setLayerGap(null);
    setOpacityOpenId(null);
    setRenameId(id);
  };

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const id = renameIdRef.current;
      if (!id) {
        swallowClickRef.current = false;
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest("input.pixel-layer-name")) return;
      const input = document.querySelector<HTMLInputElement>("input.pixel-layer-name");
      if (!input) return;
      swallowClickRef.current = true;
      event.preventDefault();
      event.stopPropagation();
      commitNameRef.current(id, input.value);
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      const input = document.querySelector<HTMLInputElement>("input.pixel-layer-name");
      const inside = target instanceof Element && !!target.closest("input.pixel-layer-name");
      if (input && !inside && renameIdRef.current) {
        swallowClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
        commitNameRef.current(renameIdRef.current, input.value);
        return;
      }
      if (!swallowClickRef.current) return;
      swallowClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (!recolorDraft) return;
    paintRecolorPreview();
  }, [recolorDraft]);

  const mergeDown = () => {
    if (reducePreviewRef.current) return;
    const tab = touchLayer();
    if (!tab) return;
    const index = tab.layers.findIndex((entry) => entry.id === tab.activeLayerId);
    const upper = tab.layers[index];
    const lower = tab.layers[index + 1];
    if (!upper || !lower) return;
    if (upper.kind === "image" || lower.kind === "image") {
      notify("画像レイヤーは通常レイヤーと結合できません。");
      return;
    }
    pushHistory(selectionRef.current, { mode: "layers", ids: [upper.id, lower.id] });
    const merged = mergeVisiblePair(upper.pixels, upper.visible, lower.pixels, lower.visible);
    lower.pixels = merged.pixels;
    lower.visible = merged.visible;
    lower.png = "";
    tab.layers.splice(index, 1);
    tab.activeLayerId = lower.id;
    tab.pixels = lower.pixels;
    pixelsRef.current = lower.pixels;
    syncLayers();
    paint();
    scheduleSave();
  };

  const stampDown = () => {
    if (reducePreviewRef.current) return;
    const tab = touchLayer();
    if (!tab) return;
    const index = tab.layers.findIndex((entry) => entry.id === tab.activeLayerId);
    const upper = tab.layers[index];
    const lower = tab.layers[index + 1];
    if (!upper || !lower) return;
    if (upper.kind === "image" || lower.kind === "image") {
      notify("画像レイヤーは通常レイヤーに転写できません。");
      return;
    }
    pushHistory(selectionRef.current, { mode: "layers", ids: [lower.id] });
    lower.pixels = stampLayerPixels(lower.pixels, upper.pixels);
    lower.png = "";
    syncLayers();
    paint();
    scheduleSave();
  };

  const layerGapAt = (clientY: number) => {
    const list = layerListRef.current;
    if (!list) return 0;
    const rows = [...list.querySelectorAll<HTMLElement>("[data-layer-id]")];
    for (let index = 0; index < rows.length; index += 1) {
      const rect = rows[index]!.getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) return index;
    }
    return rows.length;
  };

  const onLayerDown = (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
    if (pickModeRef.current) {
      if (event.button !== 0) return;
      const target = event.target;
      if (target instanceof Element && target.closest("button, input") && !target.closest(".pixel-layer-label")) return;
      selectLayer(id);
      return;
    }
    if (event.button !== 0 || renameIdRef.current) return;
    const target = event.target;
    if (target instanceof Element) {
      if (target.closest(".pixel-layer-opacity, .pixel-layer-opacity-mini, .pixel-opacity-pop, .pixel-layer-ref")) return;
      if (target.closest("button, input") && !target.closest(".pixel-layer-label")) return;
    }
    suppressLayerClick.current = false;
    const pointer = event.pointerId;
    layerEdge.current.stop();
    layerDrag.current = { id, y: event.clientY, moved: false, pointer };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* the pointer still ends on pointerup */
    }
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      window.removeEventListener("pointerup", end, true);
      window.removeEventListener("pointercancel", end, true);
      if (!layerDrag.current || layerDrag.current.pointer !== pointer) return;
      finishLayerDrag(ev, ev.type !== "pointercancel");
    };
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
  };

  const onLayerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = layerDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    if (!drag.moved && Math.abs(event.clientY - drag.y) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      setLayerDragId(drag.id);
    }
    event.preventDefault();
    const gap = layerGapAt(event.clientY);
    setLayerGap((current) => (current === gap ? current : gap));
    layerEdge.current.track(layerListRef.current, event.clientX, event.clientY, () => {
      const next = layerGapAt(event.clientY);
      setLayerGap((current) => (current === next ? current : next));
    });
  };

  const finishLayerDrag = (event: { clientY: number }, commit: boolean) => {
    const drag = layerDrag.current;
    layerDrag.current = null;
    layerEdge.current.stop();
    setLayerGap(null);
    setLayerDragId(null);
    if (!drag) return;
    if (!drag.moved || !commit) {
      if (!drag.moved && commit) selectLayer(drag.id);
      return;
    }
    if (floatMoveRef.current?.mode === "tool") confirmFloat();
    if (floatMoveRef.current) return;
    suppressLayerClick.current = true;
    window.setTimeout(() => {
      suppressLayerClick.current = false;
    }, 0);
    const tab = touchLayer();
    if (!tab) return;
    const from = tab.layers.findIndex((entry) => entry.id === drag.id);
    const next = moveLayerIndex(tab.layers, from, layerGapAt(event.clientY));
    if (!next) return;
    pushHistory(selectionRef.current, { mode: "none" });
    tab.layers = next;
    syncLayers();
    paint();
    scheduleSave();
  };

  const onLayerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    finishLayerDrag(event, true);
  };

  const onLayerCancel = () => {
    layerDrag.current = null;
    layerEdge.current.stop();
    setLayerGap(null);
    setLayerDragId(null);
  };

  const beginLayerWidth = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startW = layerWidthRef.current;
    const move = (pointer: PointerEvent) => {
      const next = Math.round(startW + (startX - pointer.clientX));
      const clamped = Math.max(216, Math.min(320, next));
      pixelLayerWidth = clamped;
      layerWidthRef.current = clamped;
      setLayerWidth(clamped);
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  };

  const chosen = colorId === "clear" ? null : isRgbPick(colorId) ? { r: colorId.r, g: colorId.g, b: colorId.b, a: 255 } : (PIXEL_PALETTE[colorId] ?? PIXEL_PALETTE[PIXEL_DEFAULT_INDEX]!);
  const liveCanvas = canvasSize && canvasSize.tabId === activeId ? canvasSize : null;
  const previewFrame = liveCanvas ? canvasPreviewFrame(liveCanvas.width, liveCanvas.height, liveCanvas.nextW, liveCanvas.nextH, liveCanvas.ax, liveCanvas.ay) : null;
  const viewW = previewFrame ? previewFrame.viewW : size;
  const viewH = previewFrame ? previewFrame.viewH : height;
  const stageFitW = Math.max(0, followBox.stageW - 16);
  const stageFitH = Math.max(0, followBox.stageH - 16);
  const markerFit = pickMode && viewW > 0 && viewH > 0 && stageFitW > 0 && stageFitH > 0 ? Math.min(stageFitW / viewW, stageFitH / viewH) : 0;
  markerFitRef.current = markerFit;
  const displayZoom = pickMode && markerFit > 0 ? Math.min(markerZoom ?? markerFit, markerFit) : zoom;
  const frameW = viewW * displayZoom;
  const frameH = viewH * displayZoom;
  const frame = Math.max(frameW, frameH);
  const rampSource = chosen ? { r: chosen.r, g: chosen.g, b: chosen.b } : { r: 0, g: 0, b: 0 };
  const approxBands = useMemo(() => approxColorBands(rampSource), [rampSource.r, rampSource.g, rampSource.b]);
  const recolorSource = recolorDraft?.slots[recolorDraft.index] ?? null;
  const recolorBands = useMemo(
    () => approxColorBands(recolorSource ?? { r: 0, g: 0, b: 0 }),
    [recolorSource?.r, recolorSource?.g, recolorSource?.b],
  );
  const historyNow = histories.current.get(activeId);
  const canUndo = histRev >= 0 && (historyNow?.undo.length ?? 0) > 0;
  const canRedo = histRev >= 0 && (historyNow?.redo.length ?? 0) > 0;
  const rgbOn = (color: PixelColor) => {
    if (isRgbPick(colorId)) return colorId.r === color.r && colorId.g === color.g && colorId.b === color.b;
    if (typeof colorId === "number") {
      const cube = PIXEL_PALETTE[colorId];
      return cube != null && cube.r === color.r && cube.g === color.g && cube.b === color.b;
    }
    return false;
  };
  const takeColor = (rgb: { r: number; g: number; b: number }, pick: ColorPick) => {
    if (reducedOn && recolorIndex != null && !alphaEdit) {
      commitReducedColor(recolorIndex, rgb);
      return;
    }
    chooseColor(pick);
  };
  const pickingReduced = reducedOn && recolorIndex != null && !alphaEdit;
  const paintHistory = drops.filter((entry) => entry !== "clear").slice(-25);
  const alphaChip = alphaSwatch(alphaStep);
  const sheetPlan = sheetDraft ? splitPlan(sheetDraft.width, sheetDraft.height, sheetDraft.cols, sheetDraft.rows) : null;
  const sheetSquare = sheetPlan?.ok ? fitPixelSquare(sheetPlan.frameW, sheetPlan.frameH) : null;
  const sheetCells = sheetDraft && sheetPlan?.ok ? sheetDraft.cols * sheetDraft.rows : 0;
  const packedSheet = useMemo(
    () => (pack ? composeSheet({ frames: pack.frames, layout: "wrap", columns: pack.cols }) : null),
    [pack],
  );
  const packedRows = pack ? Math.ceil(pack.frames.length / Math.max(1, pack.cols)) : 0;
  const packedMixed = pack ? pack.frames.some((frame) => frame.width !== pack.frames[0]?.width || frame.height !== pack.frames[0]?.height) : false;
  const box = selection ? selectionBox(selection) : null;
  const selLeft = box ? pan.x - frameW / 2 + viewSpanLeft(box.x, box.w, viewW, mirrorView) * zoom : 0;
  const selTop = box ? pan.y - frameH / 2 + box.y * zoom : 0;
  const selectPlace = box
    ? clampFollowMenu(selLeft, selTop + box.h * zoom, followBox.stageW, followBox.stageH, followBox.selectW, followBox.selectH)
    : null;
  const pasteRawLeft = paste ? pan.x - frameW / 2 + viewSpanLeft(paste.x, clip?.w ?? 0, viewW, mirrorView) * zoom : 0;
  const pasteRawTop = paste ? pan.y - frameH / 2 + paste.y * zoom : 0;
  const pasteLeft = Math.max(-frameW / 2, Math.min(frameW / 2 - 96, pasteRawLeft));
  const pasteTop = Math.max(-frameH / 2, Math.min(frameH / 2 - 32, pasteRawTop));
  const pasteBelow = paste ? pasteRawTop < 36 : false;
  const liveFloat = floatMove && floatMove.mode === "menu" ? floatMove : null;
  const floatRawLeft = liveFloat ? pan.x - frameW / 2 + viewSpanLeft(liveFloat.x, liveFloat.clip.w, viewW, mirrorView) * zoom : 0;
  const floatRawTop = liveFloat ? pan.y - frameH / 2 + liveFloat.y * zoom : 0;
  const floatPlace = liveFloat
    ? clampFollowMenu(floatRawLeft, floatRawTop + liveFloat.clip.h * zoom, followBox.stageW, followBox.stageH, followBox.floatW, followBox.floatH)
    : null;
  const liveWarp = warp && warp.tabId === activeId ? warp : null;
  const warpQuad = liveWarp ? warpCorners(liveWarp.clip, liveWarp) : null;
  const warpMinX = warpQuad ? Math.min(...warpQuad.map((corner) => corner.x)) : 0;
  const warpMaxX = warpQuad ? Math.max(...warpQuad.map((corner) => corner.x)) : 0;
  const warpRawLeft = warpQuad ? pan.x - frameW / 2 + viewSpanLeft(warpMinX, warpMaxX - warpMinX, viewW, mirrorView) * zoom : 0;
  const warpRawTop = warpQuad ? pan.y - frameH / 2 + Math.min(...warpQuad.map((corner) => corner.y)) * zoom : 0;
  const warpLeft = Math.max(-frameW / 2, Math.min(frameW / 2 - 120, warpRawLeft));
  const warpTop = Math.max(-frameH / 2, Math.min(frameH / 2 - 32, warpRawTop));
  const warpBelow = liveWarp ? warpRawTop < 36 : false;
  const liveTrim = trim && trim.tabId === activeId ? trim : null;
  const trimRawLeft = liveTrim ? pan.x - frameW / 2 + viewSpanLeft(liveTrim.bounds.x, liveTrim.bounds.w, viewW, mirrorView) * zoom : 0;
  const trimRawTop = liveTrim ? pan.y - frameH / 2 + liveTrim.bounds.y * zoom : 0;
  const trimLeft = Math.max(-frameW / 2, Math.min(frameW / 2 - 168, trimRawLeft));
  const trimTop = Math.max(-frameH / 2, Math.min(frameH / 2 - 32, trimRawTop));
  const trimBelow = liveTrim ? trimRawTop < 36 : false;
  const edgePath = (edges: { x0: number; y0: number; x1: number; y1: number }[]) => {
    let path = "";
    for (const edge of edges) path += `M${edge.x0} ${edge.y0}L${edge.x1} ${edge.y1}`;
    return path;
  };
  const selectOutlinePath = useMemo(() => {
    if ((warp && warp.tabId === activeId) || liveCanvas || liveTrim) return "";
    const outline = floatMove
      ? shiftPixelSelection(
          floatMove.beforeSelect,
          floatMove.x - (floatMove.clip.x ?? 0),
          floatMove.y - (floatMove.clip.y ?? 0),
          { width: size, height },
          { width: size, height },
        )
      : selection;
    if (!outline) return "";
    return edgePath(selectionGridEdges(outline, { width: size, height }));
  }, [selection, floatMove, warp, activeId, liveCanvas, liveTrim, size, height]);
  const pasteOutlinePath = useMemo(() => {
    if (!paste || !clip) return "";
    const landed = pastedSelection(clip, paste.x, paste.y, { width: size, height });
    if (!landed) return "";
    return edgePath(selectionGridEdges(landed, { width: size, height }));
  }, [paste, clip, size, height]);
  const lassoPath = useMemo(() => {
    if (!lassoDraft || lassoDraft.length === 0) return "";
    const first = lassoDraft[0];
    if (!first) return "";
    let path = `M${first.x + 0.5} ${first.y + 0.5}`;
    for (let index = 1; index < lassoDraft.length; index += 1) {
      const point = lassoDraft[index];
      if (point) path += `L${point.x + 0.5} ${point.y + 0.5}`;
    }
    if (lassoDraft.length > 1) path += `L${first.x + 0.5} ${first.y + 0.5}`;
    return path;
  }, [lassoDraft]);
  const symmetryPath = useMemo(() => {
    const guide = symmetryDraft ?? symmetry;
    if (!guide) return "";
    return symmetryGuidePath(guide, { width: size, height });
  }, [symmetry, symmetryDraft, size, height]);
  const selectStrokeWidth = Math.max(1, zoom) <= 3 ? 1 : 2;
  const draftWidth = canvasDraft ? readCanvasEdge(canvasDraft.widthText) : null;
  const draftHeight = canvasDraft ? readCanvasEdge(canvasDraft.heightText) : null;
  const widthChoices = canvasSizeChoices(size);
  const heightChoices = canvasSizeChoices(height);
  const markerTab = tabsRef.current.find((entry) => entry.id === activeId) ?? null;
  const markerLayer = markerTab?.layers.find((entry) => entry.id === activeLayerId) ?? null;
  const markerEditable = markerLayer != null && markerLayer.kind !== "image";
  const markerList = markerLayer && markerLayer.kind !== "image" ? (markerLayer.picks ?? []) : [];
  const markerAngle = (marker: DotPickMarker) => marker.arrows?.[marker.arrows.length - 1]?.angle ?? marker.angle;
  const markerSpan = (marker: DotPickMarker) => clampPickSpan(marker.arrows?.[marker.arrows.length - 1]?.span ?? marker.span ?? PICK_SPAN_DEFAULT);
  const activePick = pickSelected == null ? undefined : markerList.find((marker) => marker.id === pickSelected);
  const activeSpan = activePick ? markerSpan(activePick) : PICK_SPAN_DEFAULT;
  const markerCanPlay = markerTab?.layers.some((layer) => layer.kind !== "image" && pickMarkersMove(layer.picks ?? [])) ?? false;
  const markerLogical = pickMode && markerEditable && size > 0 && height > 0 ? { ok: true as const, width: size, height, scaleX: 1, scaleY: 1, source: "pixel" as const } : null;
  const markerPlane = markerEditable && pixelsRef.current.length === size * height * 4 ? { pixels: pixelsRef.current, width: size, height } : null;
  const overlayMarkers = (pickDraft ? [...markerList, { ...createPickMarker(-1), cells: pickDraft }] : markerList).map((marker) => {
    const angle = markerAngle(marker);
    return angle === marker.angle ? marker : { ...marker, angle };
  });

  return (
    <section
      ref={paneRef}
      className={["canvas-pane", "pixel-pane", pickMode ? "is-marker-studio" : "", (tool === "hand" || handHold) && !pickMode ? "is-hand" : "", handHold ? "is-space-hand" : "", panning ? "is-panning" : "", layerMoving ? "is-layer-moving" : "", reducePreview ? "is-reduce-preview" : ""].filter(Boolean).join(" ")}
      data-tool={tool}
      aria-label={pickMode ? "マーカー設置モード" : "ピクセル"}
      onPointerDown={(event) => event.stopPropagation()}
      onDragOver={(event) => {
        const types = Array.from(event.dataTransfer.types);
        if (types.includes(GIF_FRAME_DRAG)) {
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = "none";
          return;
        }
        if (!pickModeRef.current && isGalleryShotDrag(types)) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          return;
        }
        if (isInternalDrag(types)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={onDrop}
    >
      <input
        ref={projectFileRef}
        type="file"
        accept=".pdxpixel,application/octet-stream"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!file || projectLock.current) return;
          projectLock.current = true;
          void ingestProject(file, null).finally(() => {
            projectLock.current = false;
          });
        }}
      />
      <div className="pixel-topbar" role="toolbar" aria-label="表示メニュー" onPointerDown={(event) => event.stopPropagation()}>
        <div className="pixel-top-cluster">
          <button type="button" className={grid ? "is-on" : undefined} aria-pressed={grid} onClick={() => setGrid((current) => !current)}>
            グリッド
          </button>
          <button type="button" className={alphaEdit ? "is-on" : undefined} aria-pressed={alphaEdit} disabled={reducePreview != null} onClick={() => setAlphaEdit((current) => !current)}>
            透明度編集
          </button>
          {alphaUsed ? (
            <button
              type="button"
              className={alphaOn ? "is-on" : undefined}
              aria-pressed={alphaOn}
              onClick={() => {
                const next = !alphaOnRef.current;
                alphaOnRef.current = next;
                const tab = currentTab();
                if (tab) tab.alphaOn = next;
                setAlphaOn(next);
                setRev((value) => value + 1);
                scheduleSave();
              }}
            >
              透明度反映 {alphaOn ? "ON" : "OFF"}
            </button>
          ) : null}
          <div className={`pixel-split-control pixel-ground-split is-${backdrop}`}>
            <span className="pixel-ground-label">下地色</span>
            <select
              className="pixel-ground-menu"
              aria-label="下地色"
              value={backdrop}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "checker" || value === "white" || value === "green" || value === "black") chooseBackdrop(value);
              }}
            >
              <option value="checker">透明</option>
              <option value="white">白</option>
              <option value="green">緑</option>
              <option value="black">黒</option>
            </select>
          </div>
        </div>
        <div className="pixel-top-cluster">
          <div className="pixel-zoom" role="group" aria-label="表示倍率">
            <div className="pixel-zoom-split pixel-split-control">
            <HoverTip text="縮小">
              <button
                type="button"
                className={zoomFlash === "out" ? "is-flash" : undefined}
                disabled={zoom <= PIXEL_ZOOM_MIN}
                onClick={() => {
                  flashZoomSide("out");
                  const next = Math.max(PIXEL_ZOOM_MIN, zoom - 1);
                  zoomPickRef.current = next;
                  setZoomPick(next);
                  scheduleSave();
                }}
              >
                －
              </button>
            </HoverTip>
            <HoverTip text="画面にフィットさせる">
              <button
                type="button"
                onClick={() => {
                  fitCanvas();
                  scheduleSave();
                }}
              >
                フィット
              </button>
            </HoverTip>
            <HoverTip text="拡大">
              <button
                type="button"
                className={zoomFlash === "in" ? "is-flash" : undefined}
                disabled={zoom >= PIXEL_ZOOM_MAX}
                onClick={() => {
                  flashZoomSide("in");
                  const next = Math.min(PIXEL_ZOOM_MAX, zoom + 1);
                  zoomPickRef.current = next;
                  setZoomPick(next);
                  scheduleSave();
                }}
              >
                ＋
              </button>
            </HoverTip>
            </div>
          </div>
          <button
            type="button"
            className={mirrorView ? "is-on" : undefined}
            aria-pressed={mirrorView}
            title="表示だけを左右反転します。画像データ、ドット見本、書き出し、コピー、保存は変わりません"
            onClick={() => setMirrorView((current) => !current)}
          >
            反転表示
          </button>
        </div>
        <div className="pixel-top-cluster">
          <HoverTip text="キャンバスサイズを変更">
          <button
            type="button"
            className={canvasDraft ? "is-on" : undefined}
            aria-pressed={!!canvasDraft}
            disabled={!ready || ask !== null || paste !== null || liveWarp !== null || liveTrim !== null || reducePreview != null}
            onClick={() => {
              if (pasteRef.current || warpRef.current || canvasRef.current || trimRef.current) return;
              abandonEllipse(true);
              symmetryDrag.current = null;
              setSymmetryDraft(null);
              beginCanvas();
            }}
          >
            サイズ変更
          </button>
          </HoverTip>
          <button
            type="button"
            className="is-danger"
            disabled={!ready || ask !== null || canvasDraft !== null || liveWarp !== null || liveTrim !== null || reducePreview != null}
            onClick={() => {
              const edge = isPixelSize(size) && size === height ? size : 64;
              setAsk({ kind: "blank", size: edge });
            }}
          >
            初期化
          </button>
          <button type="button" disabled={!ready || ask !== null} onClick={() => sheetInput.current?.click()}>
            スプライトを読み込む
          </button>
        </div>
      </div>
      <div className="pixel-work">
      {pickMode ? (
        <aside className="pixel-marker-col" aria-label="マーカー一覧" onPointerDown={(event) => event.stopPropagation()}>
          <div className="pixel-fold-bar">
            <span>マーカー一覧</span>
          </div>
          <div className="marker-list" key={pickTick}>
            <p className="marker-list-title">{markerLayer ? markerLayer.name : "レイヤー"}</p>
            {markerLayer?.kind === "image" ? <p className="marker-list-empty">画像レイヤーにはマーカーを置けません。右の通常レイヤーを選んでください。</p> : null}
            {markerEditable && markerList.length === 0 && !pickDraft ? <p className="marker-list-empty">まだありません</p> : null}
            {pickDraft ? (
              <p className="marker-list-empty">
                {pickDraft.length > 0
                  ? `新しい範囲 ${pickDraft.length}ドット。矢印をキャンバスへドロップすると、この範囲だけのマーカーになります。`
                  : "矢印をキャンバスへドロップするとマーカーを追加します。範囲はペンや塗りつぶしで描けます。"}
              </p>
            ) : activePick ? (
              <p className="marker-list-empty">選択中のマーカーだけを編集しています。別の矢印をドロップすると、範囲を共有しない空のマーカーが追加されます。</p>
            ) : null}
            {markerList.length > 0 ? (
              <ol>
                {markerList.map((marker, index) => {
                  const selected = marker.id === pickSelected && !pickDraft;
                  return (
                    <li
                      key={marker.id}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 128));
                        const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 52));
                        setMarkerMenu({ id: marker.id, x, y });
                      }}
                    >
                      <div className="marker-list-row">
                        <button
                          type="button"
                          className={selected ? "marker-list-pick is-on" : "marker-list-pick"}
                          aria-pressed={selected}
                          aria-label={`${index + 1} ${pickMotion(marker) === "slide" ? "スライド" : "プッシュ"} ${marker.cells.length}ドット`}
                          onClick={() => {
                            selectMarker(marker.id);
                          }}
                        >
                          <span className="marker-list-index">{index + 1}</span>
                          <span className="marker-list-name">{pickMotion(marker) === "slide" ? "スライド" : "プッシュ"}</span>
                          <span className={pickMotion(marker) === "slide" ? "pixel-motion-mark is-slide" : "pixel-motion-mark is-push"} style={{ transform: `rotate(${markerAngle(marker)}rad)` }} aria-hidden="true">
                            →
                          </span>
                          <span className="marker-list-pace">{marker.cells.length}</span>
                        </button>
                        <button
                          type="button"
                          className="marker-list-remove"
                          aria-label={`${index + 1} マーカーを削除`}
                          disabled={markerPlay}
                          onClick={() => {
                            setPickDraft(null);
                            setPickSelected(marker.id);
                            const next = markerList.filter((entry) => entry.id !== marker.id);
                            commitActivePicks(next);
                            const first = next[0]?.id ?? null;
                            setPickSelected(first);
                            if (first == null) {
                              setPickDraft([]);
                              setPickTool("pen");
                            }
                          }}
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : null}
          </div>
        </aside>
      ) : null}
      <div className="pixel-toolrail" role="toolbar" aria-label="編集ツール">
        <div className="pixel-toolrail-tools">
        {TOOLS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            ref={entry.id === "select" ? selectToolRef : undefined}
            className={[tool === entry.id && !handHold ? "is-on" : "", entry.id === "move" ? "is-move" : ""].filter(Boolean).join(" ") || undefined}
            aria-pressed={tool === entry.id}
            data-pixel-tool={entry.id}
            onClick={() => {
              moveRef.current = null;
              setLayerMoving(false);
              abandonEllipse(true);
              symmetryDrag.current = null;
              setSymmetryDraft(null);
              if (entry.id === "select") {
                toolRef.current = "select";
                setTool("select");
                setShapeOpen(true);
                return;
              }
              setShapeOpen(false);
              toolRef.current = entry.id;
              setTool(entry.id);
              if (entry.id === "move" && selectionRef.current && !floatMoveRef.current) beginFloat("tool");
            }}
          >
            {entry.id === "move" ? (
              <svg className="pixel-tool-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2.75v18.5M2.75 12h18.5" />
                <path d="M12 2.75 9.1 5.65M12 2.75l2.9 2.9M12 21.25 9.1 18.35M12 21.25l2.9-2.9M2.75 12l2.9-2.9M2.75 12l2.9 2.9M21.25 12l-2.9-2.9M21.25 12l-2.9 2.9" />
              </svg>
            ) : null}
            {entry.label}
          </button>
        ))}
        <button
          type="button"
          className={tool === "hand" || handHold ? "is-on is-hand" : "is-hand"}
          aria-pressed={tool === "hand"}
          data-pixel-tool="hand"
          onClick={() => {
            moveRef.current = null;
            setLayerMoving(false);
            abandonEllipse(true);
            symmetryDrag.current = null;
            setSymmetryDraft(null);
            setShapeOpen(false);
            toolRef.current = "hand";
            setTool("hand");
          }}
        >
          <svg className="pixel-tool-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 11.2V7.4a1.35 1.35 0 0 1 2.7 0" />
            <path d="M10.7 10.6V5.2a1.35 1.35 0 0 1 2.7 0V11" />
            <path d="M13.4 10.4V6.8a1.35 1.35 0 0 1 2.7 0v6.4c0 3.3-2.1 5.6-5.5 5.6h-.7c-2.6 0-4.3-1.2-5.1-3.2L4.4 12.4a1.25 1.25 0 0 1 2.2-1.2L8 13.6" />
          </svg>
          手のひら
        </button>
        </div>
        <div className={stampOpen ? "pixel-stamp-pane is-open" : "pixel-stamp-pane"} aria-label="スタンプ" onPointerDown={(event) => event.stopPropagation()}>
          <button
            type="button"
            className={tool === "stamp" && !handHold ? "is-on" : undefined}
            aria-pressed={tool === "stamp"}
            aria-expanded={stampOpen}
            onClick={() => {
              moveRef.current = null;
              setLayerMoving(false);
              abandonEllipse(true);
              symmetryDrag.current = null;
              setSymmetryDraft(null);
              setShapeOpen(false);
              toolRef.current = "stamp";
              setTool("stamp");
              setStampOpen((open) => !open);
            }}
          >
            スタンプ
          </button>
          <button type="button" disabled={!ready || !stampsLoaded || ask !== null || reducePreview != null} onClick={registerStamp}>
            登録
          </button>
          {stampOpen ? (
            <>
          <div className="pixel-stamp-preview">
            <canvas ref={stampPreviewRef} width={1} height={1} aria-label="スタンプのプレビュー" />
          </div>
          <ul className="pixel-stamp-list">
            {stamps.length === 0 ? <li className="pixel-stamp-empty">まだありません</li> : null}
            {stamps.map((entry) => (
              <li key={entry.id} className={entry.id === stampId ? "is-on" : undefined}>
                {stampEdit?.id === entry.id ? (
                  <input
                    className="pixel-stamp-rename"
                    value={stampEdit.text}
                    aria-label="スタンプ名"
                    autoFocus
                    onChange={(event) => {
                      const next = { id: entry.id, text: event.target.value };
                      stampEditRef.current = next;
                      setStampEdit(next);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitStampName();
                      } else if (event.key === "Escape") {
                        event.preventDefault();
                        stampEditRef.current = null;
                        setStampEdit(null);
                      }
                    }}
                    onBlur={() => {
                      if (stampEditRef.current?.id === entry.id) commitStampName();
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="pixel-stamp-name"
                    onClick={() => setStampId(entry.id)}
                    onDoubleClick={() => {
                      const next = { id: entry.id, text: entry.name };
                      stampEditRef.current = next;
                      setStampEdit(next);
                    }}
                  >
                    {entry.name}
                  </button>
                )}
                <button
                  type="button"
                  className="pixel-stamp-x"
                  aria-label={`${entry.name}を削除`}
                  onClick={() => setStampDelete({ id: entry.id, name: entry.name })}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
            </>
          ) : null}
        </div>
      </div>
      <div className="pixel-center">
      <div
        className={gifOver ? "pixel-stage is-frame-drop" : "pixel-stage"}
        ref={stageRef}
        onPointerDown={(event) => {
          beginPan(event);
          beginPenApproach(event);
          beginOutsideGesture(event);
        }}
        onPointerMove={(event) => {
          movePan(event);
          movePenApproach(event);
          moveOutsideGesture(event);
        }}
        onPointerUp={(event) => {
          endPan(event);
          endPenApproach(event);
          endOutsideGesture(event);
        }}
        onPointerCancel={(event) => {
          endPan(event);
          endPenApproach(event);
          endOutsideGesture(event);
        }}
        onAuxClick={(event) => event.preventDefault()}
        onDragEnter={(event) => {
          if (pickModeRef.current) return;
          if (!Array.from(event.dataTransfer.types).includes(GIF_FRAME_DRAG)) return;
          event.preventDefault();
          event.stopPropagation();
          setGifOver(true);
        }}
        onDragOver={(event) => {
          if (pickModeRef.current) return;
          if (!Array.from(event.dataTransfer.types).includes(GIF_FRAME_DRAG)) return;
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = "copy";
          if (!gifOver) setGifOver(true);
        }}
        onDragLeave={(event) => {
          const next = event.relatedTarget;
          if (next instanceof Node && event.currentTarget.contains(next)) return;
          setGifOver(false);
        }}
        onDrop={(event) => {
          if (pickModeRef.current) return;
          if (!Array.from(event.dataTransfer.types).includes(GIF_FRAME_DRAG)) return;
          event.preventDefault();
          event.stopPropagation();
          setGifOver(false);
          takeGifFrame(event.dataTransfer.getData(GIF_FRAME_DRAG));
        }}
      >
        {gifOver ? <p className="pixel-drop-hint">ドロップすると新しいキャンバスになります</p> : null}
        {reducePreview ? <p className="pixel-reduce-banner">減色プレビュー中・編集できません</p> : null}
        <span className="pixel-size-badge" aria-live="polite">
          {size}×{height}
        </span>
        <div
          className={["pixel-frame", motionGhost?.over ? `is-motion-over is-${motionGhost.motion}` : ""].filter(Boolean).join(" ")}
          ref={frameRef}
          style={{
            width: frameW,
            height: frameH,
            transform: `${pickMode ? "translate(-50%, -50%)" : `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))`}${mirrorView ? " scaleX(-1)" : ""}`,
            transformOrigin: "center center",
            ["--pixel-zoom" as string]: `${displayZoom}px`,
          }}
        >
          <div className={backdrop === "checker" ? "pixel-checker" : `pixel-checker is-${backdrop}`} aria-hidden="true" />
          <canvas
            ref={viewRef}
            width={viewW}
            height={viewH}
            aria-label="ピクセルキャンバス"
            style={{ width: frameW, height: frameH }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerLeave={() => {
              if (toolRef.current === "stamp") paintStampGhost(null);
            }}
            onPointerUp={endStroke}
            onPointerCancel={cancelStroke}
            onContextMenu={(event) => {
              event.preventDefault();
            }}
          />
          {pickMode && markerLogical && !markerPlay ? (
            <DotPickOverlay
              sourceRef={markerPlaneRef}
              logical={markerLogical}
              markers={overlayMarkers}
              activeId={pickDraft ? -1 : pickSelected}
              tool={pickTool === "arrow" ? null : pickTool}
              brush={pickBrush}
              blocking
              mirrorX={mirrorView}
              plane={markerPlane}
              style={{ position: "absolute", inset: 0, width: frameW, height: frameH, zIndex: 4 }}
              onPaint={paintMarkerSelection}
            />
          ) : null}
          {pickMode && markerLogical && !markerPlay ? (
            <PixelMotionArrows
              markers={markerList}
              activeId={pickDraft ? null : pickSelected}
              enabled={markerEditable && !markerPlay}
              mirrorX={mirrorView}
              style={{ position: "absolute", inset: 0, width: frameW, height: frameH, zIndex: 6 }}
              onSelect={selectMarker}
              onAim={aimMarker}
            />
          ) : null}
          {grid ? <div className="pixel-grid" aria-hidden="true" /> : null}
          {tool === "stamp" ? <canvas ref={stampGhostRef} className="pixel-stamp-ghost" aria-hidden="true" /> : null}
          {selection || lassoDraft || gradLine || paste || warp || liveCanvas || liveTrim ? (
            <canvas ref={selectMaskRef} className="pixel-select-mask" aria-hidden="true" />
          ) : null}
          {selectOutlinePath || pasteOutlinePath || lassoPath || symmetryPath ? (
            <svg className="pixel-select-mask" viewBox={`0 0 ${viewW} ${viewH}`} preserveAspectRatio="none" aria-hidden="true">
              {selectOutlinePath ? (
                <path d={selectOutlinePath} fill="none" stroke="#ffe14a" strokeWidth={selectStrokeWidth} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
              ) : null}
              {lassoPath ? (
                <path d={lassoPath} fill="none" stroke="#ffe14a" strokeWidth={selectStrokeWidth} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
              ) : null}
              {pasteOutlinePath ? (
                <path d={pasteOutlinePath} fill="none" stroke="#7dffb3" strokeWidth={selectStrokeWidth} strokeLinecap="square" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
              ) : null}
              {symmetryPath ? (
                <path d={symmetryPath} fill="none" stroke="#2ee6ff" strokeWidth={selectStrokeWidth} strokeLinecap="butt" vectorEffect="non-scaling-stroke" />
              ) : null}
            </svg>
          ) : null}
        </div>
        {selection && tool === "select" && !selecting && !paste && !warp && !liveCanvas && !liveTrim && !floatMove && selectPlace && !reducePreview ? (
          <div
            ref={selectMenuRef}
            className="pixel-select-menu is-follow"
            style={{
              left: `calc(50% + ${selectPlace.left}px)`,
              top: `calc(50% + ${selectPlace.top}px)`,
            }}
            role="menu"
            aria-label="選択範囲"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button type="button" onClick={() => runSelection("clear")}>
              消去
            </button>
            <button type="button" onClick={() => runSelection("fill")}>
              塗りつぶし
            </button>
            <button
              type="button"
              onClick={() => {
                setShapeOpen(false);
                beginFloat("menu");
              }}
            >
              移動
            </button>
            <button
              type="button"
              onClick={() => {
                setShapeOpen(false);
                beginWarp();
              }}
            >
              変形
            </button>
            <button type="button" onClick={copyPixels}>
              コピー
            </button>
            <button type="button" onClick={cutPixels}>
              切り取り
            </button>
            <button type="button" onClick={invertSelectionMask}>
              範囲反転
            </button>
            <button type="button" onClick={deleteSelectionMask}>
              範囲削除
            </button>
          </div>
        ) : null}
        {liveFloat && floatPlace ? (
          <div
            ref={floatMenuRef}
            className="pixel-select-menu is-follow"
            style={{
              left: `calc(50% + ${floatPlace.left}px)`,
              top: `calc(50% + ${floatPlace.top}px)`,
            }}
            role="menu"
            aria-label="選択範囲の移動"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button type="button" onClick={confirmFloat}>
              決定
            </button>
            <button type="button" onClick={cancelFloat}>
              キャンセル
            </button>
          </div>
        ) : null}
        {paste ? (
          <div
            className={pasteBelow ? "pixel-select-menu is-below" : "pixel-select-menu"}
            style={{
              left: `calc(50% + ${pasteLeft}px)`,
              top: `calc(50% + ${pasteBelow ? pasteTop + (clip?.h ?? 0) * zoom : pasteTop}px)`,
            }}
            role="menu"
            aria-label="貼り付け"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button type="button" onClick={confirmPaste}>
              決定
            </button>
            <button type="button" onClick={cancelPaste}>
              キャンセル
            </button>
          </div>
        ) : null}
        {liveWarp ? (
          <div
            className={warpBelow ? "pixel-select-menu is-below" : "pixel-select-menu"}
            style={{
              left: `calc(50% + ${warpLeft}px)`,
              top: `calc(50% + ${warpTop}px)`,
            }}
            role="menu"
            aria-label="変形"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <span>{liveWarp.scope === "selection" ? "選択範囲" : "画像全体"}</span>
            <button type="button" onClick={confirmWarp}>
              確定
            </button>
            <button type="button" onClick={cancelWarp}>
              キャンセル
            </button>
          </div>
        ) : null}
        {liveTrim ? (
          <div
            className={trimBelow ? "pixel-select-menu is-below" : "pixel-select-menu"}
            style={{
              left: `calc(50% + ${trimLeft}px)`,
              top: `calc(50% + ${trimTop}px)`,
            }}
            role="menu"
            aria-label="透明余白のトリミング"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <span>
              {liveTrim.width}×{liveTrim.height} → {liveTrim.bounds.w}×{liveTrim.bounds.h}
            </span>
            <button type="button" onClick={confirmTrim}>
              確定
            </button>
            <button type="button" onClick={cancelTrim}>
              キャンセル
            </button>
          </div>
        ) : null}
      </div>
      {pickMode ? (
        <div className="pixel-marker-bar" role="toolbar" aria-label="マーカー設置" onPointerDown={(event) => event.stopPropagation()}>
          <span className="pixel-marker-title">マーカー設置モード</span>
          <span className="dot-pick-span">
            サイズ
            <button type="button" aria-label="ペンサイズを下げる" disabled={pickBrush <= PICK_BRUSH_MIN || markerPlay} onClick={() => setPickBrush((sizeNow) => clampPickBrush(sizeNow - 1))}>
              −
            </button>
            <span>{pickBrush}</span>
            <button type="button" aria-label="ペンサイズを上げる" disabled={pickBrush >= PICK_BRUSH_MAX || markerPlay} onClick={() => setPickBrush((sizeNow) => clampPickBrush(sizeNow + 1))}>
              ＋
            </button>
          </span>
          {(["pen", "eraser", "fill", "rect"] as const).map((entry) => (
            <button
              key={entry}
              type="button"
              aria-pressed={pickTool === entry}
              className={pickTool === entry ? "is-on" : undefined}
              disabled={markerPlay || !markerEditable || (pickDraft == null && pickSelected == null)}
              title={entry === "fill" ? "つながった描き込みを、このマーカーの選択範囲に足します" : undefined}
              onClick={() => setPickTool(pickTool === entry ? null : entry)}
            >
              {entry === "pen" ? "ペン" : entry === "eraser" ? "消しゴム" : entry === "fill" ? "塗りつぶし" : "矩形"}
            </button>
          ))}
          <button type="button" title="描かれているドットだけを、このマーカーの選択範囲にします" disabled={markerPlay || !markerEditable || (pickDraft == null && pickSelected == null)} onClick={selectAllOpaque}>
            全選択
          </button>
          <button type="button" title="このマーカーの選択範囲だけを解除します" disabled={markerPlay || !markerEditable || (pickDraft == null && pickSelected == null)} onClick={() => setActiveCells([])}>
            全消去
          </button>
          {PICK_MOTIONS.map((motion) => (
            <button
              key={motion.id}
              type="button"
              className={motion.id === "slide" ? "pixel-motion-tool is-slide" : "pixel-motion-tool is-push"}
              aria-label={`${motion.label}矢印をキャンバスへドラッグ`}
              title={`${motion.label}矢印。${motion.hint}。キャンバスへドラッグして追加します`}
              disabled={markerPlay || !markerEditable}
              onPointerDown={(event) => beginMotionDrag(event, motion.id)}
              onPointerMove={moveMotionDrag}
              onPointerUp={endMotionDrag}
              onPointerCancel={cancelMotionDrag}
            >
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d="M8 24h22M22 12l12 12-12 12" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {motion.label}
            </button>
          ))}
          <span className="dot-pick-span">
            強度
            <button type="button" aria-label="強さを下げる" disabled={!activePick || markerPlay || pickDraft != null || activeSpan <= PICK_SPAN_MIN} onClick={() => patchActivePick({ span: stepPickSpan(activeSpan, -1) })}>
              −
            </button>
            <span>{activePick && pickDraft == null ? activeSpan.toFixed(2) : "—"}</span>
            <button type="button" aria-label="強さを上げる" disabled={!activePick || markerPlay || pickDraft != null || activeSpan >= PICK_SPAN_MAX} onClick={() => patchActivePick({ span: stepPickSpan(activeSpan, 1) })}>
              ＋
            </button>
          </span>
          <button type="button" disabled={!activePick || markerPlay || pickDraft != null} onClick={duplicateActiveMarker}>
            複製
          </button>
          <button type="button" disabled={markerPlay || !markerEditable || (!activePick && !(pickDraft && pickDraft.length > 0))} onClick={deleteActiveMarker}>
            削除
          </button>
          <div className="pixel-zoom" role="group" aria-label="表示倍率">
            <button
              type="button"
              aria-label="縮小"
              disabled={displayZoom <= 1.05}
              onClick={() => {
                const fit = markerFitRef.current;
                const current = markerZoomRef.current ?? (fit > 0 ? fit : displayZoom);
                setMarkerZoom(Math.max(1, current - 1));
              }}
            >
              −
            </button>
            <span>×{displayZoom >= 10 ? displayZoom.toFixed(0) : displayZoom.toFixed(1)}</span>
            <button
              type="button"
              aria-label="拡大"
              disabled={!(markerFit > 0) || displayZoom >= markerFit - 0.05}
              onClick={() => {
                const fit = markerFitRef.current;
                if (!(fit > 0)) return;
                const current = markerZoomRef.current ?? fit;
                const next = Math.min(fit, current + 1);
                setMarkerZoom(next >= fit - 0.05 ? null : next);
              }}
            >
              ＋
            </button>
            <button type="button" onClick={() => setMarkerZoom(null)}>
              画面フィット
            </button>
            <button type="button" className={grid ? "is-on" : undefined} aria-pressed={grid} title="ドットの境界を表示します。画像とマーカーは変わりません" onClick={() => setGrid((current) => !current)}>
              グリッド
            </button>
          </div>
          <button type="button" aria-pressed={markerPlay} className={markerPlay ? "is-on" : undefined} disabled={!markerCanPlay && !markerPlay} onClick={toggleMarkerPlay}>
            {markerPlay ? "停止" : "再生"}
          </button>
          <button type="button" disabled={gifAsk != null} title="16枚のマーカーアニメーションを書き出します。保存先は次の画面で選べます" onClick={() => openMarkerGif("all", null)}>
            GIF書き出し
          </button>
          <button type="button" onClick={leaveMarkerStudio}>
            終了
          </button>
        </div>
      ) : null}
      {motionGhost ? (
        <span className={motionGhost.motion === "slide" ? "pixel-motion-ghost is-slide" : "pixel-motion-ghost is-push"} style={{ left: motionGhost.x, top: motionGhost.y }} aria-hidden="true">
          <svg viewBox="0 0 48 48">
            <path d="M8 24h22M22 12l12 12-12 12" fill="none" stroke="#1c1408" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M8 24h22M22 12l12 12-12 12" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      ) : null}
      <div className="pixel-split" role="separator" aria-orientation="horizontal" aria-label="キャンバスとメニューの境界" onPointerDown={beginSplit} />
      <div
        ref={dockRef}
        className="pixel-dock"
        style={{
          minHeight: dockMin,
          maxHeight: dockPx != null ? Math.max(dockPx, dockMin) : "none",
          ...(dockPx != null ? { height: Math.max(dockPx, dockMin) } : {}),
        }}
      >
        <div className="pixel-tool-rows">
          <div className="pixel-tools pixel-menu-line pixel-menu-grouped" role="toolbar" aria-label="編集操作">
            <div className="pixel-menu-pack">
              <div className="pixel-split-control pixel-history-split">
              <button type="button" className="is-history" disabled={!ready || ask !== null || !canUndo || liveWarp !== null || canvasDraft !== null || liveTrim !== null || reducePreview != null} onClick={undoPixels}>
                戻す
              </button>
              <button type="button" className="is-history" disabled={!ready || ask !== null || !canRedo || liveWarp !== null || canvasDraft !== null || liveTrim !== null || reducePreview != null} onClick={redoPixels}>
                やり直す
              </button>
              </div>
            </div>
            <div className="pixel-menu-pack">
              <button type="button" className={perfect ? "is-on" : undefined} aria-pressed={perfect} onClick={() => setPerfect((current) => !current)}>
                ピクセルパーフェクト {perfect ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                disabled={!ready || ask !== null || paste !== null || liveWarp !== null || liveCanvas !== null || liveTrim !== null || floatMove !== null || layerRows.find((layer) => layer.id === activeLayerId)?.kind === "image" || reducePreview != null}
                title="選択中の通常レイヤーの外側に、1pxのフチを新しいレイヤーで作ります。元のレイヤーは変えません。"
                onClick={() => setOutlineOpen(true)}
              >
                アウトライン追加
              </button>
            </div>
            <div className="pixel-menu-pack">
              <button type="button" className="is-danger" disabled={!ready || ask !== null || liveWarp !== null || canvasDraft !== null || liveTrim !== null || reducePreview != null} onClick={askWipe}>
                全消去
              </button>
              {alphaUsed ? (
                <button
                  type="button"
                  className="is-ink-blue"
                  disabled={!ready || ask !== null || liveWarp !== null || canvasDraft !== null || liveTrim !== null || paste !== null || floatMove !== null || reducePreview != null}
                  title="透明度編集で付けた半透明だけを消します。ドットの色・形・位置は残し、不透明に戻します。"
                  onClick={clearPartialInk}
                >
                  半透明全消去
                </button>
              ) : null}
            </div>
          </div>
          <div className="pixel-tools pixel-menu-line" role="toolbar" aria-label="選択と変形">
            <button
              type="button"
              disabled={!selection || !ready || ask !== null || paste !== null || liveWarp !== null || liveCanvas !== null || liveTrim !== null || floatMove !== null || reducePreview != null}
              title="選択範囲の枠だけを解除します。ドットや画像は消しません"
              onClick={deleteSelectionMask}
            >
              範囲削除
            </button>
            <button
              type="button"
              disabled={!ready || ask !== null || liveWarp !== null || canvasDraft !== null || liveTrim !== null || paste !== null || floatMove !== null || reducePreview != null}
              title="通常は描いたドットを選びます。透明度の編集中は、透明度を付けたドットだけを選び、不透明な元の絵は選びません。"
              onClick={selectAllDrawn}
            >
              描画部分のみ選択
            </button>
            <button
              type="button"
              disabled={!ready || ask !== null || paste !== null || liveWarp !== null || liveCanvas !== null || liveTrim !== null || floatMove !== null || reducePreview != null}
              title="範囲選択中はその中だけ、なければ編集中のレイヤー全体をコピーします。キャンバスは変わりません"
              onClick={copyPixels}
            >
              コピー
            </button>
            <button
              type="button"
              disabled={!clip || paste !== null || liveWarp !== null || liveCanvas !== null || liveTrim !== null || reducePreview != null}
              onClick={() => {
                if (!pixelClipboard.clip || pasteRef.current || warpRef.current || canvasRef.current || trimRef.current) return;
                abandonEllipse(true);
                symmetryDrag.current = null;
                setSymmetryDraft(null);
                beginPaste();
              }}
            >
              ペースト
            </button>
            <button
              type="button"
              className={tool === "warp" || liveWarp ? "is-on" : undefined}
              aria-pressed={tool === "warp" || !!liveWarp}
              disabled={!ready || ask !== null || paste !== null || liveCanvas !== null || liveTrim !== null || reducePreview != null}
              onClick={() => {
                if (pasteRef.current || canvasRef.current || trimRef.current) return;
                abandonEllipse(true);
                symmetryDrag.current = null;
                setSymmetryDraft(null);
                setTool("warp");
                if (!warpRef.current) beginWarp();
              }}
            >
              変形
            </button>
            <button type="button" data-warp-flip="" disabled={!ready || ask !== null || canvasDraft !== null || liveTrim !== null || reducePreview != null} title="選択がなければ今のレイヤーをすぐ反転します。選択中や変形中は、プレビューだけを反転します" onClick={flipHorizontal}>
              左右反転
            </button>
            <button type="button" data-warp-flip="" disabled={!ready || ask !== null || canvasDraft !== null || liveTrim !== null || reducePreview != null} title="選択がなければ今のレイヤーをすぐ反転します。選択中や変形中は、プレビューだけを反転します" onClick={flipVertical}>
              上下反転
            </button>
          </div>
          {liveWarp ? (
            <div className="pixel-tools pixel-warp">
              <span>{liveWarp.scope === "selection" ? "選択範囲" : "画像全体"}</span>
              {(
                [
                  ["width", "幅", String(warpEdge(liveWarp.clip.w, liveWarp.scaleX))],
                  ["height", "高さ", String(warpEdge(liveWarp.clip.h, liveWarp.scaleY))],
                  ["scaleX", "横倍", String(Math.round(liveWarp.scaleX * 100) / 100)],
                  ["scaleY", "縦倍", String(Math.round(liveWarp.scaleY * 100) / 100)],
                  ["degrees", "角度", String(liveWarp.degrees)],
                ] as const
              ).map(([field, label, value]) => (
                <label key={field}>
                  {label}
                  <input
                    type="number"
                    step={field === "scaleX" || field === "scaleY" ? "0.1" : "1"}
                    aria-label={`変形の${label}`}
                    value={warpText?.field === field ? warpText.text : value}
                    onFocus={() => setWarpText({ field, text: value })}
                    onChange={(event) => {
                      const text = event.target.value;
                      setWarpText({ field, text });
                      const parsed = Number(text);
                      if (!Number.isFinite(parsed) || !warpRef.current) return;
                      const current = warpRef.current;
                      if (field === "width") {
                        const scales = warpSetWidth(current.clip, current.scaleY, parsed, current.lock);
                        publishWarp({ ...current, ...scales });
                      } else if (field === "height") {
                        const scales = warpSetHeight(current.clip, current.scaleX, parsed, current.lock);
                        publishWarp({ ...current, ...scales });
                      } else if (field === "scaleX") {
                        const scaleX = clampWarpScale(current.clip.w, parsed);
                        publishWarp({ ...current, scaleX, scaleY: current.lock ? clampWarpScale(current.clip.h, scaleX) : current.scaleY });
                      } else if (field === "scaleY") {
                        const scaleY = clampWarpScale(current.clip.h, parsed);
                        publishWarp({ ...current, scaleY, scaleX: current.lock ? clampWarpScale(current.clip.w, scaleY) : current.scaleX });
                      } else {
                        publishWarp({ ...current, degrees: parsed });
                      }
                    }}
                    onBlur={() => setWarpText(null)}
                  />
                </label>
              ))}
              <button type="button" className={liveWarp.lock ? "is-on" : undefined} aria-pressed={liveWarp.lock} onClick={() => {
                const current = warpRef.current;
                if (!current) return;
                publishWarp({ ...current, lock: !current.lock, scaleY: current.lock ? current.scaleY : clampWarpScale(current.clip.h, current.scaleX) });
              }}>
                縦横比固定
              </button>
              <button type="button" onClick={() => { const current = warpRef.current; if (current) publishWarp({ ...current, degrees: 90 }); }}>90°</button>
              <button type="button" onClick={() => { const current = warpRef.current; if (current) publishWarp({ ...current, degrees: 180 }); }}>180°</button>
              <button type="button" onClick={() => { const current = warpRef.current; if (current) publishWarp({ ...current, degrees: 270 }); }}>270°</button>
              <label>
                補間
                <select
                  aria-label="変形の補間"
                  title="ドットは高解像度で変形してから、元の色のまま戻します"
                  value={liveWarp.filter}
                  onChange={(event) => {
                    const current = warpRef.current;
                    if (!current) return;
                    const value = event.target.value;
                    const filter: WarpLive["filter"] = value === "bilinear" ? "bilinear" : value === "dot" ? "dot" : "nearest";
                    publishWarp({ ...current, filter });
                  }}
                >
                  <option value="dot">ドット</option>
                  <option value="nearest">最近傍</option>
                  <option value="bilinear">滑らか</option>
                </select>
              </label>
            </div>
          ) : null}
          {liveTrim ? (
            <div className="pixel-tools pixel-trim">
              <span>
                {liveTrim.width}×{liveTrim.height} → {liveTrim.bounds.w}×{liveTrim.bounds.h}
              </span>
              <span>左 {liveTrim.bounds.left}</span>
              <span>右 {liveTrim.bounds.right}</span>
              <span>上 {liveTrim.bounds.top}</span>
              <span>下 {liveTrim.bounds.bottom}</span>
            </div>
          ) : null}
        </div>
        <div className="pixel-menu-rule" role="separator" aria-orientation="horizontal" />
        <div className="pixel-bottom">
          <div className="pixel-colors">
            {alphaEdit ? (
              <div className="pixel-color-head">
                <span className="pixel-current" style={{ background: colorCss(alphaChip) }} aria-hidden="true" />
                <span className="pixel-current-name">透明度 {alphaStep}%</span>
              </div>
            ) : (
              <div className="pixel-color-head">
                <span className="pixel-palette-heading">カラーパレット</span>
                <span className="pixel-current" style={chosen ? { background: colorCss(chosen) } : undefined} aria-hidden="true" />
                <span className="pixel-current-name">{chosen ? `RGB ${chosen.r} ${chosen.g} ${chosen.b}` : "透明"}</span>
                {reduceMode || reducedOn ? (
                  <>
                    <span className="pixel-reduce-toggle" role="group" aria-label="モード">
                      <button
                        type="button"
                        title="減色モードを終了するか確認します"
                        onClick={() => setReduceModeAsk(true)}
                      >
                        通常
                      </button>
                      <button
                        type="button"
                        className="is-on"
                        aria-pressed={true}
                        aria-haspopup="dialog"
                        title="減色"
                        onClick={openReduceDialog}
                      >
                        減色
                      </button>
                    </span>
                    <span className="pixel-reduce-status">減色中</span>
                  </>
                ) : (
                  <>
                    <span className="pixel-reduce-toggle" role="group" aria-label="色数パレット">
                      <button
                        type="button"
                        className={palettePick === "normal" ? "is-on" : undefined}
                        aria-pressed={palettePick === "normal"}
                        title="通常モード"
                        onClick={() => setPalettePick("normal")}
                      >
                        通常
                      </button>
                      {(
                        [
                          [16, "16色", PALETTE_PRESETS[16].name],
                          [32, "32色", PALETTE_PRESETS[32].name],
                          [64, "64色", PALETTE_PRESETS[64].name],
                          [128, "128色", PALETTE_PRESETS[128].name],
                          [256, "256色", PALETTE_PRESETS[256].name],
                        ] as const
                      ).map(([id, label, title]) => (
                        <button
                          key={label}
                          type="button"
                          className={palettePick === id ? "is-on" : undefined}
                          aria-pressed={palettePick === id}
                          title={title}
                          onClick={() => setPalettePick(id)}
                        >
                          {label}
                        </button>
                      ))}
                    </span>
                    <HoverTip text="色数を限定した減色モードに切り替え">
                      <button type="button" className="pixel-reduce-open" aria-haspopup="dialog" onClick={openReduceDialog}>
                        減色
                      </button>
                    </HoverTip>
                  </>
                )}
              </div>
            )}
            <div className="pixel-palette-row">
            <div className="pixel-palette-main">
            <div className={alphaEdit ? "pixel-palette-scroll is-alpha" : "pixel-palette-scroll"}>
            {pickingReduced ? (
              <div className="pixel-recolor-banner">
                <span>選んだ色に、同じ色のドットも変わります。</span>
                <button type="button" onClick={() => setRecolorIndex(null)}>キャンセル</button>
              </div>
            ) : null}
              {alphaEdit ? (
                <div className="pixel-swatches is-alpha" role="listbox" aria-label="透明度">
                  {ALPHA_PERCENTS.map((percent) => {
                    const swatch = alphaSwatch(percent);
                    return (
                      <button
                        key={percent}
                        type="button"
                        role="option"
                        aria-selected={alphaStep === percent}
                        aria-label={`透明度 ${percent}%`}
                        className={alphaStep === percent ? "is-on" : undefined}
                        style={{ background: colorCss(swatch) }}
                        onClick={() => setAlphaStep(percent)}
                      />
                    );
                  })}
                </div>
              ) : reducedOn && !pickingReduced ? (
                <div className="pixel-reduced-pane">
                  {reduced ? (
                  <div className="pixel-reduced-board">
                  <div className="pixel-palette-bank" role="group" aria-label={`${reduced.count}色の保存パレット`}>
                    {(() => {
                      const ready = initialPaletteReady(reduced, reducedInitial);
                      return (
                        <button
                          type="button"
                          className={ready ? "is-initial" : "is-empty is-initial"}
                          aria-disabled={ready ? undefined : true}
                          title={ready ? "減色直後のパレットに戻す" : "初期パレットはまだありません"}
                          onClick={() => {
                            if (!ready) return;
                            applyInitialPalette();
                          }}
                        >
                          初期
                        </button>
                      );
                    })()}
                    {Array.from({ length: 5 }, (_, index) => {
                      const saved = paletteBank[reduced.count]?.[index] ?? null;
                      return (
                        <button
                          key={`${reduced.count}-${index}`}
                          type="button"
                          className={saved ? "is-filled" : "is-empty"}
                          aria-disabled={saved ? undefined : true}
                          title={saved ? `${reduced.count}色の保存枠 ${index + 1} を適用` : `${reduced.count}色の保存枠 ${index + 1} は空です`}
                          onClick={() => {
                            if (!saved) return;
                            applySavedPalette(index);
                          }}
                        >
                          {index + 1}
                        </button>
                      );
                    })}
                  </div>
                  <div className="pixel-palette-fit">
                  <Honeycomb
                    label="減色パレット"
                    clearHex
                    clearOn={colorId === "clear"}
                    onClear={() => chooseColor("clear")}
                    cells={reduced.slots.map((slot, index) => {
                      const on = slot != null && rgbOn({ ...slot, a: 255 });
                      return {
                        key: `reduced-${index}`,
                        color: slot,
                        selected: on,
                        label: slot ? `減色 ${slot.r} ${slot.g} ${slot.b}` : "空欄",
                        title: slot ? "クリックで描画色。右クリックで色を変更" : "色が未設定です。右クリックで色を設定",
                        onClick: () => {
                          if (!slot) return;
                          chooseColor(paletteIndex(slot) ?? slot);
                        },
                        onContextMenu: (event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          if (floatMove || ask !== null) return;
                          const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 160));
                          const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 48));
                          setReduceMenu({ index, x, y });
                        },
                      };
                    })}
                  />
                  </div>
                  <div className="pixel-clear-column">
                    <button type="button" className="pixel-palette-action" onClick={editReducedPalette}>パレットを編集する</button>
                    <button type="button" className="pixel-palette-action" onClick={() => { setBankOverwrite(null); setBankOpen(true); }}>パレットを保存する</button>
                  </div>
                  </div>
                  ) : (
                    <p className="pixel-reduce-empty">減色ボタンで色数を選び、プレビューを確認してから実行します。</p>
                  )}
                </div>
              ) : (
                <div className="pixel-normal-split">
                  <section className="pixel-normal-wheel" aria-label={palettePick === "normal" ? "通常カラーパレット" : `${palettePick}色パレット`}>
                    <div className="pixel-palette-fit">
                      {palettePick === "normal" ? (
                      <ColorWheel
                        color={chosen}
                        light={wheelLight}
                        onPick={(rgb) => takeColor(rgb, paletteIndex(rgb) ?? rgb)}
                      />
                      ) : (
                      <Honeycomb
                        label={`${palettePick}色`}
                        cells={(() => {
                          const colors = presetPalette(palettePick);
                          const center = nearestWhiteIndex(colors);
                          return colors.map((color, index) => {
                            const basis = { r: color.r, g: color.g, b: color.b };
                            const shown = shiftPaletteLight(basis, index === center ? 0 : wheelLight);
                            const indexOnCube = paletteIndex(shown);
                            return {
                              key: `preset-${palettePick}-${index}`,
                              color: shown,
                              basis,
                              selected: rgbOn({ ...shown, a: 255 }),
                              label: `色 ${shown.r} ${shown.g} ${shown.b}`,
                              onClick: () => takeColor(shown, indexOnCube ?? shown),
                            };
                          });
                        })()}
                      />
                      )}
                    </div>
                    <div className="pixel-wheel-side">
                      <div className="pixel-wheel-fixed" role="group" aria-label="固定色">
                        <button type="button" className={chosen && chosen.r === 255 && chosen.g === 255 && chosen.b === 255 ? "is-white is-on" : "is-white"} aria-pressed={chosen?.r === 255 && chosen?.g === 255 && chosen?.b === 255} onClick={() => takeColor({ r: 255, g: 255, b: 255 }, paletteIndex({ r: 255, g: 255, b: 255 }) ?? { r: 255, g: 255, b: 255 })}>
                          白
                        </button>
                        <button type="button" className={chosen && chosen.r === 0 && chosen.g === 0 && chosen.b === 0 ? "is-black is-on" : "is-black"} aria-pressed={chosen?.r === 0 && chosen?.g === 0 && chosen?.b === 0} onClick={() => takeColor({ r: 0, g: 0, b: 0 }, paletteIndex({ r: 0, g: 0, b: 0 }) ?? { r: 0, g: 0, b: 0 })}>
                          黒
                        </button>
                        <button type="button" className={colorId === "clear" ? "is-clear is-on" : "is-clear"} aria-pressed={colorId === "clear"} aria-label="透明" onClick={() => chooseColor("clear")}>
                          透明
                        </button>
                      </div>
                      <div className="pixel-wheel-tune" role="group" aria-label="明度">
                        <span>明度</span>
                        <button type="button" aria-label="明度を下げる" disabled={wheelLight <= -LIGHT_LIMIT} onClick={() => setWheelLight((step) => Math.max(-LIGHT_LIMIT, step - 1))}>
                          －
                        </button>
                        <span className="pixel-wheel-step">{lightLabel(wheelLight)}</span>
                        <button type="button" aria-label="明度を上げる" disabled={wheelLight >= LIGHT_LIMIT} onClick={() => setWheelLight((step) => Math.min(LIGHT_LIMIT, step + 1))}>
                          ＋
                        </button>
                      </div>
                    </div>
                  </section>
                  <section className="pixel-normal-side">
                    <h3>近似色</h3>
                    <div className="pixel-approx" role="listbox" aria-label="近似色">
                      <div className="pixel-approx-grid">
                        {approxBands.white.map((color, index) => (
                          <button
                            key={`w-${index}`}
                            type="button"
                            role="option"
                            aria-label={`白方向 ${color.r} ${color.g} ${color.b}`}
                            style={{ background: colorCss({ ...color, a: 255 }) }}
                            onClick={() => {
                              const indexOnCube = paletteIndex(color);
                              takeColor(color, indexOnCube != null ? indexOnCube : color);
                            }}
                          />
                        ))}
                        <span className="pixel-approx-pad" aria-hidden="true" />
                        <span className="pixel-approx-pad" aria-hidden="true" />
                        <span className="pixel-approx-pad" aria-hidden="true" />
                        <button
                          type="button"
                          role="option"
                          className={chosen ? "is-current" : "is-current is-clear"}
                          aria-selected="true"
                          aria-label={chosen ? `現在の色 ${chosen.r} ${chosen.g} ${chosen.b}` : "現在の色 透明"}
                          style={chosen ? { background: colorCss(chosen) } : undefined}
                          onClick={() => {
                            if (pickingReduced) {
                              if (!chosen) return;
                              takeColor(chosen, colorId);
                              return;
                            }
                            chooseColor(colorId);
                          }}
                        />
                        <span className="pixel-approx-pad" aria-hidden="true" />
                        <span className="pixel-approx-pad" aria-hidden="true" />
                        <span className="pixel-approx-pad" aria-hidden="true" />
                        {approxBands.black.map((color, index) => (
                          <button
                            key={`b-${index}`}
                            type="button"
                            role="option"
                            aria-label={`黒方向 ${color.r} ${color.g} ${color.b}`}
                            style={{ background: colorCss({ ...color, a: 255 }) }}
                            onClick={() => {
                              const indexOnCube = paletteIndex(color);
                              takeColor(color, indexOnCube != null ? indexOnCube : color);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </section>
                  <section className="pixel-normal-side">
                    <h3>色履歴</h3>
                    <div className="pixel-drops-fit">
                    <div className="pixel-drops" role="listbox" aria-label="色履歴">
                      {Array.from({ length: 25 }, (_, index) => {
                        const pick = paintHistory[index];
                        if (pick == null) return <span key={`empty-${index}`} className="pixel-drop-empty" aria-hidden="true" />;
                        const swatch = isRgbPick(pick) ? { r: pick.r, g: pick.g, b: pick.b, a: 255 } : (PIXEL_PALETTE[pick] ?? null);
                        if (!swatch) return <span key={`empty-${index}`} className="pixel-drop-empty" aria-hidden="true" />;
                        const on = inkKey(pick) === inkKey(colorId);
                        return (
                          <button
                            key={inkKey(pick)}
                            type="button"
                            role="option"
                            aria-selected={on}
                            aria-label={`履歴 ${swatch.r} ${swatch.g} ${swatch.b}`}
                            className={on ? "is-on" : undefined}
                            style={{ background: colorCss(swatch) }}
                            onClick={() => {
                              if (pickingReduced) {
                                takeColor(swatch, pick);
                                return;
                              }
                              chooseColor(pick);
                            }}
                          />
                        );
                      })}
                    </div>
                    </div>
                  </section>
                </div>
              )}
            </div>
            </div>
            </div>
          </div>

        </div>
      </div>
      </div>
      <div className="pixel-layer-split" role="separator" aria-orientation="vertical" aria-label="レイヤー一覧の幅" onPointerDown={beginLayerWidth} />
      <div className="pixel-side" style={{ width: Math.max(216, layerWidth) }}>
      <div className={sampleFolded ? "pixel-overview is-folded" : "pixel-overview"}>
        <div className="pixel-fold-bar">
          <span>ドット見本</span>
          <button type="button" className="pixel-fold-icon" aria-expanded={!sampleFolded} aria-label={sampleFolded ? "ドット見本を開く" : "ドット見本を畳む"} title={sampleFolded ? "展開する" : "畳む"} onClick={() => setSampleFolded((current) => !current)}>
            <PixelFoldMark folded={sampleFolded} />
          </button>
        </div>
        <div className="pixel-overview-frame">
          <canvas ref={overviewRef} className="pixel-overview-canvas" aria-label="キャンバス全体のプレビュー" />
        </div>
      </div>
      <aside className="pixel-layers" aria-label="レイヤー">
        <div className="pixel-layer-head">
          <span>レイヤー</span>
          <button type="button" onClick={addLayer} disabled={!ready || ask !== null || paste !== null || liveWarp !== null || liveCanvas !== null || liveTrim !== null || reducePreview != null}>
            追加
          </button>
          <button type="button" hidden className={pickMode ? "is-on" : undefined} aria-pressed={pickMode} aria-label="マーカー設置モード" onClick={enterLayerPicks} disabled={!ready || ask !== null || paste !== null || liveWarp !== null || liveCanvas !== null || liveTrim !== null || floatMove !== null || reducePreview != null}>
            マーカー
          </button>
        </div>
        {pickMode ? <p className="pixel-layer-note">キャンバスの大きさが変わったときだけ、各レイヤーのマーカー位置を合わせます。ドットの描き直しでは動かしません。</p> : null}
        {layerRows.find((layer) => layer.id === activeLayerId)?.kind === "image" ? (
          <>
            <p className="pixel-layer-note">画像レイヤーは完成画像に入りません</p>
            <div className="pixel-guide-size" role="group" aria-label="ガイド線の太さ">
              {GUIDE_PEN_SIZES.map((size) => (
                <button key={size} type="button" className={guideSize === size ? "is-on" : undefined} aria-pressed={guideSize === size} onClick={() => setGuideSize(size)}>
                  {size}
                </button>
              ))}
            </div>
          </>
        ) : null}
        <div className="pixel-layer-list" ref={layerListRef}>
          {layerRows.map((layer, index) => (
            <div
              key={layer.id}
              data-layer-id={layer.id}
              className={["pixel-layer", layer.id === activeLayerId ? "is-on" : "", layer.kind === "image" ? "is-image" : "", layer.id === layerDragId ? "is-dragging" : ""].filter(Boolean).join(" ")}
              onPointerDown={(event) => onLayerDown(event, layer.id)}
              onPointerMove={onLayerMove}
              onPointerUp={onLayerUp}
              onPointerCancel={onLayerCancel}
              onDoubleClick={(event) => {
                const hit = document.elementFromPoint(event.clientX, event.clientY);
                if (!(hit instanceof Element) || !hit.closest(".pixel-layer-label")) return;
                event.preventDefault();
                event.stopPropagation();
                beginLayerRename(layer.id);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (floatMoveRef.current) return;
                if (pickModeRef.current) {
                  const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 176));
                  const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 52));
                  setLayerMenu({ id: layer.id, x, y, mode: "gif" });
                  return;
                }
                selectLayer(layer.id);
                setLayerMenu({ id: layer.id, x: event.clientX, y: event.clientY, mode: "edit" });
              }}
            >
              {layerGap === index ? <span className="pixel-layer-gap" /> : null}
              <button
                type="button"
                className={layer.visible ? "pixel-layer-eye is-on" : "pixel-layer-eye"}
                aria-label={layer.visible ? `${layer.name}を非表示` : `${layer.name}を表示`}
                aria-pressed={layer.visible}
                onClick={() => toggleLayer(layer.id)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {layer.visible ? (
                    <>
                      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  ) : (
                    <path d="M3 4l18 16M9.5 6.2A10 10 0 0 1 12 6c6.5 0 10 6 10 6a18 18 0 0 1-3.2 3.6M6.1 7.8A18 18 0 0 0 2 12s3.5 6 10 6a11 11 0 0 0 4.2-.8" />
                  )}
                </svg>
              </button>
              <label
                className="pixel-layer-ref"
                onPointerDown={(event) => beginMultiDrag(event, layer.id)}
                onPointerMove={moveMultiDrag}
                onPointerUp={endMultiDrag}
                onPointerCancel={endMultiDrag}
                onClick={(event) => {
                  event.stopPropagation();
                  if (multiPointer.current) event.preventDefault();
                }}
              >
                <input
                  type="checkbox"
                  aria-label={`${layer.name}を複数参照`}
                  checked={layer.id !== activeLayerId && multiRef.includes(layer.id)}
                  disabled={layer.id === activeLayerId}
                  onChange={() => {
                    if (multiPointer.current) return;
                    toggleMultiRef(layer.id);
                  }}
                />
              </label>
              {renameId === layer.id ? (
                <input
                  className="pixel-layer-name"
                  defaultValue={layer.name}
                  aria-label="レイヤー名"
                  maxLength={24}
                  autoFocus
                  spellCheck={false}
                  onPointerDown={(event) => event.stopPropagation()}
                  onFocus={(event) => {
                    const input = event.currentTarget;
                    if (input.dataset.picked === "1") return;
                    input.dataset.picked = "1";
                    input.select();
                  }}
                  onKeyDown={(event) => {
                    event.stopPropagation();
                    if (event.nativeEvent.isComposing || event.key === "Process") return;
                    if (event.key === "Enter") {
                      event.preventDefault();
                      commitLayerName(layer.id, event.currentTarget.value);
                    } else if (event.key === "Escape") {
                      event.preventDefault();
                      renameCancel.current = true;
                      setRenameId(null);
                    }
                  }}
                  onBlur={(event) => commitLayerName(layer.id, event.currentTarget.value)}
                />
              ) : (
                <button
                  type="button"
                  className="pixel-layer-label"
                  onMouseDown={(event) => {
                    if (event.detail > 1) event.preventDefault();
                  }}
                  onClick={(event) => {
                    if (suppressLayerClick.current) {
                      suppressLayerClick.current = false;
                      event.preventDefault();
                      return;
                    }
                    if (event.detail > 1) {
                      beginLayerRename(layer.id);
                      return;
                    }
                    selectLayer(layer.id);
                  }}
                  onDoubleClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    beginLayerRename(layer.id);
                  }}
                >
                  {layer.name}
                </button>
              )}
              {layer.kind === "image" ? <span className="pixel-layer-badge">画像</span> : null}
              <button type="button" className="pixel-layer-x" aria-label={`${layer.name}を削除`} disabled={layerRows.length <= 1 || reducePreview != null} onClick={() => deleteLayer(layer.id)}>
                ×
              </button>
              <button
                type="button"
                className={opacityOpenId === layer.id ? "pixel-layer-opacity-mini is-open" : "pixel-layer-opacity-mini"}
                data-opacity-for={layer.id}
                aria-expanded={opacityOpenId === layer.id}
                aria-label={`${layer.name}の不透明度`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  setOpacityPos(null);
                  setOpacityOpenId((current) => (current === layer.id ? null : layer.id));
                }}
              >
                {layer.opacity}%
              </button>
            </div>
          ))}
          {layerGap === layerRows.length ? <span className="pixel-layer-gap" /> : null}
        </div>
        {opacityOpenId
          ? createPortal(
              <div
                ref={opacityPopRef}
                className="pixel-opacity-pop"
                role="dialog"
                aria-label="不透明度"
                style={{
                  left: opacityPos?.x ?? 0,
                  top: opacityPos?.y ?? 0,
                  visibility: opacityPos ? "visible" : "hidden",
                }}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <div className="pixel-opacity-pop-head">
                  <span>不透明度</span>
                  <span>{layerRows.find((entry) => entry.id === opacityOpenId)?.opacity ?? 0}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={layerRows.find((entry) => entry.id === opacityOpenId)?.opacity ?? 100}
                  aria-label="不透明度"
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    beginOpacity(opacityOpenId);
                  }}
                  onInput={(event) => changeOpacity(opacityOpenId, Number(event.currentTarget.value))}
                  onChange={(event) => changeOpacity(opacityOpenId, Number(event.currentTarget.value))}
                  onPointerUp={endOpacity}
                  onBlur={endOpacity}
                />
              </div>,
              document.body,
            )
          : null}
      </aside>
        <div className={tabsFolded ? "pixel-tab-col is-folded" : "pixel-tab-col"}>
          <div className="pixel-fold-bar">
            <span>キャンバス</span>
            <button type="button" className="pixel-fold-icon" aria-expanded={!tabsFolded} aria-label={tabsFolded ? "タブ一覧を開く" : "タブ一覧を畳む"} title={tabsFolded ? "展開する" : "畳む"} onClick={toggleTabFold}>
              <PixelFoldMark folded={!tabsFolded} />
            </button>
          </div>
          <input
            ref={sheetInput}
            type="file"
            accept="image/png,image/gif,image/webp,image/jpeg,.png,.gif,.webp,.jpg,.jpeg"
            hidden
            aria-label="スプライトシートを読み込む"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void openSheet(file, file.name);
            }}
          />
          <div className="pixel-tab-board">
            <div className="pixel-tab-head">
              <button type="button" disabled={!ready || ask !== null} onClick={addTab}>
                ＋キャンバス
              </button>
              <button type="button" disabled={!ready || ask !== null} onClick={addFolder}>
                ＋フォルダ
              </button>
            </div>
            <aside className="pixel-tabs" aria-label="キャンバス">
            {sheet.map((row) => row.kind === "folder" ? (
              <div
                key={row.id}
                className={["pixel-folder", tabOver?.kind === "into" && tabOver.folderId === row.id ? "is-into" : "", tabOver?.kind === "before" && tabOver.id === row.id ? "is-drop" : ""].filter(Boolean).join(" ")}
                data-pixel-folder={row.id}
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  if (!ready || ask) return;
                  const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 168));
                  const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 48));
                  setTabMenu({ id: row.id, x, y, kind: "folder" });
                }}
                onDoubleClick={(event) => {
                  const hit = document.elementFromPoint(event.clientX, event.clientY);
                  if (!(hit instanceof Element) || !hit.closest(".pixel-folder-label")) return;
                  event.preventDefault();
                  event.stopPropagation();
                  beginFolderRename(row.id);
                }}
              >
                <button
                  type="button"
                  className="pixel-folder-toggle"
                  aria-expanded={!row.collapsed}
                  aria-label={row.collapsed ? `${row.name}を開く` : `${row.name}を畳む`}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => toggleFolder(row.id)}
                >
                  {row.collapsed ? "▸" : "▾"}
                </button>
                {folderRenameId === row.id ? (
                  <input
                    className="pixel-tab-name"
                    defaultValue={row.name}
                    aria-label="フォルダ名"
                    maxLength={PIXEL_TAB_NAME_MAX}
                    autoFocus
                    spellCheck={false}
                    onPointerDown={(event) => event.stopPropagation()}
                    onFocus={(event) => {
                      const input = event.currentTarget;
                      if (input.dataset.picked === "1") return;
                      input.dataset.picked = "1";
                      input.select();
                    }}
                    onKeyDown={(event) => {
                      event.stopPropagation();
                      if (event.nativeEvent.isComposing || event.key === "Process") return;
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitFolderName(row.id, event.currentTarget.value);
                      } else if (event.key === "Escape") {
                        event.preventDefault();
                        tabRenameCancel.current = true;
                        setFolderRenameId(null);
                      }
                    }}
                    onBlur={(event) => commitFolderName(row.id, event.currentTarget.value)}
                  />
                ) : (
                  <button
                    type="button"
                    className="pixel-folder-label"
                    data-pixel-name={row.id}
                    onPointerDown={(event) => onTabNameDown(event, row.id)}
                    onPointerMove={onTabNameMove}
                    onPointerUp={onTabNameUp}
                    onPointerCancel={(event) => {
                      tabEdge.current.stop();
                      tabDrag.current = null;
                      tabOverRef.current = null;
                      setTabOver(null);
                      event.preventDefault();
                    }}
                    onMouseDown={(event) => {
                      if (event.detail > 1) event.preventDefault();
                    }}
                    onDoubleClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      beginFolderRename(row.id);
                    }}
                  >
                    {row.name}
                  </button>
                )}
                <span className="pixel-tab-size">{row.count}</span>
              </div>
            ) : (
              <div
                key={row.id}
                className={["pixel-tab", row.nested ? "is-nested" : "", row.id === activeId ? "is-on" : "", tabOver?.kind === "before" && tabOver.id === row.id ? "is-drop" : "", tabOver?.kind === "after" && tabOver.id === row.id ? "is-drop-after" : ""].filter(Boolean).join(" ")}
                data-pixel-tab={row.id}
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  if (!ready || ask) return;
                  const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 168));
                  const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 80));
                  setTabMenu({ id: row.id, x, y, kind: "tab" });
                }}
                onDoubleClick={(event) => {
                  const hit = document.elementFromPoint(event.clientX, event.clientY);
                  if (!(hit instanceof Element) || !hit.closest(".pixel-tab-label")) return;
                  event.preventDefault();
                  event.stopPropagation();
                  beginTabRename(row.id);
                }}
              >
                {tabRenameId === row.id ? (
                  <input
                    className="pixel-tab-name"
                    defaultValue={row.name}
                    aria-label="タブ名"
                    maxLength={PIXEL_TAB_NAME_MAX}
                    autoFocus
                    spellCheck={false}
                    onPointerDown={(event) => event.stopPropagation()}
                    onFocus={(event) => {
                      const input = event.currentTarget;
                      if (input.dataset.picked === "1") return;
                      input.dataset.picked = "1";
                      input.select();
                    }}
                    onKeyDown={(event) => {
                      event.stopPropagation();
                      if (event.nativeEvent.isComposing || event.key === "Process") return;
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitTabName(row.id, event.currentTarget.value);
                      } else if (event.key === "Escape") {
                        event.preventDefault();
                        tabRenameCancel.current = true;
                        setTabRenameId(null);
                      }
                    }}
                    onBlur={(event) => commitTabName(row.id, event.currentTarget.value)}
                  />
                ) : (
                  <button
                    type="button"
                    className="pixel-tab-label"
                    data-pixel-name={row.id}
                    aria-pressed={row.id === activeId}
                    onPointerDown={(event) => onTabNameDown(event, row.id)}
                    onPointerMove={onTabNameMove}
                    onPointerUp={onTabNameUp}
                    onPointerCancel={(event) => {
                      tabEdge.current.stop();
                      tabDrag.current = null;
                      tabOverRef.current = null;
                      setTabOver(null);
                      event.preventDefault();
                    }}
                    onMouseDown={(event) => {
                      if (event.detail > 1) event.preventDefault();
                    }}
                    onClick={(event) => {
                      if (suppressTabClick.current) {
                        suppressTabClick.current = false;
                        return;
                      }
                      if (event.detail > 1) {
                        beginTabRename(row.id);
                        return;
                      }
                      openTab(row.id);
                    }}
                    onDoubleClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      beginTabRename(row.id);
                    }}
                  >
                    {row.name}
                  </button>
                )}
                <span className="pixel-tab-size">{(() => {
                  const live = tabsRef.current.find((entry) => entry.id === row.id);
                  return live ? `${live.width}×${live.height}` : "";
                })()}</span>
                <button type="button" className="pixel-tab-x" aria-label={`${row.name}を閉じる`} disabled={ask !== null} onClick={() => askClose(row.id)} onDoubleClick={(event) => event.stopPropagation()}>
                  ×
                </button>
              </div>
            ))}
            <div className={tabOver?.kind === "end" ? "pixel-tab-end is-drop" : "pixel-tab-end"} data-pixel-tab-end="" />
            </aside>
          </div>
        </div>
      </div>
      </div>
      {reduceMenu
        ? createPortal(
            <div
              className="pixel-layer-menu"
              role="menu"
              aria-label="減色パレット"
              style={{ left: reduceMenu.x, top: reduceMenu.y }}
              onPointerDown={(event) => event.stopPropagation()}
              onContextMenu={(event) => event.preventDefault()}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const index = reduceMenu.index;
                  setReduceMenu(null);
                  beginRecolor(index);
                }}
              >
                色を変更
              </button>
            </div>,
            document.body,
          )
        : null}
      {recolorDraft
        ? createPortal(
            <div className="pixel-recolor-overlay" onPointerDown={(event) => event.stopPropagation()}>
              <div className="pixel-recolor-pop" role="dialog" aria-modal="true" aria-labelledby="pixel-recolor-title" onPointerDown={(event) => event.stopPropagation()}>
                <div className="pixel-recolor-top">
                  <div className="pixel-recolor-stage">
                    <canvas ref={recolorPreviewRef} className="pixel-recolor-preview" aria-label="色変更プレビュー" />
                  </div>
                  <div className="pixel-recolor-side">
                <div className="pixel-reduced-board pixel-recolor-board">
                    <div className="pixel-palette-fit">
                      <Honeycomb
                        label="減色パレット"
                        cells={recolorDraft.slots.map((slot, index) => ({
                          key: `recolor-slot-${index}`,
                          color: slot,
                          selected: index === recolorDraft.index,
                          label: slot ? `減色 ${slot.r} ${slot.g} ${slot.b}` : "空欄",
                          title: "クリックでこの色を編集",
                          onClick: () => {
                            const next = { ...recolorDraft, index };
                            recolorDraftRef.current = next;
                            setRecolorDraft(next);
                          },
                        }))}
                      />
                    </div>
                  </div>
                  <div className="pixel-recolor-history" role="group" aria-label="色変更の履歴">
                    <button type="button" disabled={recolorTrail.past.length === 0} onClick={undoRecolorDraft}>戻す</button>
                    <button type="button" disabled={recolorTrail.future.length === 0} onClick={redoRecolorDraft}>進める</button>
                    <button
                      type="button"
                      disabled={recolorOriginRef.current.length === 0 || recolorDraft.slots.every((slot, index) => sameReducedSlot(slot, recolorOriginRef.current[index] ?? null))}
                      onClick={resetRecolorDraft}
                    >
                      すべて戻す
                    </button>
                  </div>
                </div>
                </div>
                <div className="pixel-recolor-tools">
                  <div className="pixel-recolor-head">
                    <h2 id="pixel-recolor-title">色を変更</h2>
                    <span className="pixel-current" style={recolorSource ? { background: colorCss({ ...recolorSource, a: 255 }) } : undefined} aria-hidden="true" />
                    <span>{recolorSource ? `RGB ${recolorSource.r} ${recolorSource.g} ${recolorSource.b}` : "未設定"}</span>
                    <span className="pixel-reduce-toggle" role="group" aria-label="色選択パレット">
                      {(
                        [
                          ["normal", "通常"],
                          [16, "16色"],
                          [32, "32色"],
                          [64, "64色"],
                          [128, "128色"],
                          [256, "256色"],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={label}
                          type="button"
                          className={recolorDraft.pick === id ? "is-on" : undefined}
                          aria-pressed={recolorDraft.pick === id}
                          onClick={() => {
                            const next = { ...recolorDraft, pick: id };
                            recolorDraftRef.current = next;
                            setRecolorDraft(next);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </span>
                  </div>
                  <div className="pixel-normal-split">
                    <section className="pixel-normal-wheel" aria-label={recolorDraft.pick === "normal" ? "通常カラーパレット" : `${recolorDraft.pick}色パレット`}>
                      <div className="pixel-palette-fit">
                        {recolorDraft.pick === "normal" ? (
                          <ColorWheel color={recolorSource} light={recolorDraft.light} onPick={previewRecolor} />
                        ) : (
                          <Honeycomb
                            label={`${recolorDraft.pick}色`}
                            cells={(() => {
                              const colors = presetPalette(recolorDraft.pick);
                              const center = nearestWhiteIndex(colors);
                              return colors.map((color, index) => {
                                const basis = { r: color.r, g: color.g, b: color.b };
                                const shown = shiftPaletteLight(basis, index === center ? 0 : recolorDraft.light);
                                return {
                                  key: `recolor-${recolorDraft.pick}-${index}`,
                                  color: shown,
                                  basis,
                                  selected: recolorSource != null && recolorSource.r === shown.r && recolorSource.g === shown.g && recolorSource.b === shown.b,
                                  label: `色 ${shown.r} ${shown.g} ${shown.b}`,
                                  onClick: () => previewRecolor(shown),
                                };
                              });
                            })()}
                          />
                        )}
                      </div>
                      <div className="pixel-wheel-side">
                        <div className="pixel-wheel-fixed" role="group" aria-label="固定色">
                          <button type="button" className="is-white" onClick={() => previewRecolor({ r: 255, g: 255, b: 255 })}>白</button>
                          <button type="button" className="is-black" onClick={() => previewRecolor({ r: 0, g: 0, b: 0 })}>黒</button>
                        </div>
                        <div className="pixel-wheel-tune" role="group" aria-label="明度">
                          <span>明度</span>
                          <button type="button" aria-label="明度を下げる" disabled={recolorDraft.light <= -LIGHT_LIMIT} onClick={() => {
                            const next = { ...recolorDraft, light: Math.max(-LIGHT_LIMIT, recolorDraft.light - 1) };
                            recolorDraftRef.current = next;
                            setRecolorDraft(next);
                          }}>－</button>
                          <span className="pixel-wheel-step">{lightLabel(recolorDraft.light)}</span>
                          <button type="button" aria-label="明度を上げる" disabled={recolorDraft.light >= LIGHT_LIMIT} onClick={() => {
                            const next = { ...recolorDraft, light: Math.min(LIGHT_LIMIT, recolorDraft.light + 1) };
                            recolorDraftRef.current = next;
                            setRecolorDraft(next);
                          }}>＋</button>
                        </div>
                      </div>
                    </section>
                    <section className="pixel-normal-side">
                      <h3>近似色</h3>
                      <div className="pixel-approx" role="listbox" aria-label="近似色">
                        <div className="pixel-approx-grid">
                          {recolorBands.white.map((color, index) => (
                            <button key={`rw-${index}`} type="button" role="option" aria-label={`白方向 ${color.r} ${color.g} ${color.b}`} style={{ background: colorCss({ ...color, a: 255 }) }} onClick={() => previewRecolor(color)} />
                          ))}
                          <span className="pixel-approx-pad" aria-hidden="true" />
                          <span className="pixel-approx-pad" aria-hidden="true" />
                          <span className="pixel-approx-pad" aria-hidden="true" />
                          <button
                            type="button"
                            role="option"
                            className={recolorSource ? "is-current" : "is-current is-clear"}
                            aria-selected="true"
                            aria-label={recolorSource ? `現在の色 ${recolorSource.r} ${recolorSource.g} ${recolorSource.b}` : "現在の色 未設定"}
                            style={recolorSource ? { background: colorCss({ ...recolorSource, a: 255 }) } : undefined}
                            onClick={() => { if (recolorSource) previewRecolor(recolorSource); }}
                          />
                          <span className="pixel-approx-pad" aria-hidden="true" />
                          <span className="pixel-approx-pad" aria-hidden="true" />
                          <span className="pixel-approx-pad" aria-hidden="true" />
                          {recolorBands.black.map((color, index) => (
                            <button key={`rb-${index}`} type="button" role="option" aria-label={`黒方向 ${color.r} ${color.g} ${color.b}`} style={{ background: colorCss({ ...color, a: 255 }) }} onClick={() => previewRecolor(color)} />
                          ))}
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={cancelRecolor}>キャンセル</button>
                  <button type="button" className="is-run" onClick={commitRecolor}>決定</button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {reduceDialog
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && closeReduceDialog()}>
              <div className="canvas-flip-dialog pixel-reduce-pop" role="dialog" aria-modal="true" aria-labelledby="pixel-reduce-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-reduce-title">減色</p>
                <div className="pixel-tools pixel-reduce-counts" role="group" aria-label="減色数">
                  {REDUCED_COUNTS.map((count) => (
                    <button key={count} type="button" className={reduceDialog.count === count ? "is-on" : undefined} aria-pressed={reduceDialog.count === count} onClick={() => chooseReduceCount(count)}>
                      {count}色
                    </button>
                  ))}
                </div>
                <div className="pixel-reduce-look">
                  <div className="pixel-reduce-stage">
                    <canvas ref={reduceDialogCanvas} className="pixel-reduce-preview" aria-label="減色プレビュー" />
                  </div>
                  <div className="pixel-reduce-palette">
                  <div className="pixel-reduce-chips" role="list" aria-label="減色後のパレット">
                    {reduceDialog.palette.slots.map((slot, index) => (
                      <span
                        key={`${reduceDialog.count}-${index}-${reduceDialog.nonce}`}
                        role="listitem"
                        className={slot ? undefined : "is-empty"}
                        style={slot ? { background: `rgb(${slot.r} ${slot.g} ${slot.b})` } : undefined}
                        aria-label={slot ? `${slot.r} ${slot.g} ${slot.b}` : "空欄"}
                      />
                    ))}
                  </div>
                  <ClearPaletteSlot />
                  </div>
                  <div className="pixel-reduce-tune" aria-label="減色の調整">
                    <div className="pixel-reduce-grade">
                      <div className="pixel-reduce-grade-row">
                        <span>明るさ {reduceBrightness > 0 ? `+${reduceBrightness}` : reduceBrightness}</span>
                        <button type="button" disabled={reduceBrightness === 0} onClick={() => setReduceGrade("brightness", 0)}>
                          戻す
                        </button>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        step={1}
                        value={reduceBrightness}
                        aria-label="明るさ"
                        onChange={(event) => setReduceGrade("brightness", Number(event.target.value))}
                      />
                      <div className="pixel-reduce-grade-row">
                        <span>コントラスト {reduceContrast > 0 ? `+${reduceContrast}` : reduceContrast}</span>
                        <button type="button" disabled={reduceContrast === 0} onClick={() => setReduceGrade("contrast", 0)}>
                          戻す
                        </button>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        step={1}
                        value={reduceContrast}
                        aria-label="コントラスト"
                        onChange={(event) => setReduceGrade("contrast", Number(event.target.value))}
                      />
                      <button type="button" className="pixel-reduce-grade-both" disabled={reduceBrightness === 0 && reduceContrast === 0} onClick={resetReduceGrade}>
                        両方を初期値に戻す
                      </button>
                    </div>
                    <div className="pixel-reduce-tune-slot">
                      <label className="pixel-reduce-check">
                        <input
                          type="checkbox"
                          checked={reduceHueOn}
                          onChange={(event) => setReduceHueTune(event.target.checked)}
                        />
                        色相の優先
                      </label>
                      <div className="pixel-reduce-hue-line">
                        <button
                          type="button"
                          className="pixel-reduce-hue-pick"
                          aria-label="優先する色"
                          aria-haspopup="listbox"
                          aria-expanded={reduceHueOn && reduceHueOpen}
                          disabled={!reduceHueOn}
                          onClick={() => setReduceHueOpen((open) => !open)}
                        >
                          <span
                            className="pixel-reduce-swatch"
                            style={{ background: (() => {
                              const shown = reduceHueLive ?? reduceHuePick;
                              const found = REDUCE_HUE_COLORS.find((color) => reduceHueKey(color) === shown);
                              return found ? `rgb(${found.r} ${found.g} ${found.b})` : "transparent";
                            })() }}
                            aria-hidden="true"
                          />
                          <span>{(() => {
                            const shown = reduceHueLive ?? reduceHuePick;
                            const found = REDUCE_HUE_COLORS.find((color) => reduceHueKey(color) === shown);
                            return found ? reduceHueHex(found) : "";
                          })()}</span>
                        </button>
                        {reduceHueOn && reduceHueOpen
                          ? (
                              <div
                                className="pixel-reduce-hue-menu"
                                role="listbox"
                                aria-label="優先する色"
                                onPointerDown={(event) => {
                                  if (event.button !== 0) return;
                                  const key = hueChipAt(event.clientX, event.clientY);
                                  if (!key) return;
                                  event.preventDefault();
                                  event.stopPropagation();
                                  event.currentTarget.setPointerCapture(event.pointerId);
                                  reduceHueDragRef.current = { pointer: event.pointerId };
                                  previewHueDrag(key);
                                }}
                                onPointerMove={(event) => {
                                  const drag = reduceHueDragRef.current;
                                  if (!drag || drag.pointer !== event.pointerId) return;
                                  previewHueDrag(hueChipAt(event.clientX, event.clientY));
                                }}
                                onPointerUp={(event) => endHueDrag(event, true)}
                                onPointerCancel={(event) => endHueDrag(event, false)}
                                onLostPointerCapture={(event) => {
                                  if (reduceHueDragRef.current?.pointer === event.pointerId) endHueDrag(event, false);
                                }}
                              >
                                {REDUCE_HUE_COLORS.map((color) => {
                                  const key = reduceHueKey(color);
                                  const shown = reduceHueLive ?? reduceHuePick;
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      role="option"
                                      data-hue-key={key}
                                      aria-label={`${color.name} ${reduceHueHex(color)}`}
                                      aria-selected={key === reduceHuePick}
                                      className={key === shown ? "is-on" : undefined}
                                      style={{ background: `rgb(${color.r} ${color.g} ${color.b})` }}
                                      onClick={() => {
                                        setReduceHueTune(true, key);
                                        setReduceHueOpen(false);
                                      }}
                                    />
                                  );
                                })}
                              </div>
                            )
                          : null}
                      </div>
                    </div>
                    <div className="pixel-reduce-tune-slot">
                      <label className={reduceDialog.count === 4 || reduceDialog.count === 8 ? "pixel-reduce-check is-locked" : "pixel-reduce-check"}>
                        <input
                          type="checkbox"
                          checked={reduceDialog.count === 16 || reduceDialog.count === 32 ? reduceValueOn : false}
                          disabled={reduceDialog.count === 4 || reduceDialog.count === 8}
                          onChange={(event) => setReduceValueTune(event.target.checked)}
                        />
                        明暗の維持
                      </label>
                    </div>
                    <div className="pixel-reduce-tune-slot">
                      <label className="pixel-reduce-check">
                        <input
                          type="checkbox"
                          checked={reduceDitherOn}
                          onChange={(event) => setReduceDitherTune(event.target.checked)}
                        />
                        ディザリング
                      </label>
                      <label className={reduceDitherOn ? "pixel-reduce-strength" : "pixel-reduce-strength is-locked"}>
                        <span>強度 {reduceDitherStrength}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={reduceDitherStrength}
                          disabled={!reduceDitherOn}
                          aria-label="ディザリングの強度"
                          onChange={(event) => setReduceDitherStrengthTune(Number(event.target.value))}
                        />
                      </label>
                    </div>
                    <div className="pixel-reduce-tune-slot">
                      <label className="pixel-reduce-check">
                        <input
                          type="checkbox"
                          checked={reduceEdgeOn}
                          onChange={(event) => setReduceEdgeTune(event.target.checked)}
                        />
                        輪郭・エッジの維持
                      </label>
                      <label className={reduceEdgeOn ? "pixel-reduce-strength" : "pixel-reduce-strength is-locked"}>
                        <span>強度 {reduceEdgeStrength}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={reduceEdgeStrength}
                          disabled={!reduceEdgeOn}
                          aria-label="輪郭・エッジの維持の強度"
                          onChange={(event) => setReduceEdgeStrengthTune(Number(event.target.value))}
                        />
                      </label>
                    </div>
                  </div>
                </div>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={closeReduceDialog}>
                    キャンセル
                  </button>
                  <button type="button" className="is-run" onClick={requestReduceDialog}>
                    実行
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {bankOpen && reduced
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && setBankOpen(false)}>
              <div className="canvas-flip-dialog pixel-ask-dialog" role="dialog" aria-modal="true" aria-labelledby="pixel-bank-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-bank-title">{reduced.count}色パレットの保存先</p>
                <div className="pixel-bank-picks" role="group" aria-label="保存枠">
                  {Array.from({ length: 5 }, (_, index) => {
                    const saved = paletteBank[reduced.count]?.[index] ?? null;
                    return (
                      <button key={index} type="button" className={saved ? "is-on" : undefined} onClick={() => askSavePalette(index)}>
                        {index + 1}{saved ? " 保存済み" : " 空"}
                      </button>
                    );
                  })}
                </div>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => { setBankOverwrite(null); setBankOpen(false); }}>キャンセル</button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {bankOverwrite != null && reduced
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && setBankOverwrite(null)}>
              <div className="canvas-flip-dialog pixel-ask-dialog" role="alertdialog" aria-modal="true" onPointerDown={(event) => event.stopPropagation()}>
                <p>{reduced.count}色の保存枠 {bankOverwrite + 1} を上書きしますか？今の保存内容は置き換わります。</p>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setBankOverwrite(null)}>キャンセル</button>
                  <button type="button" className="is-run" onClick={() => storeSavedPalette(bankOverwrite)}>保存</button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {stampDelete
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && setStampDelete(null)}>
              <div className="canvas-flip-dialog pixel-ask-dialog" role="alertdialog" aria-modal="true" onPointerDown={(event) => event.stopPropagation()}>
                <p>「{stampDelete.name}」を削除しますか？</p>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setStampDelete(null)}>
                    キャンセル
                  </button>
                  <button type="button" className="is-run" onClick={() => removeStamp(stampDelete.id)}>
                    削除
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {reduceModeAsk
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && setReduceModeAsk(false)}>
              <div className="canvas-flip-dialog pixel-ask-dialog" role="alertdialog" aria-modal="true" aria-labelledby="pixel-reduce-mode-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-reduce-mode-title">減色モードを終了して、通常モードに戻しますか？</p>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setReduceModeAsk(false)}>
                    キャンセル
                  </button>
                  <button type="button" className="is-run" onClick={leaveReduceMode}>
                    決定
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {reduceConfirm != null
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && setReduceConfirm(null)}>
              <div className="canvas-flip-dialog pixel-ask-dialog" role="alertdialog" aria-modal="true" onPointerDown={(event) => event.stopPropagation()}>
                <p>生成すると、調整した減色パレットは消え、いまのプレビューが画像に反映されます。生成しますか？</p>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setReduceConfirm(null)}>
                    キャンセル
                  </button>
                  <button
                    type="button"
                    className="is-run"
                    onClick={() => (reduceDialogRef.current ? commitReduceDialog() : commitReducePreview())}
                  >
                    生成する
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {layerMenu
        ? createPortal(
            <div
              className="pixel-layer-menu"
              role="menu"
              aria-label="レイヤー操作"
              style={{ left: layerMenu.x, top: layerMenu.y }}
              onPointerDown={(event) => event.stopPropagation()}
              onContextMenu={(event) => event.preventDefault()}
            >
              {layerMenu.mode === "gif" ? (
                <button
                  type="button"
                  role="menuitem"
                  disabled={gifAsk != null}
                  onClick={() => {
                    const id = layerMenu.id;
                    setLayerMenu(null);
                    openMarkerGif("layer", id);
                  }}
                >
                  レイヤーGIF書き出し
                </button>
              ) : (
                <>
              <button
                type="button"
                role="menuitem"
                disabled={reducePreview != null}
                onClick={() => {
                  const id = layerMenu.id;
                  setLayerMenu(null);
                  duplicateLayer(id);
                }}
              >
                複製
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={reducePreview != null || (() => {
                  const index = layerRows.findIndex((layer) => layer.id === layerMenu.id);
                  const upper = layerRows[index];
                  const lower = layerRows[index + 1];
                  return index < 0 || index >= layerRows.length - 1 || upper?.kind === "image" || lower?.kind === "image";
                })()}
                onClick={() => {
                  setLayerMenu(null);
                  mergeDown();
                }}
              >
                下のレイヤーと結合
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={reducePreview != null || (() => {
                  const index = layerRows.findIndex((layer) => layer.id === layerMenu.id);
                  const upper = layerRows[index];
                  const lower = layerRows[index + 1];
                  return index < 0 || index >= layerRows.length - 1 || upper?.kind === "image" || lower?.kind === "image";
                })()}
                onClick={() => {
                  setLayerMenu(null);
                  stampDown();
                }}
              >
                下のレイヤーに転写
              </button>
                </>
              )}
            </div>,
            document.body,
          )
        : null}
      {markerMenu
        ? createPortal(
            <div
              className="pixel-marker-menu"
              role="menu"
              aria-label="マーカー"
              style={{ left: markerMenu.x, top: markerMenu.y }}
              onPointerDown={(event) => event.stopPropagation()}
              onContextMenu={(event) => event.preventDefault()}
            >
              <button
                type="button"
                role="menuitem"
                disabled={markerPlay || pickDraft != null}
                title={pickDraft != null ? "範囲を描いているあいだは複製できません" : markerPlay ? "再生中は複製できません" : "このマーカーの設定を、別のマーカーとしてコピーします"}
                onClick={() => {
                  const id = markerMenu.id;
                  setMarkerMenu(null);
                  duplicateMarker(id);
                }}
              >
                複製
              </button>
            </div>,
            document.body,
          )
        : null}
      {tabMenu
        ? createPortal(
            <div
              className="pixel-tab-menu"
              role="menu"
              aria-label="タブ"
              style={{ left: tabMenu.x, top: tabMenu.y }}
              onPointerDown={(event) => event.stopPropagation()}
              onContextMenu={(event) => event.preventDefault()}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const id = tabMenu.id;
                  const kind = tabMenu.kind;
                  setTabMenu(null);
                  if (kind === "folder") void addFolderToLibrary(id);
                  else void addTabToLibrary(id);
                }}
              >
                画像一覧に追加
              </button>
              {tabMenu.kind === "tab" ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const id = tabMenu.id;
                    setTabMenu(null);
                    duplicateTab(id);
                  }}
                >
                  タブを複製
                </button>
              ) : null}
            </div>,
            document.body,
          )
        : null}
      {tool === "select" && shapeOpen
        ? createPortal(
            <div
              ref={selectKindMenuRef}
              className="pixel-select-kinds"
              role="menu"
              aria-label="選択範囲の形状"
              style={{ left: selectKindPos?.x ?? -9999, top: selectKindPos?.y ?? 0 }}
              onPointerDown={(event) => event.stopPropagation()}
            >
              {(
                [
                  ["rect", "四角形"],
                  ["lasso", "投げ縄"],
                  ["wand", "自動選択"],
                  ["color", "色指定選択"],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  role="menuitemradio"
                  className={selectKind === kind ? "is-on" : undefined}
                  aria-checked={selectKind === kind}
                  onClick={() => {
                    setTool("select");
                    setSelectKind(kind);
                    setShapeOpen(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
      {gifAsk
        ? createPortal(
            <div
              className="canvas-flip-overlay"
              onPointerDown={(event) => {
                if (event.target !== event.currentTarget) return;
                setGifAsk((current) => (current && !current.busy ? null : current));
              }}
            >
              <div className="canvas-flip-dialog pixel-canvas-dialog" role="dialog" aria-modal="true" aria-labelledby="pixel-gif-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-gif-title">{gifAsk.scope === "layer" ? "レイヤーGIF書き出し" : "GIF書き出し"}</p>
                <p>
                  {gifAsk.scope === "layer"
                    ? `「${layerRows.find((layer) => layer.id === gifAsk.layerId)?.name ?? "レイヤー"}」だけを16枚のGIFにします。他のレイヤーは入れません。非表示でも書き出せます。プッシュとスライドの動きが入ります。`
                    : "見えているレイヤーを、今の重なりのまま16枚のGIFにします。プッシュとスライドの動きが入ります。"}
                </p>
                <p>
                  {gifAsk.dest === "pick"
                    ? "書き出すを押すと、保存先のフォルダを選ぶ画面が出ます。選んでから16枚を作ります。すでにあるファイルは上書きしません。キャンセルすると何も保存しません。"
                    : "今開いているフォルダに、新しいファイルとして追加します。すでにあるファイルは上書きしません。"}
                  元の絵とマーカーは変えません。グリッド線は入りません。
                </p>
                <p className="pixel-canvas-lead">
                  選択中: {gifAsk.scale}倍（{size}×{height} → {size * gifAsk.scale}×{height * gifAsk.scale}）
                </p>
                <div className="pixel-gif-scales" role="group" aria-label="拡大倍率">
                  {PIXEL_EXPORT_SCALES.map((scale) => {
                    const fits = markerGifScaleFits(size, height, scale);
                    return (
                      <button
                        key={scale}
                        type="button"
                        className={gifAsk.scale === scale ? "is-on" : undefined}
                        aria-pressed={gifAsk.scale === scale}
                        disabled={!fits || gifAsk.busy}
                        title={fits ? `${scale}倍` : "このキャンバスでは大きすぎます"}
                        onClick={() => setGifAsk((current) => (current && !current.busy ? { ...current, scale } : current))}
                      >
                        {scale}倍
                      </button>
                    );
                  })}
                </div>
                <div className="pixel-gif-dest" role="radiogroup" aria-label="保存先">
                  <button
                    type="button"
                    role="radio"
                    className={gifAsk.dest === "library" ? "is-on" : undefined}
                    aria-checked={gifAsk.dest === "library"}
                    disabled={gifAsk.busy}
                    onClick={() => setGifAsk((current) => (current && !current.busy ? { ...current, dest: "library" } : current))}
                  >
                    現在のフォルダに保存
                  </button>
                  <button
                    type="button"
                    role="radio"
                    className={gifAsk.dest === "pick" ? "is-on" : undefined}
                    aria-checked={gifAsk.dest === "pick"}
                    disabled={gifAsk.busy}
                    onClick={() => setGifAsk((current) => (current && !current.busy ? { ...current, dest: "pick" } : current))}
                  >
                    保存先を選択して保存
                  </button>
                </div>
                {gifAsk.busy ? (
                  <p className="pixel-canvas-lead">
                    {gifAsk.dest === "pick" && gifAsk.step === 0
                      ? "保存先を選んでいます。決まるまで書き出しは始まりません。"
                      : `${gifAsk.step} / ${MARKER_GIF_FRAMES} 枚を書き出しています。元のキャンバスは変えていません。`}
                  </p>
                ) : null}
                <div className="canvas-flip-actions">
                  <button type="button" disabled={gifAsk.busy} onClick={() => setGifAsk((current) => (current && !current.busy ? null : current))}>
                    キャンセル
                  </button>
                  <button type="button" className="is-run" disabled={gifAsk.busy || !markerGifScaleFits(size, height, gifAsk.scale)} onClick={runMarkerGif}>
                    {gifAsk.busy ? "書き出し中" : "書き出す"}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {canvasDraft
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => { if (event.target === event.currentTarget) setCanvasDraft(null); }}>
              <div className="canvas-flip-dialog pixel-canvas-dialog" role="dialog" aria-modal="true" aria-labelledby="pixel-canvas-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-canvas-title">キャンバスサイズ</p>
                <p className="pixel-canvas-lead">
                  {size}×{height} → {canvasDraft.nextW}×{canvasDraft.nextH}
                </p>
                <div className="pixel-canvas-fields">
                  <label>
                    横幅
                    <select
                      aria-label="キャンバスの横幅"
                      value={widthChoices.some((edge) => String(edge) === canvasDraft.widthText) ? canvasDraft.widthText : String(widthChoices[0])}
                      onChange={(event) => {
                        const text = event.target.value;
                        const edge = readCanvasEdge(text);
                        setCanvasDraft((current) => (current ? { ...current, widthText: text, nextW: edge ?? current.nextW } : current));
                      }}
                    >
                      {widthChoices.map((edge) => (
                        <option key={edge} value={String(edge)}>
                          {edge}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    縦幅
                    <select
                      aria-label="キャンバスの縦幅"
                      value={heightChoices.some((edge) => String(edge) === canvasDraft.heightText) ? canvasDraft.heightText : String(heightChoices[0])}
                      onChange={(event) => {
                        const text = event.target.value;
                        const edge = readCanvasEdge(text);
                        setCanvasDraft((current) => (current ? { ...current, heightText: text, nextH: edge ?? current.nextH } : current));
                      }}
                    >
                      {heightChoices.map((edge) => (
                        <option key={edge} value={String(edge)}>
                          {edge}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="pixel-canvas-anchors" role="group" aria-label="元画像の配置位置">
                  {CANVAS_ANCHORS.map((anchor) => {
                    const on = canvasDraft.ax === anchor.ax && canvasDraft.ay === anchor.ay;
                    return (
                      <button
                        key={anchor.label}
                        type="button"
                        className={on ? "is-on" : undefined}
                        aria-pressed={on}
                        onClick={() => setCanvasDraft((current) => (current ? { ...current, ax: anchor.ax, ay: anchor.ay } : current))}
                      >
                        {anchor.label}
                      </button>
                    );
                  })}
                </div>
                <div className="pixel-canvas-preview">
                  <canvas ref={canvasPreviewRef} aria-label="変更後のキャンバスのプレビュー" />
                </div>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setCanvasDraft(null)}>
                    キャンセル
                  </button>
                  <button type="button" className="is-run" disabled={draftWidth == null || draftHeight == null} onClick={applyCanvasDraft}>
                    適用
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {outlineOpen
        ? createPortal(
            <div className="pixel-outline-layer">
              <div className="canvas-flip-dialog pixel-outline-pop" role="dialog" aria-labelledby="pixel-outline-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-outline-title">アウトライン</p>
                <p className="pixel-outline-note">パレットで色を選んでから「ペンの色」を押します。プレビューはキャンバスを変えません。</p>
                <div className="pixel-outline-color">
                  <span className="pixel-outline-chip" style={{ background: colorCss(outlineColor) }} aria-hidden="true" />
                  <span className="pixel-current-name">{`RGB ${outlineColor.r} ${outlineColor.g} ${outlineColor.b}`}</span>
                  <button type="button" title="下のカラーパレットで選んだペンの色を、アウトライン色にします" onClick={usePenForOutline}>
                    ペンの色
                  </button>
                </div>
                <div className="pixel-outline-options">
                <label className="pixel-outline-diagonal">
                  <input
                    type="checkbox"
                    checked={outlineNeighbors === 8}
                    onChange={(event) => setOutlineNeighbors(event.target.checked ? 8 : 4)}
                  />
                  斜めも含む
                </label>
                <label className="pixel-outline-diagonal">
                  <input
                    type="checkbox"
                    checked={outlineNewLayer}
                    onChange={(event) => setOutlineNewLayer(event.target.checked)}
                  />
                  新規レイヤーとして追加する
                </label>
                </div>
                <div className="pixel-outline-preview">
                  <div className={backdrop === "checker" ? "pixel-checker" : `pixel-checker is-${backdrop}`} aria-hidden="true" />
                  <canvas ref={outlinePreviewRef} aria-label="アウトラインのプレビュー" />
                </div>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setOutlineOpen(false)}>
                    キャンセル
                  </button>
                  <button
                    type="button"
                    className="is-run"
                    onClick={() => {
                      if (generateOutline()) setOutlineOpen(false);
                    }}
                  >
                    実行
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {ask && !importDetail
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && dismissAsk()}>
              <div
                className="canvas-flip-dialog pixel-ask-dialog"
                role="alertdialog"
                aria-modal="true"
                onPointerDown={(event) => event.stopPropagation()}
              >
                {ask.kind === "blank" ? (
                  <p>新しいキャンバスを作成すると、現在の描画内容は消去されます。よろしいですか？</p>
                ) : ask.kind === "close" ? (
                  <p>{ask.last ? "最後のキャンバスです。描いた内容を破棄して空にしますか？" : "このキャンバスを閉じます。描いた内容は破棄されます。よろしいですか？"}</p>
                ) : ask.kind === "project" ? (
                  <p>{`「${ask.name}」に上書きしますか？`}</p>
                ) : (
                  <>
                    <p>画像をキャンバスに取り込みますか？</p>
                    <p>「キャンバスサイズに合わせてドット化する」は、現在の描画内容を消去して画像を取り込みます。</p>
                    <p>「新しいキャンバスとしてドット化する」は、今のキャンバスを残したまま、選んだサイズのタブを追加します。</p>
                  </>
                )}
                {ask.kind === "import" ? (
                  <div className="pixel-import-menu">
                    <div className="canvas-flip-actions">
                      <button type="button" onClick={dismissAsk}>
                        キャンセル
                      </button>
                      <button type="button" className="is-run" onClick={confirmAsk}>
                        キャンバスサイズに合わせてドット化する
                      </button>
                    </div>
                    <div className="canvas-flip-actions">
                      <button type="button" className="is-alt" onClick={confirmImportAsNew}>
                        新しいキャンバスとしてドット化する
                      </button>
                      <select
                        className="pixel-import-size"
                        aria-label="新しいキャンバスのサイズ"
                        value={String(importEdge)}
                        onChange={(event) => {
                          const next = clampCanvasEdge(Number(event.target.value));
                          if (next) setImportEdge(next);
                        }}
                      >
                        {canvasSizeChoices(64).map((edge) => (
                          <option key={edge} value={String(edge)}>
                            {edge}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="canvas-flip-actions">
                      <button type="button" onClick={openImportDetail}>
                        詳細設定
                      </button>
                    </div>
                  </div>
                ) : (
                <div className={ask.kind === "project" ? "canvas-flip-actions is-import" : "canvas-flip-actions"}>
                  <button type="button" onClick={dismissAsk}>
                    キャンセル
                  </button>
                  {ask.kind === "project" ? (
                    <button type="button" className="is-alt" onClick={() => void saveProjectElsewhere()}>
                      別名で保存
                    </button>
                  ) : null}
                  {ask.kind === "project" ? (
                    <button type="button" className="is-run" onClick={() => void overwriteSavedProject()}>
                      上書きする
                    </button>
                  ) : (
                    <button type="button" className="is-run" onClick={confirmAsk}>
                      {ask.kind === "blank" ? "作成" : ask.kind === "close" ? "閉じる" : "キャンバスサイズに合わせてドット化する"}
                    </button>
                  )}
                </div>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
      {ask?.kind === "import" && importDetail
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && setImportDetail(null)}>
              <div className="canvas-flip-dialog pixel-import-detail" role="dialog" aria-modal="true" aria-labelledby="pixel-import-detail-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-import-detail-title">ドット化の詳細設定</p>
                <div className="pixel-import-stage">
                  <canvas ref={importPreviewCanvas} aria-label="ドット化プレビュー" />
                </div>
                <div className="pixel-import-controls">
                  <div className="pixel-import-modes" role="radiogroup" aria-label="ドット化方法">
                    <label>
                      <input
                        type="radio"
                        name="pixel-import-mode"
                        checked={importDetail.mode === "fit"}
                        onChange={() => setImportDetail({ ...importDetail, mode: "fit" })}
                      />
                      キャンバスサイズに合わせてドット化する
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="pixel-import-mode"
                        checked={importDetail.mode === "new"}
                        onChange={() => setImportDetail({ ...importDetail, mode: "new" })}
                      />
                      新しいキャンバスとしてドット化する
                    </label>
                  </div>
                  <label className="pixel-import-size-row">
                    サイズ
                    {importDetail.mode === "fit" ? (
                      <select aria-label="ドット化後のサイズ" value="canvas" disabled>
                        <option value="canvas">{size}×{height}</option>
                      </select>
                    ) : (
                      <select
                        aria-label="ドット化後のサイズ"
                        value={String(importDetail.edge)}
                        onChange={(event) => {
                          const next = clampCanvasEdge(Number(event.target.value));
                          if (!next) return;
                          setImportEdge(next);
                          setImportDetail({ ...importDetail, edge: next });
                        }}
                      >
                        {canvasSizeChoices(64).map((edge) => (
                          <option key={edge} value={String(edge)}>
                            {edge}
                          </option>
                        ))}
                      </select>
                    )}
                  </label>
                  <div className="pixel-reduce-grade">
                    <div className="pixel-reduce-grade-row">
                      <span>明るさ {importDetail.brightness > 0 ? `+${importDetail.brightness}` : importDetail.brightness}</span>
                      <button type="button" disabled={importDetail.brightness === 0} onClick={() => setImportDetail({ ...importDetail, brightness: 0 })}>
                        戻す
                      </button>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={1}
                      value={importDetail.brightness}
                      aria-label="明るさ"
                      onChange={(event) => setImportDetail({ ...importDetail, brightness: Number(event.target.value) })}
                    />
                    <div className="pixel-reduce-grade-row">
                      <span>コントラスト {importDetail.contrast > 0 ? `+${importDetail.contrast}` : importDetail.contrast}</span>
                      <button type="button" disabled={importDetail.contrast === 0} onClick={() => setImportDetail({ ...importDetail, contrast: 0 })}>
                        戻す
                      </button>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={1}
                      value={importDetail.contrast}
                      aria-label="コントラスト"
                      onChange={(event) => setImportDetail({ ...importDetail, contrast: Number(event.target.value) })}
                    />
                  </div>
                  <label className="pixel-reduce-check">
                    <input
                      type="checkbox"
                      checked={importDetail.value}
                      onChange={(event) => setImportDetail({ ...importDetail, value: event.target.checked })}
                    />
                    明暗の維持
                  </label>
                  <div>
                    <label className="pixel-reduce-check">
                      <input
                        type="checkbox"
                        checked={importDetail.edgeOn}
                        onChange={(event) => setImportDetail({ ...importDetail, edgeOn: event.target.checked })}
                      />
                      輪郭・エッジの維持
                    </label>
                    <label className={importDetail.edgeOn ? "pixel-reduce-strength" : "pixel-reduce-strength is-locked"}>
                      <span>強度 {importDetail.edgeStrength}%</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={importDetail.edgeStrength}
                        disabled={!importDetail.edgeOn}
                        aria-label="輪郭・エッジの維持の強度"
                        onChange={(event) => setImportDetail({ ...importDetail, edgeStrength: Number(event.target.value) })}
                      />
                    </label>
                  </div>
                </div>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setImportDetail(null)}>
                    キャンセル
                  </button>
                  <button type="button" className="is-run" onClick={runImportDetail}>
                    実行
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {sheetDraft
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && setSheetDraft(null)}>
              <div className="canvas-flip-dialog sprite-split" role="dialog" aria-modal="true" aria-labelledby="pixel-sheet-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-sheet-title">スプライトシートを分割して、新しいキャンバスタブに追加します。今あるタブと元の画像は変えません。</p>
                <p>
                  全体 {sheetDraft.width}×{sheetDraft.height}
                  {sheetPlan?.ok ? ` ・ 1マス ${sheetPlan.frameW}×${sheetPlan.frameH}` : ""}
                  {sheetSquare ? ` ・ キャンバス ${sheetSquare}×${sheetSquare}` : ""}
                </p>
                <div className="sprite-transport">
                  <label className="sprite-field">
                    列
                    <input
                      type="number"
                      min={1}
                      aria-label="分割の列数"
                      value={sheetDraft.cols}
                      onChange={(event) => setSheetDraft({ ...sheetDraft, cols: Math.max(1, Math.round(Number(event.target.value)) || 1) })}
                    />
                  </label>
                  <label className="sprite-field">
                    行
                    <input
                      type="number"
                      min={1}
                      aria-label="分割の行数"
                      value={sheetDraft.rows}
                      onChange={(event) => setSheetDraft({ ...sheetDraft, rows: Math.max(1, Math.round(Number(event.target.value)) || 1) })}
                    />
                  </label>
                </div>
                {sheetPlan?.ok && (sheetPlan.remW > 0 || sheetPlan.remH > 0) ? (
                  <p>{`端数があります。右 ${sheetPlan.remW}px、下 ${sheetPlan.remH}px は分割に含めません。画像は拡大縮小しません。`}</p>
                ) : null}
                {sheetPlan?.ok && sheetSquare && (sheetSquare !== sheetPlan.frameW || sheetSquare !== sheetPlan.frameH) ? (
                  <p>{`キャンバスは32刻みの正方形です。${sheetPlan.frameW}×${sheetPlan.frameH}は左上に置き、余ったマスは透明のままにします。`}</p>
                ) : null}
                {sheetPlan && !sheetPlan.ok ? <p>{sheetPlan.reason}</p> : null}
                {sheetPlan?.ok && sheetCells > 64 ? <p>プレビューは64マスまでです。確定すると全マスをタブにします。</p> : null}
                {sheetPlan?.ok ? (
                  <div className="sprite-split-preview" style={{ gridTemplateColumns: `repeat(${Math.min(sheetDraft.cols, 8)}, max-content)` }}>
                    {Array.from({ length: Math.min(sheetCells, 64) }, (_, index) => {
                      const col = index % sheetDraft.cols;
                      const row = Math.floor(index / sheetDraft.cols);
                      const rgba = sliceFrame(sheetDraft.rgba, sheetDraft.width, sheetPlan.frameW, sheetPlan.frameH, col, row);
                      const zoom = Math.max(1, Math.min(3, Math.floor(48 / Math.max(sheetPlan.frameW, sheetPlan.frameH))));
                      return <RgbaThumb key={`${col}-${row}`} rgba={rgba} width={sheetPlan.frameW} height={sheetPlan.frameH} zoom={zoom} />;
                    })}
                  </div>
                ) : null}
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setSheetDraft(null)}>
                    キャンセル
                  </button>
                  <button type="button" className="is-run" disabled={!sheetPlan?.ok || !sheetSquare} onClick={confirmSheet}>
                    {sheetPlan?.ok && (sheetPlan.remW > 0 || sheetPlan.remH > 0) ? "端数を除いて分割" : "分割してタブにする"}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {pack && packedSheet
        ? createPortal(
            <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && setPack(null)}>
              <div className="canvas-flip-dialog sprite-split" role="dialog" aria-modal="true" aria-labelledby="pixel-pack-title" onPointerDown={(event) => event.stopPropagation()}>
                <p id="pixel-pack-title">タブを1枚のスプライトシートにします。タブ自体は消しません。</p>
                <p>
                  {pack.frames.length}枚 ・ {packedSheet.cols}列×{packedSheet.rows}行 ・ {packedSheet.width}×{packedSheet.height}
                  {packedSheet.cellW !== packedSheet.width || packedSheet.cellH !== packedSheet.height ? ` ・ 1マス ${packedSheet.cellW}×${packedSheet.cellH}` : ""}
                </p>
                <div className="sprite-transport">
                  <label className="sprite-field">
                    列
                    <input
                      type="number"
                      min={1}
                      max={pack.frames.length}
                      aria-label="再構成の列数"
                      value={pack.cols}
                      onChange={(event) => setPack({ ...pack, cols: Math.max(1, Math.min(pack.frames.length, Math.round(Number(event.target.value)) || 1)) })}
                    />
                  </label>
                  <label className="sprite-field">
                    行
                    <input
                      type="number"
                      min={1}
                      max={pack.frames.length}
                      aria-label="再構成の行数"
                      value={packedRows}
                      onChange={(event) => {
                        const rows = Math.max(1, Math.min(pack.frames.length, Math.round(Number(event.target.value)) || 1));
                        setPack({ ...pack, cols: Math.max(1, Math.ceil(pack.frames.length / rows)) });
                      }}
                    />
                  </label>
                </div>
                <p>画像は拡大縮小しません。タブの並び順のまま、左上から配置します。</p>
                {packedMixed ? <p>サイズが違うタブは、いちばん大きいキャンバスに合わせます。余った部分は透明です。</p> : null}
                {packedRows * pack.cols > pack.frames.length ? <p>最後の行に足りないマスは透明のままです。</p> : null}
                <div className="sprite-split-preview">
                  <RgbaThumb rgba={packedSheet.rgba} width={packedSheet.width} height={packedSheet.height} zoom={Math.max(1, Math.min(3, Math.floor(240 / Math.max(packedSheet.width, packedSheet.height))))} />
                </div>
                <div className="canvas-flip-actions">
                  <button type="button" onClick={() => setPack(null)}>
                    キャンセル
                  </button>
                  <button type="button" className="is-run" onClick={() => void savePacked()}>
                    PNGで保存
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      {liveWarp ? createPortal(<canvas ref={warpGuideRef} className="pixel-warp-guide" aria-hidden="true" />, document.body) : null}
    </section>
  );
}
