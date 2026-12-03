import { useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import type { LogicalDots } from "@/lib/portfolio/dot-deform";
import { brushCells, cellsAlong, cellsInRect, floodPickCells, type DotPickCell, type DotPickMarker } from "@/lib/portfolio/dot-pick";

export type DotPickTool = "pen" | "eraser" | "rect" | "fill" | "arrow";

type Preview = { mode: "add" | "erase"; cells: DotPickCell[] };

/**
 * Selection layer for one dot-pick marker.
 * Cells stay in logical coordinates, so the picture's display size does not move them.
 * The drag preview is local. It is committed through `onPaint` and is not stored.
 */
export function DotPickOverlay({
  sourceRef,
  logical,
  markers,
  activeId,
  tool,
  brush,
  blocking,
  mirrorX = false,
  style,
  plane,
  showDirection,
  onPaint,
}: {
  sourceRef: RefObject<HTMLImageElement | HTMLVideoElement | null>;
  logical: LogicalDots | null;
  markers: readonly DotPickMarker[];
  activeId: number | null;
  tool: DotPickTool | null;
  brush: number;
  blocking?: boolean;
  /** View-only horizontal mirror. Cells stored on the marker stay in logical coordinates. */
  mirrorX?: boolean;
  style: CSSProperties;
  /** Pixel-canvas dots. When set, opacity comes from this buffer instead of an image element. */
  plane?: { pixels: Uint8ClampedArray; width: number; height: number } | null;
  /** Draw each marker's direction on the selection. Lightbox leaves this off. */
  showDirection?: boolean;
  onPaint: (cells: readonly DotPickCell[], mode: "add" | "erase") => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; y: number; cells: DotPickCell[] } | null>(null);
  const rectRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const previewRef = useRef<Preview | null>(null);
  const opaqueRef = useRef<{ src: string; data: Uint8ClampedArray; w: number; h: number } | null>(null);

  const opaque = (x: number, y: number): boolean => {
    const logicalNow = logical;
    if (!logicalNow) return false;
    if (plane && plane.width > 0 && plane.height > 0 && plane.pixels.length >= plane.width * plane.height * 4) {
      const px = Math.min(plane.width - 1, Math.max(0, Math.floor((x + 0.5) * (plane.width / logicalNow.width))));
      const py = Math.min(plane.height - 1, Math.max(0, Math.floor((y + 0.5) * (plane.height / logicalNow.height))));
      return (plane.pixels[(py * plane.width + px) * 4 + 3] ?? 0) > 0;
    }
    const image = sourceRef.current;
    if (!logicalNow || !(image instanceof HTMLImageElement) || image.naturalWidth < 1) return false;
    const src = image.currentSrc || image.src;
    if (!opaqueRef.current || opaqueRef.current.src !== src) {
      const scratch = document.createElement("canvas");
      scratch.width = image.naturalWidth;
      scratch.height = image.naturalHeight;
      const ctx = scratch.getContext("2d", { willReadFrequently: true });
      if (!ctx) return false;
      ctx.drawImage(image, 0, 0);
      opaqueRef.current = { src, data: ctx.getImageData(0, 0, scratch.width, scratch.height).data, w: scratch.width, h: scratch.height };
    }
    const { data, w, h } = opaqueRef.current;
    const px = Math.min(w - 1, Math.max(0, Math.floor((x + 0.5) * (w / logicalNow.width))));
    const py = Math.min(h - 1, Math.max(0, Math.floor((y + 0.5) * (h / logicalNow.height))));
    return (data[(py * w + px) * 4 + 3] ?? 0) > 0;
  };

  const paint = () => {
    const canvas = canvasRef.current;
    if (!canvas || !logical) return;
    canvas.width = logical.width;
    canvas.height = logical.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const marker of markers) {
      if (marker.cells.length === 0) continue;
      ctx.fillStyle = marker.id === activeId ? "rgba(200, 245, 74, 0.55)" : "rgba(61, 171, 255, 0.38)";
      for (const cell of marker.cells) {
        if (cell.x < 0 || cell.y < 0 || cell.x >= logical.width || cell.y >= logical.height) continue;
        ctx.fillRect(cell.x, cell.y, 1, 1);
      }
      if (showDirection && marker.cells.length > 0) {
        let sx = 0;
        let sy = 0;
        let count = 0;
        for (const cell of marker.cells) {
          if (cell.x < 0 || cell.y < 0 || cell.x >= logical.width || cell.y >= logical.height) continue;
          sx += cell.x;
          sy += cell.y;
          count += 1;
        }
        if (count > 0) {
          const x0 = Math.round(sx / count);
          const y0 = Math.round(sy / count);
          const x1 = Math.min(logical.width - 1, Math.max(0, Math.round(x0 + Math.cos(marker.angle) * 4)));
          const y1 = Math.min(logical.height - 1, Math.max(0, Math.round(y0 + Math.sin(marker.angle) * 4)));
          ctx.fillStyle = marker.id === activeId ? "#f4ff9a" : "#d7efff";
          for (const step of cellsAlong(x0, y0, x1, y1)) ctx.fillRect(step.x, step.y, 1, 1);
        }
      }
    }
    const preview = previewRef.current;
    if (preview) {
      ctx.fillStyle = preview.mode === "erase" ? "rgba(255, 64, 96, 0.82)" : "rgba(255, 226, 64, 0.9)";
      for (const cell of preview.cells) {
        if (cell.x < 0 || cell.y < 0 || cell.x >= logical.width || cell.y >= logical.height) continue;
        ctx.fillRect(cell.x, cell.y, 1, 1);
      }
    }
    const rect = rectRef.current;
    if (rect) {
      ctx.strokeStyle = tool === "eraser" ? "#ff4060" : "#ffe240";
      const left = Math.min(rect.x0, rect.x1);
      const top = Math.min(rect.y0, rect.y1);
      ctx.strokeRect(left + 0.08, top + 0.08, Math.abs(rect.x1 - rect.x0) + 0.84, Math.abs(rect.y1 - rect.y0) + 0.84);
    }
  };

  useEffect(() => {
    previewRef.current = null;
    rectRef.current = null;
    dragRef.current = null;
    paint();
  }, [logical, markers, activeId, tool]);

  if (!logical) return null;

  const cellAt = (event: ReactPointerEvent<HTMLCanvasElement>): DotPickCell | null => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!(rect.width > 0) || !(rect.height > 0)) return null;
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * logical.width);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * logical.height);
    if (x < 0 || y < 0 || x >= logical.width || y >= logical.height) return null;
    return mirrorX ? { x: logical.width - 1 - x, y } : { x, y };
  };

  const remember = (cells: DotPickCell[], mode: "add" | "erase") => {
    previewRef.current = { mode, cells };
    paint();
  };

  const takeCell = (cell: DotPickCell, mode: "add" | "erase"): DotPickCell[] => {
    const stamp = brushCells(cell.x, cell.y, brush, logical.width, logical.height);
    if (mode === "erase") return stamp;
    return stamp.filter((dot) => opaque(dot.x, dot.y));
  };

  return (
    <canvas
      ref={canvasRef}
      className={["dot-pick-overlay", blocking || tool ? "is-blocking" : "", tool ? "is-editing" : "", tool === "eraser" ? "is-eraser" : ""].filter(Boolean).join(" ")}
      style={style}
      aria-hidden="true"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        if (!blocking && !tool) return;
        event.preventDefault();
        event.stopPropagation();
        if (!tool || activeId === null || tool === "arrow") return;
        if (tool === "fill") {
          const flooded = cellAt(event);
          if (!flooded) return;
          const filled = floodPickCells(flooded.x, flooded.y, logical.width, logical.height, opaque);
          if (filled.length > 0) onPaint(filled, "add");
          return;
        }
        const cell = cellAt(event);
        if (!cell) return;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* a lost pointer still ends on pointerup */
        }
        if (tool === "rect") {
          rectRef.current = { x0: cell.x, y0: cell.y, x1: cell.x, y1: cell.y };
          remember(cellsInRect(cell.x, cell.y, cell.x, cell.y, logical.width, logical.height, opaque), "add");
          return;
        }
        const mode = tool === "eraser" ? "erase" : "add";
        const cells = takeCell(cell, mode);
        dragRef.current = { x: cell.x, y: cell.y, cells };
        remember(cells, mode);
      }}
      onPointerMove={(event) => {
        if ((event.buttons & 1) === 0) return;
        if (!blocking && !tool) return;
        event.preventDefault();
        event.stopPropagation();
        if (!tool || activeId === null || tool === "arrow" || tool === "fill") return;
        const cell = cellAt(event);
        if (!cell) return;
        if (tool === "rect" && rectRef.current) {
          rectRef.current = { ...rectRef.current, x1: cell.x, y1: cell.y };
          const rect = rectRef.current;
          remember(cellsInRect(rect.x0, rect.y0, rect.x1, rect.y1, logical.width, logical.height, opaque), "add");
          return;
        }
        const drag = dragRef.current;
        if (!drag || (drag.x === cell.x && drag.y === cell.y)) return;
        const mode = tool === "eraser" ? "erase" : "add";
        for (const step of cellsAlong(drag.x, drag.y, cell.x, cell.y)) {
          drag.cells.push(...takeCell(step, mode));
        }
        drag.x = cell.x;
        drag.y = cell.y;
        remember(drag.cells, mode);
      }}
      onPointerUp={(event) => {
        if (event.button !== 0) return;
        if (!blocking && !tool) return;
        event.preventDefault();
        event.stopPropagation();
        if (!tool || activeId === null || tool === "arrow" || tool === "fill") return;
        if (tool === "rect" && rectRef.current) {
          const rect = rectRef.current;
          const cells = cellsInRect(rect.x0, rect.y0, rect.x1, rect.y1, logical.width, logical.height, opaque);
          rectRef.current = null;
          previewRef.current = cells.length > 0 ? { mode: "add", cells } : null;
          paint();
          if (cells.length > 0) onPaint(cells, "add");
          return;
        }
        const drag = dragRef.current;
        dragRef.current = null;
        if (!drag || drag.cells.length === 0) {
          previewRef.current = null;
          paint();
          return;
        }
        onPaint(drag.cells, tool === "eraser" ? "erase" : "add");
      }}
      onPointerCancel={(event) => {
        event.stopPropagation();
        dragRef.current = null;
        rectRef.current = null;
        previewRef.current = null;
        paint();
      }}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    />
  );
}
