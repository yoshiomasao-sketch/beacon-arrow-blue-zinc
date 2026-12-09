import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { readColorMatches, readPixels, readShapeMatches, readToneMatches } from "@/lib/portfolio/db";
import {
  COLOR_PREVIEW_COUNT,
  COLOR_RESULT_COUNTS,
  COLOR_WEIGHT_DEFAULT,
  acceptColorPreview,
  colorPreviewSlice,
  colorStamp,
  type ColorFeature,
  type ColorRank,
} from "@/lib/portfolio/color-match";
import { rankVisualMatches, shapeStamp, type SearchMode, type ShapeFeature } from "@/lib/portfolio/shape-match";
import { toneStamp, type ToneField } from "@/lib/portfolio/tone-match";
import { loadThumb, peekThumb } from "@/lib/portfolio/thumbs";
import type { ImageMeta, Tag } from "@/lib/portfolio/types";

const PREVIEW_WAIT_MS = 40;

function PreviewThumb({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>(() => peekThumb(id));
  useEffect(() => {
    const cached = peekThumb(id);
    if (cached) {
      setSrc(cached);
      return;
    }
    let live = true;
    void loadThumb(id, (imageId) => readPixels(imageId, "thumb"))
      .then((url) => {
        if (live) setSrc(url);
      })
      .catch(() => {
        if (live) setSrc(null);
      });
    return () => {
      live = false;
    };
  }, [id]);
  return src ? <img src={src} alt="" /> : <span className="color-match-empty" />;
}

export function ColorMatchPanel({
  query,
  pool,
  tags,
  onClose,
  onApply,
}: {
  query: ImageMeta;
  pool: readonly ImageMeta[];
  tags: readonly Tag[];
  onClose: () => void;
  onApply: (ranks: ColorRank[]) => void;
}) {
  const [mode, setMode] = useState<SearchMode>("layout");
  const [useTags, setUseTags] = useState(true);
  const [limit, setLimit] = useState<number>(20);
  const [rows, setRows] = useState<Map<string, { stamp: string; feature: ColorFeature | null; status: "ready" | "failed" }> | null>(null);
  const [shapes, setShapes] = useState<Map<string, { stamp: string; feature: ShapeFeature | null; status: "ready" | "failed" }> | null>(null);
  const [tones, setTones] = useState<Map<string, { stamp: string; feature: ToneField | null; status: "ready" | "failed" }> | null>(null);
  const [preview, setPreview] = useState<ColorRank[] | null>(null);
  const [listedCount, setListedCount] = useState(0);
  const requestRef = useRef(0);
  const liveRef = useRef(true);

  useEffect(() => () => {
    liveRef.current = false;
  }, []);

  useEffect(() => {
    let live = true;
    const pull = () => {
      void Promise.all([readColorMatches(), readShapeMatches(), readToneMatches()])
        .then(([colors, outlines, lights]) => {
          if (!live) return;
          setRows(new Map(colors.map((row) => [row.id, { stamp: row.stamp, feature: row.feature, status: row.status }])));
          setShapes(new Map(outlines.map((row) => [row.id, { stamp: row.stamp, feature: row.feature, status: row.status }])));
          setTones(new Map(lights.map((row) => [row.id, { stamp: row.stamp, feature: row.feature, status: row.status }])));
        })
        .catch(() => {
          if (!live) return;
          setRows(new Map());
          setShapes(new Map());
          setTones(new Map());
        });
    };
    pull();
    const timer = window.setInterval(pull, 1200);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [query.id, pool]);

  const ready = useMemo(() => {
    if (!rows || !shapes || !tones) return null;
    const featureOf = (item: ImageMeta) => {
      const row = rows.get(item.id);
      if (!row || row.status !== "ready" || !row.feature || row.stamp !== colorStamp(item)) return null;
      return row.feature;
    };
    const shapeOf = (item: ImageMeta) => {
      const row = shapes.get(item.id);
      if (!row || row.status !== "ready" || !row.feature || row.stamp !== shapeStamp(item)) return null;
      return row.feature;
    };
    const toneOf = (item: ImageMeta) => {
      const row = tones.get(item.id);
      if (!row || row.status !== "ready" || !row.feature || row.stamp !== toneStamp(item)) return null;
      return row.feature;
    };
    const queryFeature = featureOf(query);
    const queryShape = shapeOf(query);
    const queryTone = toneOf(query);
    const poolReady = pool.flatMap((item) => {
      const color = featureOf(item);
      if (!color) return [];
      return [{ id: item.id, color, shape: shapeOf(item), tone: toneOf(item), tagIds: item.tagIds, width: item.width, height: item.height }];
    });
    const pending = pool.filter((item) => item.mime.startsWith("image/") && !featureOf(item)).length;
    return { queryFeature, queryShape, queryTone, poolReady, pending };
  }, [rows, shapes, tones, query, pool]);

  useEffect(() => {
    const request = ++requestRef.current;
    const handle = window.setTimeout(() => {
      if (!acceptColorPreview(request, requestRef.current)) return;
      if (!ready?.queryFeature) {
        setPreview([]);
        setListedCount(0);
        return;
      }
      const ranked = rankVisualMatches(query.id, ready.queryFeature, ready.queryShape, ready.poolReady, COLOR_WEIGHT_DEFAULT, limit, ready.queryTone, mode, useTags, query.tagIds, { width: query.width, height: query.height });
      if (!acceptColorPreview(request, requestRef.current)) return;
      setPreview(colorPreviewSlice(ranked, COLOR_PREVIEW_COUNT));
      setListedCount(limit <= 0 ? ranked.length : Math.min(Math.floor(limit), ranked.length));
    }, PREVIEW_WAIT_MS);
    return () => window.clearTimeout(handle);
  }, [ready, limit, query.id, query.tagIds, query.width, query.height, mode, useTags]);

  const names = useMemo(() => new Map(pool.map((item) => [item.id, item.name])), [pool]);
  const queryTags = useMemo(() => tags.filter((tag) => query.tagIds.includes(tag.id)), [tags, query.tagIds]);
  const apply = () => {
    const queryFeature = ready?.queryFeature;
    if (!ready || !queryFeature) return;
    const ranked = rankVisualMatches(query.id, queryFeature, ready.queryShape, ready.poolReady, COLOR_WEIGHT_DEFAULT, limit, ready.queryTone, mode, useTags, query.tagIds, { width: query.width, height: query.height });
    if (liveRef.current) onApply(ranked);
  };

  return createPortal(
    <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="canvas-flip-dialog color-match-dialog" role="dialog" aria-modal="true" aria-labelledby="color-match-title" onPointerDown={(event) => event.stopPropagation()}>
        <div className="color-match-body">
        <p id="color-match-title">似ている画像を探す</p>
        <p className="color-match-query">基準：{query.name}</p>
        <div className="color-match-mode" role="group" aria-label="検索の傾向">
          <button type="button" aria-pressed={mode === "layout"} className={mode === "layout" ? "is-on" : undefined} onClick={() => setMode("layout")}>構図優先</button>
          <button type="button" aria-pressed={mode === "color"} className={mode === "color" ? "is-on" : undefined} onClick={() => setMode("color")}>色優先</button>
        </div>
        <label className="color-match-tags">
          <input type="checkbox" checked={useTags} onChange={(event) => setUseTags(event.target.checked)} />
          タグの一致を検索に反映する
        </label>
        {useTags ? (
          <div className="color-match-tagline" aria-label="基準画像のタグ">
            {queryTags.length === 0 ? <span className="color-match-tag-empty">タグなし</span> : queryTags.map((tag) => (
              <span key={tag.id} className="shot-tag" style={{ background: tag.color }}>{tag.name}</span>
            ))}
          </div>
        ) : null}
        <div className="color-match-tools">
          <label>
            件数
            <select value={String(limit)} onChange={(event) => setLimit(Number(event.target.value))}>
              {COLOR_RESULT_COUNTS.map((count) => (
                <option key={count} value={count}>
                  {count === 0 ? "全件" : `${count}枚`}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => { setMode("layout"); setUseTags(true); }}>
            初期値に戻す
          </button>
        </div>
        <p className="color-match-note">
          {!ready ? "特徴を読み込んでいます。" : !ready.queryFeature ? "この画像はまだ解析できていません。少し待つと検索できます。" : `プレビュー ${preview?.length ?? 0}枚　一覧にすると ${listedCount}枚`}
          {ready && ready.pending > 0 ? `　未解析 ${ready.pending}枚は除きます。` : ""}
        </p>
        {preview && preview.length > 0 ? (
          <ul className="color-match-preview">
            {preview.map((hit) => (
              <li key={hit.id}>
                <PreviewThumb id={hit.id} />
                <span>{names.get(hit.id) ?? ""}</span>
                <span className="color-match-score">{Math.round(hit.score * 100)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        </div>
        <div className="canvas-flip-actions">
          <button type="button" onClick={onClose}>
            キャンセル
          </button>
          <button type="button" className="is-run" disabled={!ready?.queryFeature} onClick={apply}>
            一覧に表示
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
