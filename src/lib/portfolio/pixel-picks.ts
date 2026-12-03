import { normalizeDotPicks, type DotPickCell, type DotPickMarker } from "./dot-pick.ts";

/** Canvas size remembered the last time marker mode finished saving. */
export type PixelPickBasis = { width: number; height: number };

export type PixelPickLayerRef = {
  id: string;
  kind?: "pixel" | "image";
  picks?: readonly DotPickMarker[];
};

export type PixelPickSync =
  | { ok: true; changed: boolean; basis: PixelPickBasis; layers: { id: string; picks?: DotPickMarker[] }[] }
  | { ok: false; basis: PixelPickBasis | null; layers: { id: string; picks?: DotPickMarker[] }[] };

function cloneCell(cell: DotPickCell): DotPickCell {
  return { x: cell.x, y: cell.y };
}

export function clonePickMarker(marker: DotPickMarker): DotPickMarker {
  return {
    ...marker,
    cells: marker.cells.map(cloneCell),
    arrows: marker.arrows?.map((arrow) => ({ ...arrow })),
  };
}

function clonePicks(picks: readonly DotPickMarker[] | undefined): DotPickMarker[] | undefined {
  if (!picks || picks.length === 0) return undefined;
  return picks.map(clonePickMarker);
}

function edge(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 8192;
}

/** Scale one canvas cell into the new canvas. Half steps go away from zero. */
export function scalePickCell(value: number, oldSize: number, newSize: number): number {
  const next = Math.round((value * newSize) / oldSize);
  return Math.min(newSize - 1, Math.max(0, next));
}

function scaleMarker(marker: DotPickMarker, oldW: number, oldH: number, newW: number, newH: number): DotPickMarker {
  const seen = new Set<string>();
  const cells: DotPickCell[] = [];
  for (const cell of marker.cells) {
    const x = scalePickCell(cell.x, oldW, newW);
    const y = scalePickCell(cell.y, oldH, newH);
    const key = `${x},${y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cells.push({ x, y });
  }
  return {
    ...marker,
    cells,
    arrows: marker.arrows?.map((arrow) => ({ ...arrow })),
  };
}

/**
 * Compare the saved canvas with the current one.
 * The same size keeps every coordinate. A new size scales that layer's own cells.
 * Image layers are guides and are not scaled. A bad size keeps the input.
 */
export function syncPixelPicks(input: {
  width: number;
  height: number;
  basis: PixelPickBasis | null;
  layers: readonly PixelPickLayerRef[];
}): PixelPickSync {
  const keep = () => ({
    basis: input.basis,
    layers: input.layers.map((layer) => ({ id: layer.id, picks: clonePicks(layer.picks) })),
  });
  if (!edge(input.width) || !edge(input.height)) return { ok: false, ...keep() };
  if (input.basis && (!edge(input.basis.width) || !edge(input.basis.height))) return { ok: false, ...keep() };
  const basis = { width: input.width, height: input.height };
  if (input.basis && input.basis.width === input.width && input.basis.height === input.height) {
    return {
      ok: true,
      changed: false,
      basis,
      layers: input.layers.map((layer) => ({ id: layer.id, picks: layer.picks ? [...layer.picks] : undefined })),
    };
  }
  if (!input.basis) {
    return {
      ok: true,
      changed: true,
      basis,
      layers: input.layers.map((layer) => ({ id: layer.id, picks: layer.picks ? [...layer.picks] : undefined })),
    };
  }
  try {
    const layers = input.layers.map((layer) => {
      if (layer.kind === "image" || !layer.picks || layer.picks.length === 0) {
        return { id: layer.id, picks: layer.picks ? [...layer.picks] : undefined };
      }
      return {
        id: layer.id,
        picks: layer.picks.map((marker) => scaleMarker(marker, input.basis!.width, input.basis!.height, input.width, input.height)),
      };
    });
    return { ok: true, changed: true, basis, layers };
  } catch {
    return { ok: false, ...keep() };
  }
}

export function readPickBasis(raw: unknown): PixelPickBasis | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as { width?: unknown; height?: unknown };
  if (typeof row.width !== "number" || typeof row.height !== "number") return null;
  if (!edge(row.width) || !edge(row.height)) return null;
  return { width: row.width, height: row.height };
}

/** Stored marker list for one layer. A missing or broken list does not invent markers. */
export function readLayerPicks(raw: unknown): DotPickMarker[] | undefined {
  if (raw == null) return undefined;
  const markers = normalizeDotPicks(Array.isArray(raw) ? { markers: raw } : raw);
  if (!markers || markers.length === 0) return undefined;
  return markers;
}
