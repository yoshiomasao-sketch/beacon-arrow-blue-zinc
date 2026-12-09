import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { readPixels, readShapeMatch } from "@/lib/portfolio/db";
import { chamferMask, chamferScore, experimentShapeScore } from "@/lib/portfolio/chamfer-match";
import { shapeToneScore, toneField, toneScores, type ToneField } from "@/lib/portfolio/tone-match";
import { loadThumb, peekThumb, pinThumb } from "@/lib/portfolio/thumbs";
import { shapeDistance, shapeScore } from "@/lib/portfolio/shape-match";
import { fineState, layoutScores, savedShape, verifyRanks, visibleWindow, type FineState } from "@/lib/portfolio/shape-verify";
import type { ImageMeta } from "@/lib/portfolio/types";

type SortKey = "mixed" | "standard" | "coarse" | "fine" | "delta" | "shape" | "chamfer" | "experiment" | "expDelta" | "tone8" | "tone16" | "toneDir" | "tone" | "toneMix" | "toneDelta";
type Step = "query" | "targets" | "results";

type VerifyResult = {
  id: string;
  name: string;
  fine: FineState;
  standard: number | null;
  coarse: number | null;
  fineScore: number | null;
  mixed: number | null;
  standardRank: number | null;
  mixedRank: number | null;
  delta: number | null;
  shape: number | null;
  chamfer: number | null;
  experiment: number | null;
  shapeRank: number | null;
  expRank: number | null;
  expDelta: number | null;
  tone8: number | null;
  tone16: number | null;
  toneDir: number | null;
  tone: number | null;
  toneMix: number | null;
  toneRank: number | null;
  toneDelta: number | null;
  toneMap: ToneField | null;
};

const FINE_LABEL: Record<FineState, string> = { ready: "使用可能", skipped: "対象外", pending: "未解析", failed: "解析失敗" };
const CARD_ROW = 128;
const RESULT_ROW = 64;

function points(score: number | null): string {
  return score == null ? "—" : String(Math.round(score * 100));
}

function hundred(score: number | null): string {
  return score == null ? "—" : String(Math.round(score));
}

async function thumbStudy(id: string) {
  const blob = await readPixels(id, "thumb");
  if (!blob || typeof createImageBitmap !== "function") return null;
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0);
    const view = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    return { mask: chamferMask(view.data, bitmap.width, bitmap.height), tone: toneField(view.data, bitmap.width, bitmap.height) };
  } finally {
    bitmap.close();
  }
}

function ToneCanvas({ values, size }: { values: number[]; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const image = ctx.createImageData(size, size);
    for (let index = 0; index < size * size; index += 1) {
      const value = values[index] ?? NaN;
      const tone = Number.isFinite(value) ? Math.max(0, Math.min(255, Math.round(value))) : 0;
      const alpha = Number.isFinite(value) ? 255 : 0;
      const offset = index * 4;
      image.data[offset] = tone;
      image.data[offset + 1] = tone;
      image.data[offset + 2] = tone;
      image.data[offset + 3] = alpha;
    }
    ctx.putImageData(image, 0, 0);
  }, [values, size]);
  return <canvas ref={ref} width={size} height={size} className="tone-map" />;
}

function LazyThumb({ id }: { id: string }) {
  const cached = peekThumb(id);
  const [url, setUrl] = useState<string | null>(cached);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const known = peekThumb(id);
    if (known) {
      setUrl(known);
      setFailed(false);
      return;
    }
    let live = true;
    const release = pinThumb(id);
    void loadThumb(id, (imageId) => readPixels(imageId, "thumb")).then((next) => {
      if (!live) return;
      setUrl(next);
      setFailed(false);
    }).catch(() => {
      if (live) setFailed(true);
    });
    return () => {
      live = false;
      release();
    };
  }, [id]);
  if (failed) return <span className="shape-verify-miss">表示できません</span>;
  if (!url) return <span className="shape-verify-miss">読み込み中</span>;
  return <img src={url} alt="" />;
}

function useWindow(count: number, scrollRef: { current: HTMLDivElement | null }, rowHeight: number, columns: number | "auto") {
  const [box, setBox] = useState({ start: 0, end: Math.min(count, 24), cols: columns === "auto" ? 4 : columns });
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const cols = columns === "auto" ? Math.max(1, Math.floor(el.clientWidth / 116)) : columns;
      const next = visibleWindow(count, cols, el.scrollTop, el.clientHeight || rowHeight * 3, rowHeight);
      setBox({ ...next, cols });
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      watcher.disconnect();
    };
  }, [count, columns, rowHeight, scrollRef]);
  return box;
}

function WindowGrid({ count, scrollRef, rowHeight, columns, children }: { count: number; scrollRef: { current: HTMLDivElement | null }; rowHeight: number; columns: number | "auto"; children: (box: { start: number; end: number; cols: number }) => ReactNode }) {
  const box = useWindow(count, scrollRef, rowHeight, columns);
  const startRow = Math.floor(box.start / box.cols);
  const shownRows = Math.ceil((box.end - box.start) / box.cols);
  const totalRows = Math.ceil(count / box.cols);
  return <div style={{ paddingTop: startRow * rowHeight, paddingBottom: Math.max(0, totalRows - startRow - shownRows) * rowHeight }}>{children(box)}</div>;
}

function blankResult(item: ImageMeta, fine: FineState): VerifyResult {
  return { id: item.id, name: item.name, fine, standard: null, coarse: null, fineScore: null, mixed: null, standardRank: null, mixedRank: null, delta: null, shape: null, chamfer: null, experiment: null, shapeRank: null, expRank: null, expDelta: null, tone8: null, tone16: null, toneDir: null, tone: null, toneMix: null, toneRank: null, toneDelta: null, toneMap: null };
}

export function ShapeVerifyPanel({ open, items, onClose }: { open: boolean; items: readonly ImageMeta[]; onClose: () => void }) {
  const images = useMemo(() => items.filter((item) => item.mime.startsWith("image/")), [items]);
  const [step, setStep] = useState<Step>("query");
  const [queryId, setQueryId] = useState<string | null>(null);
  const [queryRow, setQueryRow] = useState<Awaited<ReturnType<typeof readShapeMatch>> | undefined>(undefined);
  const [picked, setPicked] = useState<string[]>([]);
  const [nameQuery, setNameQuery] = useState("");
  const [pickedOnly, setPickedOnly] = useState(false);
  const [results, setResults] = useState<VerifyResult[] | null>(null);
  const [queryTone, setQueryTone] = useState<ToneField | null>(null);
  const [toneId, setToneId] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("delta");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const runRef = useRef(0);
  useEffect(() => {
    if (!queryId) {
      setQueryRow(undefined);
      return;
    }
    let live = true;
    setQueryRow(undefined);
    void readShapeMatch(queryId).then((row) => {
      if (live) setQueryRow(row);
    }).catch(() => {
      if (live) setQueryRow(null);
    });
    return () => {
      live = false;
    };
  }, [queryId]);
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [step, nameQuery, pickedOnly]);
  const query = images.find((item) => item.id === queryId) ?? null;
  const queryShape = query && queryRow !== undefined ? savedShape(query, queryRow) : null;
  const queryFine = query && queryRow !== undefined ? fineState(query, queryRow) : null;
  const needle = nameQuery.trim().toLowerCase();
  const selectable = images.filter((item) => item.id !== queryId && (!needle || item.name.toLowerCase().includes(needle)));
  const listed = images.filter((item) => {
    if (step !== "query" && item.id === queryId) return false;
    if (needle && !item.name.toLowerCase().includes(needle)) return false;
    if (step === "targets" && pickedOnly && !picked.includes(item.id)) return false;
    return true;
  });
  const toggle = (id: string) => {
    if (id === queryId) return;
    setPicked((current) => current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]);
  };
  const stop = () => {
    runRef.current += 1;
    setProgress(null);
    setStep("targets");
  };
  const run = () => {
    if (!query || !queryShape) return;
    const token = ++runRef.current;
    const targets = images.filter((item) => item.id !== query.id && picked.includes(item.id));
    setStep("results");
    setProgress({ done: 0, total: targets.length });
    setResults(null);
    const next: VerifyResult[] = [];
    const finish = () => {
      if (runRef.current !== token) return;
      const ranks = verifyRanks(next.flatMap((row) => row.standard == null || row.mixed == null ? [] : [{ id: row.id, standard: row.standard, mixed: row.mixed }]));
      const shapeRanks = verifyRanks(next.flatMap((row) => row.shape == null || row.experiment == null ? [] : [{ id: row.id, standard: row.shape, mixed: row.experiment }]));
      const toneRanks = verifyRanks(next.flatMap((row) => row.shape == null || row.toneMix == null ? [] : [{ id: row.id, standard: row.shape, mixed: row.toneMix }]));
      const byId = new Map(ranks.map((row) => [row.id, row]));
      const byShape = new Map(shapeRanks.map((row) => [row.id, row]));
      const byTone = new Map(toneRanks.map((row) => [row.id, row]));
      const listedRows = next.map((row) => {
        const rank = byId.get(row.id);
        const shape = byShape.get(row.id);
        const tone = byTone.get(row.id);
        return { ...row, standardRank: rank?.standardRank ?? null, mixedRank: rank?.mixedRank ?? null, delta: rank?.delta ?? null, shapeRank: shape?.standardRank ?? null, expRank: shape?.mixedRank ?? null, expDelta: shape?.delta ?? null, toneRank: tone?.mixedRank ?? null, toneDelta: tone?.delta ?? null };
      });
      setResults(listedRows);
      setToneId((current) => listedRows.some((row) => row.id === current) ? current : listedRows[0]?.id ?? "");
      setProgress(null);
    };
    let queryStudyCache: Awaited<ReturnType<typeof thumbStudy>> = null;
    const stepAt = (index: number) => {
      if (runRef.current !== token) return;
      const slice = targets.slice(index, index + 8);
      void (async () => {
        const queryStudy = index === 0 ? await thumbStudy(query.id).catch(() => null) : queryStudyCache;
        if (index === 0) {
          queryStudyCache = queryStudy;
          setQueryTone(queryStudy?.tone ?? null);
        }
        if (runRef.current !== token) return;
        for (const item of slice) {
          if (runRef.current !== token) return;
          const row = await readShapeMatch(item.id).catch(() => null);
          const feature = savedShape(item, row);
          const fine = fineState(item, row);
          const made = blankResult(item, fine);
          if (feature && queryShape) {
            const scores = layoutScores(queryShape, feature);
            made.standard = scores.standard;
            made.coarse = scores.coarse;
            made.fineScore = scores.fine;
            made.mixed = scores.mixed;
            made.shape = (1 - shapeScore(shapeDistance(queryShape, feature))) * 100;
          }
          const study = await thumbStudy(item.id).catch(() => null);
          made.chamfer = queryStudy && study ? chamferScore(queryStudy.mask, study.mask) : null;
          made.experiment = made.shape != null && made.chamfer != null ? experimentShapeScore(made.shape, made.chamfer) : null;
          if (queryStudy && study) {
            const tones = toneScores(queryStudy.tone, study.tone);
            made.tone8 = tones.coarse;
            made.tone16 = tones.fine;
            made.toneDir = tones.direction;
            made.tone = tones.mixed;
            made.toneMap = study.tone;
            made.toneMix = made.shape != null && tones.mixed != null ? shapeToneScore(made.shape, tones.mixed) : null;
          }
          next.push(made);
        }
        const done = Math.min(targets.length, index + slice.length);
        setProgress({ done, total: targets.length });
        if (done < targets.length) {
          window.setTimeout(() => stepAt(done), 0);
          return;
        }
        finish();
      })();
    };
    window.setTimeout(() => stepAt(0), 0);
  };
  const shown = useMemo(() => {
    if (!results) return [];
    const copy = [...results];
    copy.sort((a, b) => {
      const value = (row: VerifyResult) => {
        if (sortKey === "delta") return row.delta;
        if (sortKey === "expDelta") return row.expDelta;
        if (sortKey === "standard") return row.standard;
        if (sortKey === "coarse") return row.coarse;
        if (sortKey === "fine") return row.fineScore;
        if (sortKey === "shape") return row.shape;
        if (sortKey === "chamfer") return row.chamfer;
        if (sortKey === "experiment") return row.experiment;
        if (sortKey === "tone8") return row.tone8;
        if (sortKey === "tone16") return row.tone16;
        if (sortKey === "toneDir") return row.toneDir;
        if (sortKey === "tone") return row.tone;
        if (sortKey === "toneMix") return row.toneMix;
        if (sortKey === "toneDelta") return row.toneDelta;
        return row.mixed;
      };
      const left = value(a);
      const right = value(b);
      if (left == null && right == null) return a.id.localeCompare(b.id);
      if (left == null) return 1;
      if (right == null) return -1;
      return right - left || a.id.localeCompare(b.id);
    });
    return copy;
  }, [results, sortKey]);
  if (!open) return null;
  const chosen = picked.filter((id) => id !== queryId).length;
  const toneRow = shown.find((row) => row.id === toneId) ?? shown[0];
  return createPortal(
    <div className="canvas-flip-overlay" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="canvas-flip-dialog shape-verify-dialog" role="dialog" aria-modal="true" aria-labelledby="shape-verify-title" onPointerDown={(event) => event.stopPropagation()}>
        <header className="shape-verify-head">
          <p id="shape-verify-title">類似検索の検証</p>
          <p className="color-match-note">{step === "query" ? "1. 基準画像を1枚選ぶ" : step === "targets" ? "2. 比べる画像を複数選ぶ" : "3. 結果"}</p>
          {step === "query" && query ? (
            <div className="shape-verify-current">
              <LazyThumb id={query.id} />
              <div>
                <strong>{query.name}</strong>
                <span>{`${query.width}×${query.height}${queryRow === undefined ? "　特徴を確認しています" : queryShape ? `　128px：${queryFine ? FINE_LABEL[queryFine] : "—"}` : `　検証できません（${queryFine ? FINE_LABEL[queryFine] : "特徴なし"}）`}`}</span>
              </div>
            </div>
          ) : null}
          {step !== "results" ? (
            <input className="shape-verify-search" value={nameQuery} placeholder="ファイル名で探す" aria-label="ファイル名で探す" onChange={(event) => setNameQuery(event.target.value)} />
          ) : (
            <div className="shape-verify-sort">
              <span>名前</span>
              <button type="button" onClick={() => setSortKey("standard")}>64px</button>
              <button type="button" onClick={() => setSortKey("coarse")}>32px</button>
              <button type="button" onClick={() => setSortKey("fine")}>128px</button>
              <button type="button" onClick={() => setSortKey("mixed")}>統合</button>
              <span>64位</span>
              <span>統合位</span>
              <button type="button" onClick={() => setSortKey("delta")}>変化</button>
              <span>128px</span>
              <button type="button" onClick={() => setSortKey("shape")}>形状</button>
              <button type="button" onClick={() => setSortKey("chamfer")}>Chamfer</button>
              <button type="button" onClick={() => setSortKey("experiment")}>実験</button>
              <span>形状位</span>
              <span>実験位</span>
              <button type="button" onClick={() => setSortKey("expDelta")}>実験差</button>
              <button type="button" onClick={() => setSortKey("tone8")}>8輝度</button>
              <button type="button" onClick={() => setSortKey("tone16")}>16輝度</button>
              <button type="button" onClick={() => setSortKey("toneDir")}>方向</button>
              <button type="button" onClick={() => setSortKey("tone")}>明暗</button>
              <button type="button" onClick={() => setSortKey("toneMix")}>形+明</button>
              <span>明暗位</span>
              <button type="button" onClick={() => setSortKey("toneDelta")}>明暗差</button>
            </div>
          )}
          {step === "targets" ? (
            <label className="shape-verify-only">
              <input type="checkbox" checked={pickedOnly} onChange={(event) => setPickedOnly(event.target.checked)} />
              選択済みだけ
            </label>
          ) : null}
        </header>
        <div className="shape-verify-scroll" ref={scrollRef}>
          {step !== "results" ? (
            <WindowGrid count={listed.length} scrollRef={scrollRef} rowHeight={CARD_ROW} columns="auto">
              {(box) => (
                <div className="shape-verify-grid" style={{ gridTemplateColumns: `repeat(${box.cols}, minmax(0, 1fr))` }}>
                  {listed.slice(box.start, box.end).map((item) => step === "query" ? (
                    <button key={item.id} type="button" className={item.id === queryId ? "is-query" : undefined} onClick={() => setQueryId(item.id)}>
                      <LazyThumb id={item.id} />
                      <span>{item.name}</span>
                    </button>
                  ) : (
                    <label key={item.id} className={picked.includes(item.id) ? "is-picked" : undefined}>
                      <input type="checkbox" checked={picked.includes(item.id)} onChange={() => toggle(item.id)} />
                      <LazyThumb id={item.id} />
                      <span>{item.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </WindowGrid>
          ) : (
            <>
              {progress ? <p>{`検証中 ${progress.done}/${progress.total}`}</p> : null}
              {shown.length > 0 ? (
                <>
                  <details className="tone-fold">
                    <summary>明暗マップ</summary>
                    <div className="tone-maps">
                      {queryTone ? (
                        <div>
                          <span>基準</span>
                          <ToneCanvas values={queryTone.coarse} size={8} />
                          <ToneCanvas values={queryTone.fine} size={16} />
                        </div>
                      ) : null}
                      <label>
                        比較
                        <select value={toneId} onChange={(event) => setToneId(event.target.value)}>
                          {shown.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
                        </select>
                      </label>
                      {toneRow?.toneMap ? (
                        <div>
                          <span>{toneRow.name}</span>
                          <ToneCanvas values={toneRow.toneMap.coarse} size={8} />
                          <ToneCanvas values={toneRow.toneMap.fine} size={16} />
                          <span>{`方向 ${toneRow.toneDir == null ? "比較不可" : hundred(toneRow.toneDir)}`}</span>
                        </div>
                      ) : <span>比較不可</span>}
                    </div>
                  </details>
                  <WindowGrid count={shown.length} scrollRef={scrollRef} rowHeight={RESULT_ROW} columns={1}>
                    {(box) => (
                      <ul className="shape-verify-results">
                        {shown.slice(box.start, box.end).map((row) => (
                          <li key={row.id}>
                            <LazyThumb id={row.id} />
                            <span>{row.name}</span>
                            <span>{points(row.standard)}</span>
                            <span>{points(row.coarse)}</span>
                            <span>{points(row.fineScore)}</span>
                            <span>{points(row.mixed)}</span>
                            <span>{row.standardRank ?? "—"}</span>
                            <span>{row.mixedRank ?? "—"}</span>
                            <span>{row.delta == null ? "—" : row.delta > 0 ? `+${row.delta}` : String(row.delta)}</span>
                            <span>{FINE_LABEL[row.fine]}</span>
                            <span>{hundred(row.shape)}</span>
                            <span>{row.chamfer == null ? "比較不可" : hundred(row.chamfer)}</span>
                            <span>{hundred(row.experiment)}</span>
                            <span>{row.shapeRank ?? "—"}</span>
                            <span>{row.expRank ?? "—"}</span>
                            <span>{row.expDelta == null ? "—" : row.expDelta > 0 ? `+${row.expDelta}` : String(row.expDelta)}</span>
                            <span>{row.tone8 == null ? "比較不可" : hundred(row.tone8)}</span>
                            <span>{row.tone16 == null ? "比較不可" : hundred(row.tone16)}</span>
                            <span>{row.toneDir == null ? "比較不可" : hundred(row.toneDir)}</span>
                            <span>{row.tone == null ? "比較不可" : hundred(row.tone)}</span>
                            <span>{row.toneMix == null ? "比較不可" : hundred(row.toneMix)}</span>
                            <span>{row.toneRank ?? "—"}</span>
                            <span>{row.toneDelta == null ? "—" : row.toneDelta > 0 ? `+${row.toneDelta}` : String(row.toneDelta)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </WindowGrid>
                </>
              ) : null}
            </>
          )}
        </div>
        <footer className="shape-verify-footer">
          {step === "query" ? (
            <>
              <button type="button" onClick={onClose}>キャンセル</button>
              <button type="button" disabled={!queryShape} onClick={() => setStep("targets")}>次へ</button>
            </>
          ) : null}
          {step === "targets" ? (
            <>
              <button type="button" onClick={() => setStep("query")}>戻る</button>
              <button type="button" onClick={() => setPicked(selectable.map((item) => item.id))}>全選択</button>
              <button type="button" onClick={() => setPicked([])}>全解除</button>
              <span>{chosen}枚</span>
              <button type="button" className="is-run" disabled={!queryShape || chosen === 0 || progress != null} onClick={run}>検証開始</button>
            </>
          ) : null}
          {step === "results" ? (
            <>
              {progress ? <span>{`検証中 ${progress.done}/${progress.total}`}</span> : <span>{shown.length}件</span>}
              <button type="button" onClick={stop} disabled={!progress}>中止</button>
              <button type="button" onClick={() => { runRef.current += 1; setProgress(null); setStep("targets"); }}>戻る</button>
              <button type="button" onClick={onClose}>閉じる</button>
            </>
          ) : null}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
