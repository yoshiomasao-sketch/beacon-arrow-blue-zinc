import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { pointerIsClick } from "@/lib/portfolio/purupuru";
import { angleFromPoint } from "@/lib/portfolio/vector-marker";
import { pickMotion, type DotPickMarker } from "@/lib/portfolio/dot-pick";

/**
 * Arrows sit on the picture. A short press opens the menu. A longer move aims
 * the arrow from its own center, using the same angle math as vector markers.
 */
export function DotPickArrows({
  markers,
  activeMarkerId,
  activeArrowId,
  enabled,
  style,
  onAim,
  onOpen,
}: {
  markers: readonly DotPickMarker[];
  activeMarkerId: number | null;
  activeArrowId: number | null;
  enabled: boolean;
  style: CSSProperties;
  onAim: (markerId: number, arrowId: number, angle: number) => void;
  onOpen: (markerId: number, arrowId: number, x: number, y: number) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; markerId: number; arrowId: number; x: number; y: number; moved: boolean } | null>(null);

  const centerOf = (markerId: number, arrowId: number) => {
    const host = hostRef.current;
    const marker = markers.find((entry) => entry.id === markerId);
    const arrow = marker?.arrows?.find((entry) => entry.id === arrowId);
    if (!host || !arrow) return null;
    const rect = host.getBoundingClientRect();
    return { x: rect.left + arrow.u * rect.width, y: rect.top + arrow.v * rect.height };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, markerId: number, arrowId: number) => {
    if (!enabled) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, markerId, arrowId, x: event.clientX, y: event.clientY, moved: false };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    if (!drag.moved && pointerIsClick(event.clientX - drag.x, event.clientY - drag.y)) return;
    const center = centerOf(drag.markerId, drag.arrowId);
    if (!center) return;
    drag.moved = true;
    onAim(drag.markerId, drag.arrowId, angleFromPoint(center.x, center.y, event.clientX, event.clientY));
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = null;
    if (!drag.moved) onOpen(drag.markerId, drag.arrowId, event.clientX, event.clientY);
  };

  return (
    <div ref={hostRef} className="dot-pick-arrows" style={style}>
      {markers.map((marker) =>
        (marker.arrows ?? []).map((arrow) => {
          const selected = marker.id === activeMarkerId && arrow.id === activeArrowId;
          return (
            <button
              key={`${marker.id}:${arrow.id}`}
              type="button"
              className={selected ? "dot-pick-arrow is-on" : "dot-pick-arrow"}
              style={{ left: `${arrow.u * 100}%`, top: `${arrow.v * 100}%`, transform: `translate(-50%, -50%) rotate(${arrow.angle}rad)` }}
              aria-label={`矢印 ${marker.id}`}
              disabled={!enabled}
              onPointerDown={(event) => onPointerDown(event, marker.id, arrow.id)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
            >
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d="M8 24h22M22 12l12 12-12 12" fill="none" stroke="#1c1408" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M8 24h22M22 12l12 12-12 12" fill="none" stroke="#ffe14a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          );
        }),
      )}
    </div>
  );
}

function motionPose(marker: DotPickMarker): { u: number; v: number; angle: number } {
  const arrow = marker.arrows?.[marker.arrows.length - 1];
  if (arrow) return { u: arrow.u, v: arrow.v, angle: arrow.angle };
  return { u: marker.u, v: marker.v, angle: marker.angle };
}

/**
 * One arrow per pixel marker. Dragging it turns the marker. It does not paint cells.
 * Push and slide use different colors. Lightbox arrows stay on their own component.
 */
export function PixelMotionArrows({
  markers,
  activeId,
  enabled,
  mirrorX = false,
  style,
  onAim,
  onSelect,
}: {
  markers: readonly DotPickMarker[];
  activeId: number | null;
  enabled: boolean;
  /** View-only horizontal mirror. The stored angle stays in logical coordinates. */
  mirrorX?: boolean;
  style: CSSProperties;
  onAim: (markerId: number, angle: number) => void;
  onSelect: (markerId: number) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; markerId: number; x: number; y: number; moved: boolean } | null>(null);

  const centerOf = (markerId: number) => {
    const host = hostRef.current;
    const marker = markers.find((entry) => entry.id === markerId);
    if (!host || !marker) return null;
    const pose = motionPose(marker);
    const rect = host.getBoundingClientRect();
    const u = mirrorX ? 1 - pose.u : pose.u;
    return { x: rect.left + u * rect.width, y: rect.top + pose.v * rect.height };
  };

  return (
    <div ref={hostRef} className="pixel-motion-arrows" style={style}>
      {markers.map((marker) => {
        const pose = motionPose(marker);
        const motion = pickMotion(marker);
        const selected = marker.id === activeId;
        return (
          <button
            key={marker.id}
            type="button"
            className={["pixel-motion-arrow", motion === "slide" ? "is-slide" : "is-push", selected ? "is-on" : ""].filter(Boolean).join(" ")}
            style={{ left: `${pose.u * 100}%`, top: `${pose.v * 100}%`, transform: `translate(-50%, -50%) rotate(${pose.angle}rad)` }}
            aria-label={motion === "slide" ? "スライド矢印" : "プッシュ矢印"}
            disabled={!enabled}
            onPointerDown={(event) => {
              if (!enabled || event.button !== 0) return;
              event.preventDefault();
              event.stopPropagation();
              try {
                event.currentTarget.setPointerCapture(event.pointerId);
              } catch {
                /* a lost pointer still ends on pointerup */
              }
              dragRef.current = { pointerId: event.pointerId, markerId: marker.id, x: event.clientX, y: event.clientY, moved: false };
              onSelect(marker.id);
            }}
            onPointerMove={(event) => {
              const drag = dragRef.current;
              if (!drag || drag.pointerId !== event.pointerId) return;
              event.preventDefault();
              event.stopPropagation();
              if (!drag.moved && pointerIsClick(event.clientX - drag.x, event.clientY - drag.y)) return;
              const center = centerOf(drag.markerId);
              if (!center) return;
              drag.moved = true;
              const visual = angleFromPoint(center.x, center.y, event.clientX, event.clientY);
              const logical = mirrorX ? Math.atan2(Math.sin(visual), -Math.cos(visual)) : visual;
              onAim(drag.markerId, logical);
            }}
            onPointerUp={(event) => {
              const drag = dragRef.current;
              if (!drag || drag.pointerId !== event.pointerId) return;
              event.preventDefault();
              event.stopPropagation();
              dragRef.current = null;
            }}
            onPointerCancel={(event) => {
              if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path d="M8 24h22M22 12l12 12-12 12" fill="none" stroke="#1c1408" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M8 24h22M22 12l12 12-12 12" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
