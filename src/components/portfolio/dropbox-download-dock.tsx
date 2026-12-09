import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  cancelDropboxTransfer,
  describeDropboxProgress,
  dismissDropboxTransfer,
  getDropboxTransfer,
  subscribeDropboxTransfer,
  type DropboxTransfer,
} from "@/lib/portfolio/dropbox-download";
import { formatBytes } from "@/lib/portfolio/storage-usage";

/** Pixels to lift the card so a bottom viewer menu stays tappable. Null keeps the default bottom. */
export function dropboxCardLift(navTop: number | null, viewportHeight: number): number | null {
  if (navTop == null || !Number.isFinite(navTop) || !Number.isFinite(viewportHeight)) return null;
  const covered = viewportHeight - navTop;
  if (covered <= 8) return null;
  return Math.round(covered + 8);
}

function viewerMenuTop(): number | null {
  const nav = document.querySelector(".lightbox-nav");
  if (!nav) return null;
  const top = nav.getBoundingClientRect().top;
  return Number.isFinite(top) ? top : null;
}

export function DropboxDownloadDock() {
  const [transfer, setTransfer] = useState<DropboxTransfer>({ phase: "idle" });
  const [collapsed, setCollapsed] = useState(false);
  const [lift, setLift] = useState<number | null>(null);
  const phaseRef = useRef(transfer.phase);
  useEffect(() => {
    setTransfer(getDropboxTransfer());
    return subscribeDropboxTransfer(() => setTransfer(getDropboxTransfer()));
  }, []);
  useEffect(() => {
    const previous = phaseRef.current;
    if (transfer.phase === "downloading" && previous !== "downloading") setCollapsed(false);
    if (transfer.phase === "failed") setCollapsed(false);
    phaseRef.current = transfer.phase;
  }, [transfer]);
  useEffect(() => {
    if (transfer.phase === "idle") return;
    const measure = () => {
      const next = dropboxCardLift(viewerMenuTop(), window.innerHeight);
      setLift((current) => (current === next ? current : next));
    };
    measure();
    const timer = window.setInterval(measure, 300);
    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
  }, [transfer.phase]);
  if (transfer.phase === "idle" || typeof document === "undefined") return null;
  const failed = transfer.phase === "failed";
  const busy = transfer.phase === "downloading" || transfer.phase === "assembling" || transfer.phase === "analyzing";
  const progress = failed || transfer.phase === "analyzing" ? null : describeDropboxProgress(transfer.received, transfer.total);
  const unknown = !failed && transfer.phase !== "analyzing" && progress?.percent == null;
  const amount = transfer.phase === "downloaded" || transfer.phase === "assembling" || transfer.phase === "analyzing" ? formatBytes(transfer.received) : progress?.amount ?? "";
  const percent = progress?.percent ?? null;
  const stateLabel =
    transfer.phase === "downloading"
      ? "ダウンロード中"
      : transfer.phase === "assembling"
        ? "ファイルへ書き込んでいます"
        : transfer.phase === "downloaded"
          ? "ダウンロード完了"
          : transfer.phase === "analyzing"
            ? "バックアップを確認しています"
            : "ダウンロード失敗";
  const bar = failed ? null : (
    <div
      className={unknown ? "storage-bar dropbox-fetch-bar is-unknown" : "storage-bar dropbox-fetch-bar"}
      role="progressbar"
      aria-label="Dropboxからの取得"
      aria-valuemin={0}
      aria-valuemax={percent == null ? undefined : 100}
      aria-valuenow={percent ?? undefined}
      aria-valuetext={percent == null ? amount : `${percent}%`}
    >
      <span style={percent == null ? undefined : { width: `${percent}%` }} />
    </div>
  );
  return createPortal(
    <div
      className={["dropbox-fetch", failed ? "is-failed" : "", collapsed ? "is-slim" : ""].filter(Boolean).join(" ")}
      style={lift != null ? { bottom: `${lift}px` } : undefined}
      role="status"
      aria-live="polite"
      aria-busy={busy}
    >
      {collapsed ? (
        <div className="dropbox-fetch-line">
          <Download className="dropbox-fetch-icon" aria-hidden="true" />
          {failed ? <span className="dropbox-fetch-pct">失敗</span> : percent != null ? <span className="dropbox-fetch-pct">{percent}%</span> : null}
          <span className="dropbox-fetch-meta">{failed ? "" : amount}</span>
          {bar}
          <button type="button" className="dropbox-fetch-toggle" aria-expanded={false} aria-label="進捗を展開する" onClick={() => setCollapsed(false)}>
            ∧
          </button>
        </div>
      ) : (
        <>
          <div className="dropbox-fetch-head">
            <p className="dropbox-fetch-state">{stateLabel}</p>
            <button type="button" className="dropbox-fetch-toggle" aria-expanded={true} aria-label="進捗を折り畳む" onClick={() => setCollapsed(true)}>
              ∨
            </button>
          </div>
          <p className="dropbox-fetch-name">{transfer.name}</p>
          {failed ? (
            <p className="dropbox-fetch-note">{`段階: ${transfer.stage}\n${transfer.message}`}</p>
          ) : (
            <>
              <p className="dropbox-fetch-meta">
                {amount}
                {percent != null ? ` · ${percent}%` : ""}
              </p>
              {bar}
              {transfer.phase === "downloaded" ? <p className="dropbox-fetch-note">ダウンロード完了。確認の準備に進みます。確認するまで、保存データは変更しません。</p> : null}
              {transfer.phase === "analyzing" ? <p className="dropbox-fetch-note">{`${transfer.status}\n確認するまで、保存データは変更しません。`}</p> : null}
              {transfer.phase === "assembling" ? <p className="dropbox-fetch-note">受け取ったデータを一時ファイルへ書き込んでいます。</p> : null}
            </>
          )}
          {transfer.phase === "downloading" || transfer.phase === "assembling" ? (
            <button type="button" className="dropbox-fetch-close" onClick={() => cancelDropboxTransfer()}>
              中断
            </button>
          ) : null}
          {failed ? (
            <button type="button" className="dropbox-fetch-close" onClick={() => dismissDropboxTransfer()}>
              閉じる
            </button>
          ) : null}
        </>
      )}
    </div>,
    document.body,
  );
}
