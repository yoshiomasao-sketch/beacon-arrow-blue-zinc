import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DotFilter } from "@/components/portfolio/dot-filter";
import { FlowSaver } from "@/components/portfolio/flow-saver";
import { Button } from "@/components/ui/button";
import { readPixels } from "@/lib/portfolio/db";
import { activeDot, dotView } from "@/lib/portfolio/dot-filter";
import { dotRecipe, recipeKey, type DotRecipe } from "@/lib/portfolio/dot-recipe";
import { flowRowOrders, type FlowRows } from "@/lib/portfolio/flow-saver";
import {
  advanceDeck,
  clampPickCount,
  clampSlideSeconds,
  layoutRandomPick,
  pickImagePlacement,
  pickRandomIndexes,
  slideshowCandidates,
  startDeck,
  type PickCount,
  type PickFrame,
  type SlideshowCursor,
  type SlideshowOrder,
} from "@/lib/portfolio/slideshow";
import { isSmallPixelArt } from "@/lib/portfolio/sprite-sheet";
import { dockedSlideshowKeyAction, type DockedKeyPlace } from "@/lib/portfolio/canvas-shell";
import { notify } from "@/lib/portfolio/store";
import type { ImageMeta } from "@/lib/portfolio/types";

const EMPTY_NOTE = "表示中の画像がないため、スライドショーを開始できません。";

type SlideshowMode = "slides" | "pick" | "flow";

const VIEW_MODES: { id: SlideshowMode; label: string }[] = [
  { id: "slides", label: "通常のスライドショー" },
  { id: "pick", label: "ランダムピック" },
  { id: "flow", label: "連続流動型" },
];

type SlidePlay = {
  kind: "slides";
  items: ImageMeta[];
  order: SlideshowOrder;
  seconds: number;
  showClock: boolean;
  zoom: boolean;
};

type FlowPlay = {
  kind: "flow";
  items: ImageMeta[];
  rows: FlowRows;
  orders: number[][];
};

type PickPlay = {
  kind: "pick";
  pool: ImageMeta[];
  count: PickCount;
};

export function Slideshow({
  open,
  items,
  onOpenChange,
  container = null,
  dock = false,
  anchor = null,
  onPlay,
}: {
  open: boolean;
  items: ImageMeta[];
  onOpenChange: (open: boolean) => void;
  container?: HTMLElement | null;
  dock?: boolean;
  anchor?: HTMLElement | null;
  onPlay?: () => void;
}) {
  const [order, setOrder] = useState<SlideshowOrder>("sequence");
  const [mode, setMode] = useState<SlideshowMode>("slides");
  const [seconds, setSeconds] = useState(5);
  const [showClock, setShowClock] = useState(false);
  const [zoom, setZoom] = useState(true);
  const [pickCount, setPickCount] = useState<PickCount>(3);
  const [flowRows, setFlowRows] = useState<FlowRows>(3);
  const [play, setPlay] = useState<SlidePlay | FlowPlay | PickPlay | null>(null);

  useEffect(() => {
    if (open) return;
    setPlay(null);
    setOrder("sequence");
    setMode("slides");
    setSeconds(5);
    setShowClock(false);
    setZoom(true);
    setPickCount(3);
    setFlowRows(3);
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  if (dock && !container) return null;
  const host = dock && container ? container : document.body;

  if (play) {
    if (play.kind === "flow") {
      return createPortal(
        <SlideshowFrame docked={dock} mode={`flow-${play.rows}`} onClose={() => onOpenChange(false)}>
          <FlowSaver items={play.items} rows={play.rows} orders={play.orders} />
        </SlideshowFrame>,
        host,
      );
    }
    if (play.kind === "pick") {
      return createPortal(
        <SlideshowFrame docked={dock} mode="pick" closeOnClick={false} onClose={() => onOpenChange(false)}>
          <RandomPick pool={play.pool} count={play.count} onClose={() => onOpenChange(false)} />
        </SlideshowFrame>,
        host,
      );
    }
    return createPortal(
      <SlideshowPlayer
        items={play.items}
        order={play.order}
        seconds={play.seconds}
        showClock={play.showClock}
        zoom={play.zoom}
        docked={dock}
        onClose={() => onOpenChange(false)}
      />,
      host,
    );
  }

  const start = () => {
    const list = slideshowCandidates(items).slice();
    if (list.length === 0) {
      notify(EMPTY_NOTE);
      onOpenChange(false);
      return;
    }
    if (mode === "slides") {
      onPlay?.();
      setPlay({ kind: "slides", items: list, order, seconds: clampSlideSeconds(seconds), showClock, zoom });
      return;
    }
    if (mode === "pick") {
      onPlay?.();
      setPlay({ kind: "pick", pool: list, count: pickCount });
      return;
    }
    onPlay?.();
    setPlay({ kind: "flow", items: list, rows: flowRows, orders: flowRowOrders(list.length, flowRows) });
  };

  return createPortal(
    <SlideshowSetup
      anchor={anchor}
      order={order}
      mode={mode}
      seconds={seconds}
      showClock={showClock}
      zoom={zoom}
      pickCount={pickCount}
      flowRows={flowRows}
      onOrder={setOrder}
      onMode={setMode}
      onSeconds={setSeconds}
      onShowClock={setShowClock}
      onZoom={setZoom}
      onPickCount={setPickCount}
      onFlowRows={setFlowRows}
      onClose={() => onOpenChange(false)}
      onStart={start}
    />,
    host,
  );
}

function SlideshowSetup({
  anchor,
  order,
  mode,
  seconds,
  showClock,
  zoom,
  pickCount,
  flowRows,
  onOrder,
  onMode,
  onSeconds,
  onShowClock,
  onZoom,
  onPickCount,
  onFlowRows,
  onClose,
  onStart,
}: {
  anchor: HTMLElement | null;
  order: SlideshowOrder;
  mode: SlideshowMode;
  seconds: number;
  showClock: boolean;
  zoom: boolean;
  pickCount: PickCount;
  flowRows: FlowRows;
  onOrder: (order: SlideshowOrder) => void;
  onMode: (mode: SlideshowMode) => void;
  onSeconds: (seconds: number) => void;
  onShowClock: (shown: boolean) => void;
  onZoom: (zoom: boolean) => void;
  onPickCount: (count: PickCount) => void;
  onFlowRows: (rows: FlowRows) => void;
  onClose: () => void;
  onStart: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const secondsRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [secondsOpen, setSecondsOpen] = useState(false);
  const [menuMax, setMenuMax] = useState(240);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      const node = cardRef.current;
      if (!node) return;
      const box = node.getBoundingClientRect();
      const rect = anchor?.getBoundingClientRect();
      const margin = 8;
      const gap = 4;
      let top = rect ? rect.bottom + gap : Math.max(margin, (window.innerHeight - box.height) / 2);
      let left = rect ? rect.left : Math.max(margin, (window.innerWidth - box.width) / 2);
      if (left + box.width > window.innerWidth - margin) left = window.innerWidth - margin - box.width;
      if (left < margin) left = margin;
      if (top + box.height > window.innerHeight - margin) top = Math.max(margin, window.innerHeight - margin - box.height);
      if (top < margin) top = margin;
      setPos((current) => (current && current.top === top && current.left === left ? current : { top, left }));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor, mode]);

  useLayoutEffect(() => {
    if (!secondsOpen) return;
    const menu = menuRef.current;
    if (!menu) return;
    const top = menu.getBoundingClientRect().top;
    setMenuMax(Math.max(40, window.innerHeight - top - 8));
    const chosen = menu.querySelector("[aria-selected='true']");
    if (!(chosen instanceof HTMLElement)) return;
    const start = chosen.offsetTop;
    const end = start + chosen.offsetHeight;
    if (start < menu.scrollTop) menu.scrollTop = start;
    else if (end > menu.scrollTop + menu.clientHeight) menu.scrollTop = end - menu.clientHeight;
  }, [secondsOpen, pos]);

  return (
    <div className="slideshow-setup is-anchored" onClick={onClose}>
      <div
        ref={cardRef}
        className="slideshow-setup-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="slideshow-title"
        style={pos ? { top: pos.top, left: pos.left } : { top: -9999, left: 0 }}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => {
          event.stopPropagation();
          const target = event.target;
          if (target instanceof Node && secondsRef.current?.contains(target)) return;
          setSecondsOpen(false);
        }}
      >
        <div>
          <h2 id="slideshow-title" className="m-0 text-base font-medium">
            スライドショー
          </h2>
          <p className="m-0 mt-1 text-sm text-ink-muted">いま一覧に出ている画像を再生します。</p>
        </div>
        <div>
          <p className="m-0 text-sm">表示方式</p>
          <div className="slideshow-choices is-modes" role="group" aria-label="表示方式">
            {VIEW_MODES.map((entry) => (
              <Button key={String(entry.id)} variant={mode === entry.id ? "primary" : "quiet"} aria-pressed={mode === entry.id} onClick={() => onMode(entry.id)}>
                {entry.label}
              </Button>
            ))}
          </div>
        </div>
        {mode === "pick" ? (
          <label className="text-sm">
            ピックする枚数
            <select aria-label="ピックする枚数" value={pickCount} onChange={(event) => onPickCount(clampPickCount(Number(event.target.value)))}>
              {[1, 2, 3, 4, 5].map((count) => (
                <option key={count} value={count}>
                  {count}枚
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {mode === "flow" ? (
          <label className="text-sm">
            段数
            <select
              aria-label="連続流動型の段数"
              value={flowRows}
              onChange={(event) => onFlowRows(event.target.value === "1" ? 1 : event.target.value === "2" ? 2 : 3)}
            >
              <option value={1}>1段</option>
              <option value={2}>2段</option>
              <option value={3}>3段</option>
            </select>
          </label>
        ) : null}
        {mode === "slides" ? (
          <>
        <div>
          <p className="m-0 text-sm">画像の順番</p>
          <div className="slideshow-choices" role="group" aria-label="画像の順番">
            <Button variant={order === "sequence" ? "primary" : "quiet"} aria-pressed={order === "sequence"} onClick={() => onOrder("sequence")}>
              順番どおり
            </Button>
            <Button variant={order === "random" ? "primary" : "quiet"} aria-pressed={order === "random"} onClick={() => onOrder("random")}>
              ランダム
            </Button>
          </div>
        </div>
        <div className="text-sm">
          切り替え間隔
          <div className="slideshow-seconds" ref={secondsRef}>
            <button
              type="button"
              aria-label="切り替え間隔"
              aria-haspopup="listbox"
              aria-expanded={secondsOpen}
              onClick={() => {
                setSecondsOpen((open) => {
                  if (open) return false;
                  const rect = secondsRef.current?.getBoundingClientRect();
                  if (rect) setMenuMax(Math.max(40, window.innerHeight - rect.bottom - 10));
                  return true;
                });
              }}
            >
              {seconds}秒
            </button>
            {secondsOpen ? (
              <div ref={menuRef} className="slideshow-seconds-menu" role="listbox" aria-label="切り替え間隔" style={{ maxHeight: menuMax }}>
                {Array.from({ length: 60 }, (_, index) => index + 1).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="option"
                    aria-selected={value === seconds}
                    onClick={() => {
                      onSeconds(clampSlideSeconds(value));
                      setSecondsOpen(false);
                    }}
                  >
                    {value}秒
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <label className="slideshow-clock-option">
          <input type="checkbox" checked={zoom} onChange={(event) => onZoom(event.target.checked)} />
          ゆっくり拡大する
        </label>
        <label className="slideshow-clock-option">
          <input type="checkbox" checked={showClock} onChange={(event) => onShowClock(event.target.checked)} />
          切り替えまでの秒数を表示
        </label>
          </>
        ) : null}
        <div className="slideshow-actions">
          <Button variant="quiet" onClick={onClose}>
            キャンセル
          </Button>
          <Button onClick={onStart}>開始</Button>
        </div>
      </div>
    </div>
  );
}

function dockedKeyPlace(target: EventTarget | null): DockedKeyPlace {
  if (!(target instanceof Node)) return "other";
  if (document.querySelector(".gallery-viewer-host")?.contains(target)) return "viewer";
  if (document.querySelector(".library-head")?.contains(target)) return "menu";
  if (document.querySelector(".canvas-pane")?.contains(target)) return "canvas";
  if (target === document.body || target === document.documentElement) return "page";
  return "other";
}

function SlideshowFrame({
  docked,
  mode,
  onClose,
  closeOnClick = true,
  children,
}: {
  docked: boolean;
  mode: string;
  onClose: () => void;
  closeOnClick?: boolean;
  children: ReactNode;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dockedRef = useRef(docked);
  dockedRef.current = docked;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (dockedRef.current) {
        const action = dockedSlideshowKeyAction(dockedKeyPlace(event.target), event.key);
        if (action === "pass") return;
        event.preventDefault();
        event.stopPropagation();
        if (action === "close") onCloseRef.current();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    if (docked) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [docked]);

  return (
    <div
      className="slideshow-stage"
      data-slideshow-mode={mode}
      role="button"
      tabIndex={0}
      aria-label="スライドショーを終了"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (!closeOnClick) return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      {children}
    </div>
  );
}

type SlideLayer = { token: number; url: string; on: boolean; cols: number | null; colors: number | null; animated: boolean; recipe: DotRecipe | null; recipeKey: string };

function SlidePhoto({ url, cols, colors, animated, recipe, recipeKey: paintKey }: { url: string; cols: number | null; colors: number | null; animated: boolean; recipe: DotRecipe | null; recipeKey: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const active = cols != null || colors != null || (recipe != null && paintKey !== "");
  return (
    <>
      <img ref={ref} src={url} alt="" draggable={false} className={active ? "is-dot-hidden" : undefined} />
      {active ? <DotFilter sourceRef={ref} cols={cols} colors={colors} live={animated} fit="contain" recipe={recipe} recipeKey={paintKey} sourceKey={`${url}:${cols ?? 0}:${colors ?? 0}:${paintKey}`} /> : null}
    </>
  );
}

function SlideshowPlayer({
  items,
  order,
  seconds,
  showClock,
  zoom,
  docked = false,
  onClose,
}: {
  items: ImageMeta[];
  order: SlideshowOrder;
  seconds: number;
  showClock: boolean;
  zoom: boolean;
  docked?: boolean;
  onClose: () => void;
}) {
  const [layers, setLayers] = useState<SlideLayer[]>([]);
  const [remaining, setRemaining] = useState(seconds);
  const tokenRef = useRef(0);
  const endsAtRef = useRef(0);
  const showClockRef = useRef(showClock);
  showClockRef.current = showClock;

  useEffect(() => {
    let alive = true;
    const urls = new Map<string, string>();
    let timer = 0;
    let reveal = 0;
    let failures = 0;
    let cursor: SlideshowCursor = startDeck(items.length, order);
    let pending: SlideshowCursor | null = null;

    const urlFor = async (id: string) => {
      const cached = urls.get(id);
      if (cached) return cached;
      const blob = await readPixels(id, "original");
      if (!blob || !alive) return null;
      const url = URL.createObjectURL(blob);
      urls.set(id, url);
      return url;
    };

    const warm = (index: number | undefined) => {
      const item = index === undefined ? undefined : items[index];
      if (!item) return;
      void urlFor(item.id).then((url) => {
        if (url && alive) void decodeImage(url).catch(() => undefined);
      });
    };

    const show = async (index: number) => {
      if (!alive) return;
      const item = items[index];
      if (!item) return;
      const url = await urlFor(item.id);
      if (!alive) return;
      if (!url) {
        failures += 1;
        if (failures > items.length) return;
        pending = null;
        cursor = advanceDeck(cursor, items.length, order);
        void show(cursor.deck[cursor.at] ?? index);
        return;
      }
      try {
        await decodeImage(url);
      } catch {
        /* A failed decode still tries the blob URL. */
      }
      if (!alive) return;
      failures = 0;
      const token = tokenRef.current + 1;
      tokenRef.current = token;
      const paint = activeDot(item.mime.startsWith("image/") ? item.dot : null);
      const view = dotView(item.mime.startsWith("image/") ? item.dot : null);
      const recipe = view.show ? dotRecipe(item.dot) : null;
      const paintKey = recipe ? recipeKey(recipe) : "";
      setLayers((current) => [...current.map((layer) => ({ ...layer, on: false })), { token, url, on: false, cols: paint.cols, colors: paint.colors, animated: item.animated, recipe, recipeKey: paintKey }].slice(-2));
      reveal = window.requestAnimationFrame(() => {
        reveal = window.requestAnimationFrame(() => {
          if (!alive) return;
          setLayers((current) => current.map((layer) => (layer.token === token ? { ...layer, on: true } : layer)));
        });
      });
      pending = advanceDeck(cursor, items.length, order);
      warm(pending.deck[pending.at]);
      const endsAt = performance.now() + seconds * 1000;
      endsAtRef.current = endsAt;
      if (showClockRef.current) setRemaining(seconds);
      timer = window.setTimeout(() => {
        if (!alive || !pending) return;
        cursor = pending;
        pending = null;
        void show(cursor.deck[cursor.at] ?? 0);
      }, endsAt - performance.now());
    };

    void show(cursor.deck[cursor.at] ?? 0);

    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(reveal);
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, [items, order, seconds]);

  useEffect(() => {
    if (!showClock) return;
    const tick = () => {
      const endsAt = endsAtRef.current;
      if (endsAt <= 0) return;
      const next = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000));
      setRemaining((current) => (current === next ? current : next));
    };
    tick();
    const clock = window.setInterval(tick, 200);
    return () => {
      window.clearInterval(clock);
      endsAtRef.current = 0;
    };
  }, [showClock]);

  return (
    <SlideshowFrame docked={docked} mode="slides" onClose={onClose}>
      {layers.map((layer) => (
        <div
          key={layer.token}
          className={layer.on ? "slideshow-photo is-on" : "slideshow-photo"}
          data-zoom={zoom ? "on" : "off"}
          style={{ ["--slide-ms" as string]: `${seconds * 1000}ms` }}
        >
          <SlidePhoto url={layer.url} cols={layer.cols} colors={layer.colors} animated={layer.animated} recipe={layer.recipe} recipeKey={layer.recipeKey} />
        </div>
      ))}
      {showClock ? (
        <p className="slideshow-remaining" aria-live="polite">
          {remaining} 秒
        </p>
      ) : null}
    </SlideshowFrame>
  );
}

function decodeImage(url: string): Promise<void> {
  const image = new Image();
  image.decoding = "async";
  const ready = new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("load"));
  });
  image.src = url;
  if (typeof image.decode === "function") return image.decode().catch(() => ready);
  return ready;
}

function samplePick(pool: readonly ImageMeta[], count: PickCount): ImageMeta[] {
  return pickRandomIndexes(pool.length, count).flatMap((index) => {
    const item = pool[index];
    return item ? [item] : [];
  });
}

function RandomPick({ pool, count: startCount, onClose }: { pool: ImageMeta[]; count: PickCount; onClose: () => void }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const bitmapsRef = useRef<ImageBitmap[]>([]);
  const crispRef = useRef<boolean[]>([]);
  const framesRef = useRef<PickFrame[]>([]);
  const copying = useRef(false);
  const onCloseRef = useRef(onClose);
  const countRef = useRef<HTMLDivElement>(null);
  onCloseRef.current = onClose;
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [photos, setPhotos] = useState<{ url: string; aspect: number; width: number; height: number; pixel: boolean }[]>([]);
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState<PickCount>(startCount);
  const [shown, setShown] = useState<ImageMeta[]>(() => samplePick(pool, startCount));
  const [countOpen, setCountOpen] = useState(false);

  useLayoutEffect(() => {
    const node = areaRef.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setBox((current) => (current.width === rect.width && current.height === rect.height ? current : { width: rect.width, height: rect.height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!countOpen) return;
    const close = (event: PointerEvent) => {
      const node = countRef.current;
      if (node && event.target instanceof Node && node.contains(event.target)) return;
      setCountOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [countOpen]);

  useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    const bitmaps: ImageBitmap[] = [];
    const crisp: boolean[] = [];
    const release = () => {
      for (const bitmap of bitmaps) bitmap.close();
      bitmaps.length = 0;
      crisp.length = 0;
      for (const url of urls) URL.revokeObjectURL(url);
      urls.length = 0;
      bitmapsRef.current = [];
      crispRef.current = [];
    };
    setReady(false);
    void (async () => {
      const loaded: { url: string; aspect: number; width: number; height: number; pixel: boolean }[] = [];
      for (const item of shown) {
        const blob = await readPixels(item.id, "original");
        if (!alive) return;
        if (!blob) continue;
        let bitmap: ImageBitmap;
        try {
          bitmap = await createImageBitmap(blob);
        } catch {
          continue;
        }
        if (!alive) {
          bitmap.close();
          return;
        }
        const url = URL.createObjectURL(blob);
        urls.push(url);
        bitmaps.push(bitmap);
        const pixel = isSmallPixelArt(bitmap.width, bitmap.height);
        crisp.push(pixel);
        const aspect = bitmap.width > 0 && bitmap.height > 0 ? bitmap.width / bitmap.height : 1;
        loaded.push({ url, aspect, width: bitmap.width, height: bitmap.height, pixel });
        await decodeImage(url).catch(() => undefined);
        if (!alive) return;
      }
      if (!alive) return;
      bitmapsRef.current = bitmaps;
      crispRef.current = crisp;
      if (loaded.length === 0) {
        notify("画像を表示できませんでした。");
        onCloseRef.current();
        return;
      }
      setPhotos(loaded);
      setReady(true);
    })();
    return () => {
      alive = false;
      release();
    };
  }, [shown]);

  const frames = layoutRandomPick(
    photos.map((photo) => photo.aspect),
    box,
    4,
  );
  framesRef.current = frames;

  const copyStrip = () => {
    if (copying.current) return;
    const clip = navigator.clipboard;
    if (!clip || typeof clip.write !== "function" || typeof ClipboardItem === "undefined") {
      notify("この環境では画像をクリップボードにコピーできません。");
      return;
    }
    const bitmaps = bitmapsRef.current;
    const current = framesRef.current;
    if (!ready || bitmaps.length === 0 || current.length !== bitmaps.length) {
      notify("画像の読み込みが終わるまでコピーできません。");
      return;
    }
    copying.current = true;
    const pending = renderPickPng(bitmaps, current, crispRef.current);
    void clip
      .write([new ClipboardItem({ "image/png": pending as unknown as Blob })])
      .then(() => notify("ランダムピックをコピーしました。"))
      .catch(() => notify("クリップボードへのコピーに失敗しました。"))
      .finally(() => {
        copying.current = false;
      });
  };

  const retry = () => {
    const next = samplePick(pool, count);
    if (next.length === 0) {
      notify(EMPTY_NOTE);
      return;
    }
    setCountOpen(false);
    setReady(false);
    setPhotos([]);
    setShown(next);
  };

  return (
    <div className="random-pick">
      <div
        ref={areaRef}
        className="random-pick-view"
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          onClose();
        }}
      >
        {photos.map((photo, index) => {
          const frame = frames[index];
          if (!frame) return null;
          const placed = pickImagePlacement(frame, photo.width, photo.height, photo.pixel);
          return (
            <button
              key={photo.url}
              type="button"
              className="random-pick-photo"
              style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
              aria-label="ランダムピックを終了"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onClose();
              }}
            >
              <img
                src={photo.url}
                alt=""
                draggable={false}
                className={photo.pixel ? "is-pixel" : undefined}
                style={photo.pixel ? { left: placed.x, top: placed.y, width: placed.width, height: placed.height } : undefined}
              />
            </button>
          );
        })}
      </div>
      <div
        className="random-pick-bar"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" disabled={!ready} onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          copyStrip();
        }}>
          コピー
        </button>
        <div className="random-pick-split" ref={countRef}>
          <button type="button" onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            retry();
          }}>
            リトライ
          </button>
          <div className="random-pick-count">
            <button
              type="button"
              aria-label="抽選枚数"
              aria-haspopup="listbox"
              aria-expanded={countOpen}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setCountOpen((open) => !open);
              }}
            >
              {count}枚
            </button>
            {countOpen ? (
              <div className="random-pick-count-menu" role="listbox" aria-label="抽選枚数">
                {([1, 2, 3, 4, 5] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="option"
                    aria-selected={value === count}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setCount(value);
                      setCountOpen(false);
                    }}
                  >
                    {value}枚
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <button type="button" onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}>
          終了
        </button>
      </div>
    </div>
  );
}

async function renderPickPng(bitmaps: readonly ImageBitmap[], frames: readonly PickFrame[], crisp: readonly boolean[]): Promise<Blob> {
  const minX = Math.min(...frames.map((frame) => frame.x));
  const minY = Math.min(...frames.map((frame) => frame.y));
  const maxX = Math.max(...frames.map((frame) => frame.x + frame.width));
  const maxY = Math.max(...frames.map((frame) => frame.y + frame.height));
  const span = Math.max(1, maxX - minX, maxY - minY);
  const scale = Math.min(3, 4096 / span);
  const width = Math.max(1, Math.round((maxX - minX) * scale));
  const height = Math.max(1, Math.round((maxY - minY) * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) throw new Error("canvas");
  context.clearRect(0, 0, width, height);
  bitmaps.forEach((bitmap, index) => {
    const frame = frames[index];
    if (!frame) return;
    const pixel = crisp[index] === true;
    const placed = pickImagePlacement(frame, bitmap.width, bitmap.height, pixel);
    context.imageSmoothingEnabled = !pixel;
    context.drawImage(
      bitmap,
      (frame.x - minX + placed.x) * scale,
      (frame.y - minY + placed.y) * scale,
      placed.width * scale,
      placed.height * scale,
    );
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((next) => resolve(next), "image/png"));
  if (!blob) throw new Error("png");
  return blob;
}
