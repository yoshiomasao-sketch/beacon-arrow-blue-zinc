import { cloneElement, useLayoutEffect, useRef, useState, type PointerEvent, type ReactElement } from "react";
import { createPortal } from "react-dom";

function placeTip(anchor: DOMRect, box: { width: number; height: number }): { left: number; top: number; above: boolean } {
  const margin = 8;
  const gap = 6;
  let left = anchor.left + anchor.width / 2;
  const half = box.width / 2;
  if (left - half < margin) left = margin + half;
  if (left + half > window.innerWidth - margin) left = Math.max(margin + half, window.innerWidth - margin - half);
  let top = anchor.top - gap;
  let above = true;
  if (top - box.height < margin) {
    above = false;
    top = anchor.bottom + gap;
  }
  return { left, top, above };
}

export function ShotActionTip({ text, anchor, wrap = false }: { text: string; anchor: DOMRect; wrap?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(() => placeTip(anchor, { width: wrap ? 160 : 72, height: 24 }));
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    const next = placeTip(anchor, { width: box.width, height: box.height });
    setPlace((current) => (current.left === next.left && current.top === next.top && current.above === next.above ? current : next));
    setReady(true);
  }, [anchor, text, wrap]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div ref={ref} className={["shot-action-tip", place.above ? "" : "is-below", wrap ? "is-wrap is-front" : ""].filter(Boolean).join(" ")} role="tooltip" style={{ left: place.left, top: place.top, visibility: ready ? "visible" : "hidden" }}>
      {text}
    </div>,
    document.body,
  );
}

type TipChild = ReactElement<{
  onPointerEnter?: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave?: (event: PointerEvent<HTMLElement>) => void;
  onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
}>;

/** Shows the shared white tooltip while the pointer is on this control. */
export function HoverTip({ text, children }: { text: string; children: TipChild }) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const show = (event: PointerEvent<HTMLElement>) => {
    const node = event.currentTarget;
    if (node instanceof HTMLElement) setAnchor(node.getBoundingClientRect());
  };
  return (
    <>
      {cloneElement(children, {
        onPointerEnter: (event) => {
          children.props.onPointerEnter?.(event);
          show(event);
        },
        onPointerLeave: (event) => {
          children.props.onPointerLeave?.(event);
          setAnchor(null);
        },
        onPointerDown: (event) => {
          children.props.onPointerDown?.(event);
          setAnchor(null);
        },
      })}
      {anchor ? <ShotActionTip text={text} anchor={anchor} wrap /> : null}
    </>
  );
}
