/**
 * Auto-scroll while a thumbnail is dragged near the list viewport edge.
 * Speed is pixels per second so it does not depend on the frame rate.
 */

export const DRAG_SCROLL_ZONE = 80;
export const DRAG_SCROLL_MAX = 840;

/** Keep the band from swallowing a short list. */
export function dragScrollZone(viewHeight: number, zone = DRAG_SCROLL_ZONE): number {
  if (!Number.isFinite(viewHeight) || viewHeight <= 0) return 0;
  const cap = Number.isFinite(zone) && zone > 0 ? zone : DRAG_SCROLL_ZONE;
  return Math.min(cap, viewHeight * 0.25);
}

/**
 * Pointer px/s. Negative scrolls up. Zero outside the band, full speed at the edge.
 */
export function dragScrollSpeed(
  clientY: number,
  top: number,
  bottom: number,
  zone = DRAG_SCROLL_ZONE,
  max = DRAG_SCROLL_MAX,
): number {
  const band = dragScrollZone(bottom - top, zone);
  const limit = Number.isFinite(max) && max > 0 ? max : DRAG_SCROLL_MAX;
  if (band <= 0 || !Number.isFinite(clientY) || !Number.isFinite(top) || !Number.isFinite(bottom)) return 0;
  const fromTop = clientY - top;
  const fromBottom = bottom - clientY;
  if (fromTop >= 0 && fromTop < band) return -limit * (1 - fromTop / band);
  if (fromBottom >= 0 && fromBottom < band) return limit * (1 - fromBottom / band);
  return 0;
}

/** Clamp a time step so a stalled frame cannot jump the list, and never past the ends. */
export function dragScrollStep(scrollTop: number, maxScroll: number, speed: number, dtMs: number): number {
  const top = Number.isFinite(scrollTop) ? scrollTop : 0;
  const limit = Number.isFinite(maxScroll) && maxScroll > 0 ? maxScroll : 0;
  const dt = Math.min(0.05, Math.max(0, Number.isFinite(dtMs) ? dtMs : 0) / 1000);
  const next = top + (Number.isFinite(speed) ? speed : 0) * dt;
  return Math.min(limit, Math.max(0, next));
}

/** How far inside a list edge the pointer starts scrolling, in CSS pixels. */
export const DRAG_SCROLL_MARGIN = 36;
/** Fastest step per frame for a sprite, tab, or layer list. */
export const EDGE_SCROLL_MAX = 16;

export type EdgeBox = { left: number; top: number; right: number; bottom: number };

/**
 * Pixels to scroll this frame. Zero away from the edges.
 * Closer to an edge (or just past it) is faster. A normal drag through the middle stays put.
 * A pointer far from the list does not scroll.
 */
export function edgeScrollStep(
  box: EdgeBox,
  pointer: { x: number; y: number },
  overflow: { x: boolean; y: boolean },
  margin = DRAG_SCROLL_MARGIN,
  maxSpeed = EDGE_SCROLL_MAX,
): { x: number; y: number } {
  const pace = (distance: number) => {
    if (!(distance < margin)) return 0;
    const t = Math.max(0, Math.min(1, (margin - distance) / margin));
    return Math.max(1, Math.round(maxSpeed * t * t));
  };
  let x = 0;
  let y = 0;
  const slack = margin + 12;
  const near = (distance: number) => distance < margin && distance >= -slack;
  const overX = pointer.x >= box.left - slack && pointer.x <= box.right + slack;
  const overY = pointer.y >= box.top - slack && pointer.y <= box.bottom + slack;
  if (overflow.y && overX) {
    const top = pointer.y - box.top;
    const bottom = box.bottom - pointer.y;
    if (near(top) && top <= bottom) y = -pace(Math.max(0, top));
    else if (near(bottom)) y = pace(Math.max(0, bottom));
  }
  if (overflow.x && overY) {
    const left = pointer.x - box.left;
    const right = box.right - pointer.x;
    if (near(left) && left <= right) x = -pace(Math.max(0, left));
    else if (near(right)) x = pace(Math.max(0, right));
  }
  return { x, y };
}

/** Keeps scrolling while the pointer rests on a list edge. `stop` ends it, including cancel. */
export function createEdgeScroller(margin = DRAG_SCROLL_MARGIN, maxSpeed = EDGE_SCROLL_MAX) {
  let raf = 0;
  let active = false;
  let node: HTMLElement | null = null;
  let x = 0;
  let y = 0;
  let onStep: (() => void) | null = null;

  const tick = () => {
    raf = 0;
    const current = node;
    if (!active || !current) return;
    const rect = current.getBoundingClientRect();
    const step = edgeScrollStep(
      rect,
      { x, y },
      {
        x: current.scrollWidth - current.clientWidth > 1,
        y: current.scrollHeight - current.clientHeight > 1,
      },
      margin,
      maxSpeed,
    );
    if (step.x === 0 && step.y === 0) return;
    const left = current.scrollLeft;
    const top = current.scrollTop;
    if (step.x !== 0) current.scrollLeft = left + step.x;
    if (step.y !== 0) current.scrollTop = top + step.y;
    if (current.scrollLeft !== left || current.scrollTop !== top) onStep?.();
    raf = requestAnimationFrame(tick);
  };

  return {
    track(next: HTMLElement | null, clientX: number, clientY: number, afterScroll?: () => void) {
      node = next;
      x = clientX;
      y = clientY;
      onStep = afterScroll ?? null;
      active = !!next;
      if (active && !raf) raf = requestAnimationFrame(tick);
      if (!active && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    stop() {
      active = false;
      node = null;
      onStep = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}
