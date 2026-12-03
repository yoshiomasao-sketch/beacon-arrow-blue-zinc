import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { paintDotDeform, resolveLogicalDots, type LogicalDots } from "@/lib/portfolio/dot-deform";
import { pickShiftOverride, type DotPickMarker } from "@/lib/portfolio/dot-pick";
import {
  PURU_GRID,
  driveFromMotion,
  fillDisplacement,
  puruMotionSpace,
  restViewBody,
  stepBodies,
  stepHits,
  stepView,
  stillHold,
  type PuruBody,
  type PuruHit,
  type PuruMarker,
  type PuruSample,
  type PuruView,
  type PuruViewBody,
} from "@/lib/portfolio/purupuru";
import { capShift, vectorOnMesh, type VectorMarker } from "@/lib/portfolio/vector-marker";

/**
 * Same springs and displacement grid as the photo mesh.
 * Each logical dot is moved by `paintDotDeform` and drawn with nearest pixels.
 */
export function DotWarpView({
  sourceRef,
  width,
  height,
  markersRef,
  driveRef,
  viewRef,
  impulseRef,
  vectorRef,
  pickRef,
  onImpulse,
  style,
  onReady,
  surfaceRef,
  still = false,
  mosaicCols = null,
  manualCols = null,
  onLogical,
}: {
  sourceRef: RefObject<HTMLImageElement | HTMLVideoElement | null>;
  width: number;
  height: number;
  markersRef: RefObject<PuruMarker[]>;
  driveRef: RefObject<PuruSample>;
  viewRef?: RefObject<PuruView | null>;
  impulseRef?: RefObject<PuruHit[]>;
  vectorRef?: RefObject<{ playing: boolean; origin: number; markers: readonly VectorMarker[] }>;
  pickRef?: RefObject<{ playing: boolean; origin: number; markers: readonly DotPickMarker[] }>;
  onImpulse?: (active: boolean) => void;
  style: CSSProperties;
  onReady: (ok: boolean) => void;
  surfaceRef?: RefObject<HTMLCanvasElement | null>;
  still?: boolean;
  mosaicCols?: number | null;
  manualCols?: number | null;
  onLogical?: (logical: LogicalDots | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onImpulseRef = useRef(onImpulse);
  onImpulseRef.current = onImpulse;
  const stillRef = useRef(false);
  stillRef.current = still;
  const mosaicRef = useRef(mosaicCols);
  mosaicRef.current = mosaicCols;
  const manualRef = useRef(manualCols);
  manualRef.current = manualCols;
  const onLogicalRef = useRef(onLogical);
  onLogicalRef.current = onLogical;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width < 2 || height < 2) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) {
      onReadyRef.current(false);
      return;
    }
    const cols = PURU_GRID;
    const disp = new Float32Array(cols * cols * 2);
    const bodies = new Map<number, PuruBody>();
    let pixels: Uint8ClampedArray | null = null;
    let naturalW = 0;
    let naturalH = 0;
    let logical: LogicalDots | null = null;
    let lastMosaic: number | null = null;
    let lastManual: number | null = null;
    let toldLogical = "";
    const publish = (next: LogicalDots | null) => {
      logical = next;
      const signature = next ? `${next.source}:${next.width}:${next.height}` : "missing";
      if (signature === toldLogical) return;
      toldLogical = signature;
      onLogicalRef.current?.(next);
    };
    let uploadedSrc = "";
    let readySrc = "";
    let hidden = false;
    let prevSample: PuruSample | null = null;
    let prevFrame = 0;
    let pausedAt = 0;
    let viewBody: PuruViewBody = restViewBody();
    let prevPose = { pullX: 0, pullY: 0, rx: 0, ry: 0 };
    let told = false;
    let hitsWere = false;
    let raf = 0;
    let alive = true;
    const dot = document.createElement("canvas");
    const markLoaded = () => {
      const source = sourceRef.current;
      if (source instanceof HTMLImageElement && source.complete && source.naturalWidth > 0) readySrc = source.currentSrc || source.src;
    };
    const sourceNode = sourceRef.current;
    if (sourceNode instanceof HTMLImageElement) {
      sourceNode.addEventListener("load", markLoaded);
      markLoaded();
    }
    const draw = (now: number) => {
      if (!alive) return;
      raf = window.requestAnimationFrame(draw);
      const source = sourceRef.current;
      if (!(source instanceof HTMLImageElement)) return;
      const stamp = source.currentSrc || source.src;
      if (!stamp || stamp !== readySrc || !source.complete || source.naturalWidth < 1) {
        if (!hidden && uploadedSrc) {
          hidden = true;
          setShown(false);
          onReadyRef.current(false);
        }
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.max(1, Math.round(width * dpr));
      const bh = Math.max(1, Math.round(height * dpr));
      const resized = canvas.width !== bw || canvas.height !== bh;
      if (resized) {
        canvas.width = bw;
        canvas.height = bh;
      }
      if (uploadedSrc !== stamp) {
        const scratch = document.createElement("canvas");
        scratch.width = source.naturalWidth;
        scratch.height = source.naturalHeight;
        const read = scratch.getContext("2d", { willReadFrequently: true });
        if (!read) return;
        read.imageSmoothingEnabled = false;
        read.drawImage(source, 0, 0);
        pixels = read.getImageData(0, 0, scratch.width, scratch.height).data;
        naturalW = scratch.width;
        naturalH = scratch.height;
        const resolved = resolveLogicalDots(naturalW, naturalH, pixels, mosaicRef.current, manualRef.current);
        publish(resolved.ok ? resolved : null);
        lastMosaic = mosaicRef.current;
        lastManual = manualRef.current;
        const switched = uploadedSrc !== "";
        uploadedSrc = stamp;
        bodies.clear();
        prevSample = null;
        prevFrame = 0;
        viewBody = restViewBody();
        if (switched && impulseRef) impulseRef.current = [];
        hidden = false;
        told = false;
      }
      const frozen = stillRef.current;
      if (frozen) {
        if (!pausedAt) pausedAt = now;
        if (prevFrame !== 0 && !resized) return;
      } else if (pausedAt) {
        const vector = vectorRef?.current;
        if (vector?.playing) vector.origin += now - pausedAt;
        const pickClock = pickRef?.current;
        if (pickClock?.playing) pickClock.origin += now - pausedAt;
        pausedAt = 0;
        prevFrame = now;
      }
      const sample = driveRef.current ?? { x: 0, y: 0, scale: 1, t: 0 };
      const drive = frozen ? { vx: 0, vy: 0, dScale: 0 } : driveFromMotion(prevSample, sample, now);
      if (!frozen) prevSample = { x: sample.x, y: sample.y, scale: sample.scale, t: sample.t };
      const step = frozen ? 0 : prevFrame ? Math.min(0.05, (now - prevFrame) / 1000) : 1 / 60;
      prevFrame = now;
      const markers = markersRef.current ?? [];
      const minSide = Math.min(width, height);
      const space = puruMotionSpace(minSide, viewRef !== undefined);
      const posed = markers.length ? stepBodies(markers, bodies, drive, step, space) : [];
      if (!markers.length) bodies.clear();
      const target = viewRef?.current ?? null;
      viewBody = target ? stepView(viewBody, target, step) : restViewBody();
      const dt = Math.max(step, 1 / 120);
      const limit = (value: number, cap: number) => Math.max(-cap, Math.min(cap, value));
      const speed = target
        ? {
            vx: limit((target.pullX - prevPose.pullX) / dt, 1600),
            vy: limit((target.pullY - prevPose.pullY) / dt, 1600),
            drx: limit((target.rx - prevPose.rx) / dt, 160),
            dry: limit((target.ry - prevPose.ry) / dt, 160),
          }
        : { vx: 0, vy: 0, drx: 0, dry: 0 };
      prevPose = target
        ? { pullX: target.pullX, pullY: target.pullY, rx: target.rx, ry: target.ry }
        : { pullX: 0, pullY: 0, rx: 0, ry: 0 };
      const viewLive =
        target &&
        (Math.abs(target.rx) > 0.04 ||
          Math.abs(target.ry) > 0.04 ||
          Math.abs(target.pullX) > 0.3 ||
          Math.abs(target.pullY) > 0.3 ||
          Math.abs(viewBody.rx) > 0.04 ||
          Math.abs(viewBody.ry) > 0.04 ||
          Math.abs(viewBody.pullX) > 0.3 ||
          Math.abs(viewBody.pullY) > 0.3 ||
          Math.hypot(speed.vx, speed.vy) > 40 ||
          Math.hypot(speed.drx, speed.dry) > 8)
          ? { ...viewBody, ...speed }
          : null;
      const hits = impulseRef ? stepHits(impulseRef.current ?? [], step, minSide) : [];
      if (impulseRef) impulseRef.current = hits;
      const hitLive = hits.length > 0;
      if (hitLive !== hitsWere) {
        hitsWere = hitLive;
        onImpulseRef.current?.(hitLive);
      }
      if (pixels && (lastMosaic !== mosaicRef.current || lastManual !== manualRef.current)) {
        const resolved = resolveLogicalDots(naturalW, naturalH, pixels, mosaicRef.current, manualRef.current);
        publish(resolved.ok ? resolved : null);
        lastMosaic = mosaicRef.current;
        lastManual = manualRef.current;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      if (pixels && logical) {
        fillDisplacement(markers, posed, width, height, disp, viewLive, hitLive ? hits : null);
        const vector = vectorRef?.current;
        if (vector?.playing && vector.markers.length && markers.length) {
          const elapsed = Math.max(0, (frozen ? pausedAt : now) - vector.origin);
          const cap = minSide * 0.34;
          for (let row = 0; row < cols; row += 1) {
            const y = (row / (cols - 1)) * height;
            for (let col = 0; col < cols; col += 1) {
              const x = (col / (cols - 1)) * width;
              const extra = vectorOnMesh(vector.markers, markers, elapsed, x, y, width, height);
              if (extra.x === 0 && extra.y === 0) continue;
              const open = 1 - stillHold(markers, x, y, width, height);
              const index = (row * cols + col) * 2;
              const mixed = capShift({ x: (disp[index] ?? 0) + extra.x * open, y: (disp[index + 1] ?? 0) + extra.y * open }, cap);
              disp[index] = mixed.x;
              disp[index + 1] = mixed.y;
            }
          }
        }
        const pick = pickRef?.current;
        const elapsed = pick?.playing ? Math.max(0, (frozen ? pausedAt : now) - pick.origin) : 0;
        const override =
          pick && logical
            ? pickShiftOverride(pick.markers, elapsed, logical.width, logical.height, naturalW, naturalH)
            : null;
        const painted = paintDotDeform(pixels, naturalW, naturalH, logical.width, logical.height, disp, width, height, override);
        if (dot.width !== painted.width || dot.height !== painted.height) {
          dot.width = painted.width;
          dot.height = painted.height;
        }
        const dotCtx = dot.getContext("2d");
        if (dotCtx) {
          dotCtx.putImageData(new ImageData(new Uint8ClampedArray(painted.rgba), painted.width, painted.height), 0, 0);
          ctx.drawImage(dot, 0, 0, canvas.width, canvas.height);
        }
      } else {
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      }
      if (!told || hidden) {
        told = true;
        hidden = false;
        setShown(true);
        onReadyRef.current(true);
      }
    };
    raf = window.requestAnimationFrame(draw);
    if (surfaceRef) surfaceRef.current = canvas;
    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
      if (surfaceRef && surfaceRef.current === canvas) surfaceRef.current = null;
      if (sourceNode instanceof HTMLImageElement) sourceNode.removeEventListener("load", markLoaded);
    };
  }, [width, height, sourceRef, markersRef, driveRef, viewRef, impulseRef, vectorRef, pickRef, surfaceRef]);

  return <canvas ref={canvasRef} className="puru-mesh" style={{ ...style, opacity: shown ? style.opacity : 0 }} aria-hidden="true" />;
}
