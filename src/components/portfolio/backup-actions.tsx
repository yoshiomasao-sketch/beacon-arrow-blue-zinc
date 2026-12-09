import * as Dialog from "@radix-ui/react-dialog";
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { HoverTip } from "@/components/portfolio/hover-tip";
import { backupFileName, buildBackup, readBackup, BackupError, RestoreFailure, type BackupSummary, type ParsedBackup } from "@/lib/portfolio/backup";
import {
  DROPBOX_CHOOSER_OPTIONS,
  currentDropboxChooser,
  describeChooserFiles,
  dropboxUserMessage,
  isDropboxScriptLoading,
  loadDropboxChooser,
  readDropboxAppKey,
} from "@/lib/portfolio/dropbox-chooser";
import { beginDropboxAnalysis, dropboxRestoreBlocked, failDropboxTransfer, finishDropboxTransfer, getDropboxTransfer, noteDropboxAnalysis, startDropboxTransfer, subscribeDropboxTransfer } from "@/lib/portfolio/dropbox-download";
import { releaseRestoreFile, sweepIdleRestoreFile } from "@/lib/portfolio/dropbox-opfs";
import { readLibraryDump, restoreLibrary, type LibraryTab, type RestoreProgress } from "@/lib/portfolio/db";
import { storageErrorMessage } from "@/lib/portfolio/logic";
import { formatBytes } from "@/lib/portfolio/storage-usage";
import { notify } from "@/lib/portfolio/store";
import { readRestoreTrace, writeRestoreTrace } from "@/lib/portfolio/restore-trace";

type Job =
  | { mode: "work"; title: string; status: string }
  | { mode: "confirm"; parsed: ParsedBackup }
  | { mode: "error"; message: string; canDownload: boolean }
  | { mode: "done"; message: string }
  | { mode: "ready"; message: string };

function summaryLine(summary: BackupSummary, tail: string): string {
  return `バックアップを作成しました。画像${summary.images}枚（動画${summary.videos}件）、フォルダ${summary.folders}、タグ${summary.tags}、タグフォルダ${summary.tagFolders}、お気に入り${summary.favorites}を含みます。${tail}`;
}

function errorName(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const name = (error as { name?: unknown }).name;
  return typeof name === "string" ? name : "";
}

function shareApiPresent(): boolean {
  return typeof navigator.share === "function" && typeof navigator.canShare === "function";
}

function shareSupported(file: File): boolean {
  if (!shareApiPresent()) return false;
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

function namedBackup(data: Blob, name: string): File {
  if (data instanceof File && data.name === name) return data;
  return new File([data], name, { type: data.type || "application/octet-stream" });
}

function triggerDownload(data: Blob, name: string): void {
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function reason(error: unknown, fallback: string): string {
  if (error instanceof RestoreFailure) {
    const seconds = Math.max(1, Math.round(error.elapsedMs / 1000));
    const quota = error.reasonName === "QuotaExceededError";
    const lines = [
      `${error.stage}の段階で失敗しました。`,
      `ファイル ${formatBytes(error.fileBytes)}、処理 ${error.saved}/${error.total} 件、経過 ${seconds} 秒。`,
      quota ? "ブラウザの保存容量が足りません。復元は今のデータを残したまま書き込むため、ファイルサイズ分の空きがさらに必要です。現在のライブラリは消していません。" : `エラーは ${error.reasonName} です。`,
    ];
    if (error.detail && error.detail !== error.reasonName) lines.push(error.detail);
    lines.push("現在のデータは変更していません。もう一度「復元」からやり直せます。");
    return lines.join("\n");
  }
  if (error instanceof BackupError) return error.message;
  return storageErrorMessage(error, "save") || fallback;
}

function readStatus(stage: "header" | "manifest" | "verify", done: number, total: number, fileBytes: number): string {
  if (stage === "header") return `ファイルを開いています\n${formatBytes(fileBytes)}`;
  if (stage === "manifest") return `目録を読み込んでいます\n${formatBytes(fileBytes)}`;
  return `データを検証しています\n${done}/${total} 件 · ${formatBytes(fileBytes)}`;
}

function saveStatus(progress: RestoreProgress): string {
  const label =
    progress.stage === "draft"
      ? "下書きを用意しています"
      : progress.stage === "check"
        ? "件数を照合しています"
        : progress.stage === "switch"
          ? "ライブラリを切り替えています"
          : "画像を分割して保存しています";
  const seconds = Math.max(0, Math.round(progress.elapsedMs / 1000));
  return `${label}\n${progress.done}/${progress.total} 件 · ${formatBytes(progress.bytesDone)} / ${formatBytes(progress.bytesTotal)} · ${seconds}秒`;
}

function when(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export type BackupController = {
  inspectFile: (file: File) => void;
};

export const BackupActions = forwardRef<BackupController, { disabled: boolean; viewer?: boolean; tab: LibraryTab }>(function BackupActions(
  { disabled, viewer = false, tab },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<File | null>(null);
  const noteRef = useRef("");
  const sharingRef = useRef(false);
  const jobRef = useRef<Job | null>(null);
  const [sharing, setSharing] = useState(false);
  const [job, setJobState] = useState<Job | null>(null);
  const [transfer, setTransfer] = useState(getDropboxTransfer());
  const busy = job?.mode === "work";
  const restoreLocked = disabled || busy || transfer.phase === "downloading" || transfer.phase === "assembling" || transfer.phase === "downloaded" || transfer.phase === "analyzing";

  const setJob = (next: Job | null) => {
    jobRef.current = next;
    setJobState(next);
  };

  useEffect(() => {
    const key = readDropboxAppKey();
    if (!key) return;
    void loadDropboxChooser(key).catch(() => {});
  }, []);

  useEffect(() => subscribeDropboxTransfer(() => setTransfer(getDropboxTransfer())), []);
  useEffect(() => {
    void sweepIdleRestoreFile();
    const trace = readRestoreTrace();
    const last = trace?.steps.at(-1);
    if (!last || last.stage === "確認表示") return;
    const previous = trace && trace.steps.length > 1 ? trace.steps[trace.steps.length - 2] : null;
    const before = previous ? `その前は「${previous.stage}」です。` : "";
    notify(`前回のDropbox復元は「${last.stage}」まで記録されています。${before}再読み込みでも残るため、強制終了とは断定できません。`);
  }, []);

  const setSharingFlag = (value: boolean) => {
    sharingRef.current = value;
    setSharing(value);
  };

  const forgetFile = () => {
    fileRef.current = null;
  };

  const downloadSaved = () => {
    const file = fileRef.current;
    if (!file) {
      setSharingFlag(false);
      setJob({
        mode: "error",
        message: "バックアップファイルがありません。共有もダウンロードもできません。もう一度「バックアップ」を押してください。保存データは変更していません。",
        canDownload: false,
      });
      return;
    }
    const shareAlreadyFailed = job?.mode === "error";
    try {
      triggerDownload(file, file.name);
      forgetFile();
      setSharingFlag(false);
      setJob({
        mode: "done",
        message: "ダウンロードしました。保存データは変更していません。",
      });
    } catch {
      setSharingFlag(false);
      setJob({
        mode: "error",
        canDownload: true,
        message: shareAlreadyFailed
          ? "共有とダウンロードの両方が失敗しました。共有メニューは開かず、ブラウザの保存も拒否しました。同じファイルは残っています。もう一度「ダウンロード」を押せます。保存データは変更していません。"
          : "ダウンロードに失敗しました。ブラウザがファイルの保存を拒否しました。共有メニューとは別の失敗です。同じファイルは残っています。もう一度「ダウンロード」を押せます。保存データは変更していません。",
      });
    }
  };

  const finishShareError = (error: unknown) => {
    setSharingFlag(false);
    if (!fileRef.current) return;
    const name = errorName(error);
    if (name === "AbortError") {
      setJob({
        mode: "ready",
        message: `${noteRef.current}\n共有を取り消しました。同じファイルを、もう一度「共有する」か「ダウンロード」で渡せます。保存データは変更していません。`,
      });
      return;
    }
    const why =
      name === "NotAllowedError"
        ? "ブラウザが共有メニューを拒否しました。ファイルを作った直後の操作ではなかったか、この形式を共有できません。"
        : name === "DataError" || name === "TypeError"
          ? "このブラウザは、このバックアップファイルを共有メニューに載せられませんでした。"
          : `共有に失敗しました${name ? `（${name}）` : ""}。`;
    setJob({
      mode: "error",
      canDownload: true,
      message: `${why}\n同じファイルは残しています。「ダウンロード」で保存できます。共有は自動ではやり直していません。保存データは変更していません。`,
    });
  };

  const shareSaved = () => {
    const file = fileRef.current;
    if (sharingRef.current) return;
    if (!file) {
      setJob({
        mode: "error",
        message: "バックアップファイルがありません。共有もダウンロードもできません。もう一度「バックアップ」を押してください。保存データは変更していません。",
        canDownload: false,
      });
      return;
    }
    if (!shareSupported(file)) {
      downloadSaved();
      return;
    }
    setSharingFlag(true);
    setJob({ mode: "ready", message: `${noteRef.current}\n共有メニューを開いています…` });
    let pending: Promise<void>;
    try {
      pending = navigator.share({ files: [file], title: file.name });
    } catch (error) {
      finishShareError(error);
      return;
    }
    void pending.then(
      () => {
        setSharingFlag(false);
        if (!fileRef.current) return;
        forgetFile();
        setJob({
          mode: "done",
          message: "共有メニューに渡しました。保存先はそこで選んでください。特定のサービスへは送っていません。保存データは変更していません。",
        });
      },
      (error: unknown) => {
        finishShareError(error);
      },
    );
  };

  const download = async () => {
    if (busy || sharingRef.current) return;
    setJob({ mode: "work", title: "バックアップ", status: "保存データを読み出しています…" });
    try {
      const createdAt = new Date();
      const dump = await readLibraryDump((done, total) => {
        setJob({ mode: "work", title: "バックアップ", status: `画像を読み出しています ${done}/${total}` });
      });
      setJob({ mode: "work", title: "バックアップ", status: "ファイルを作成しています…" });
      const { file, summary } = buildBackup(dump, createdAt);
      const name = backupFileName(createdAt);
      const kept = summaryLine(summary, "保存データは変更していません。");
      if (!viewer) {
        triggerDownload(file, name);
        setJob({ mode: "done", message: kept });
        return;
      }
      if (!shareApiPresent()) {
        triggerDownload(file, name);
        setJob({
          mode: "done",
          message: summaryLine(summary, "このブラウザはファイルの共有メニューに対応していないため、ダウンロードしました。保存データは変更していません。"),
        });
        return;
      }
      const named = namedBackup(file, name);
      if (!shareSupported(named)) {
        triggerDownload(file, name);
        setJob({
          mode: "done",
          message: summaryLine(summary, "このブラウザは、このバックアップファイルを共有メニューに載せられないため、ダウンロードしました。保存データは変更していません。"),
        });
        return;
      }
      fileRef.current = named;
      noteRef.current = kept;
      setJob({
        mode: "ready",
        message: `${kept}\nファイルはできています。「共有する」で保存先を選ぶか、「ダウンロード」で保存できます。`,
      });
    } catch (error) {
      forgetFile();
      setSharingFlag(false);
      setJob({ mode: "error", message: reason(error, "バックアップに失敗しました。保存データは変更していません。"), canDownload: false });
    }
  };

  const inspect = async (file: Blob | undefined, source?: "dropbox") => {
    if (!file || sharingRef.current || jobRef.current?.mode === "work" || jobRef.current?.mode === "confirm") {
      if (source === "dropbox") {
        writeRestoreTrace("エラー", null, null);
        failDropboxTransfer("ファイルの受付", "復元を開始できませんでした。もう一度「Dropboxから復元」で選び直してください。\n現在のデータは変更していません。");
        void releaseRestoreFile();
      }
      return;
    }
    if (source !== "dropbox" && dropboxRestoreBlocked()) return;
    let stage = "ファイルの受付";
    let sawManifest = false;
    let sawManifestDone = false;
    let sawVerify = false;
    if (source !== "dropbox") setJob({ mode: "work", title: "復元", status: `ファイルを開いています\n${formatBytes(file.size)}` });
    try {
      const parsed = await readBackup(file, (progress) => {
        stage = progress.stage === "header" ? "ファイルの受付" : progress.stage === "manifest" ? "目録の読み込み" : "データの検証";
        const status = readStatus(progress.stage, progress.done, progress.total, file.size);
        if (source === "dropbox") {
          noteDropboxAnalysis(status);
          if (progress.stage === "manifest" && !sawManifest) {
            sawManifest = true;
            writeRestoreTrace("目録開始", file.size, file.size);
          }
          if (progress.stage === "verify" && !sawManifestDone) {
            sawManifestDone = true;
            writeRestoreTrace("目録完了", file.size, file.size);
          }
          if (progress.stage === "verify" && progress.total > 0 && progress.done === progress.total && !sawVerify) {
            sawVerify = true;
            writeRestoreTrace("検証完了", file.size, file.size);
          }
        } else setJob({ mode: "work", title: "復元", status });
      });
      if (source === "dropbox") writeRestoreTrace("解析完了", file.size, file.size);
      setJob({ mode: "confirm", parsed });
    } catch (error) {
      const detail = reason(error, "バックアップを読めませんでした。");
      if (source === "dropbox") {
        writeRestoreTrace("エラー", file.size, file.size);
        failDropboxTransfer(stage, `${detail}\n現在のデータは変更していません。\nもう一度「Dropboxから復元」で選び直せます。`);
        void releaseRestoreFile();
        return;
      }
      setJob({
        mode: "error",
        message: `${detail}\n段階: ${stage}\nファイル ${formatBytes(file.size)}\n現在のデータは変更していません。`,
        canDownload: false,
      });
    }
  };

  const inspectRef = useRef(inspect);
  inspectRef.current = inspect;
  useEffect(() => {
    if (transfer.phase !== "downloaded") return;
    if (job || sharing) return;
    const timer = window.setTimeout(() => {
      if (jobRef.current?.mode === "work" || jobRef.current?.mode === "confirm" || sharingRef.current) return;
      if (getDropboxTransfer().phase !== "downloaded") return;
      const opened = beginDropboxAnalysis();
      if (!opened) return;
      void inspectRef.current(opened.file, "dropbox");
    }, 700);
    return () => window.clearTimeout(timer);
  }, [transfer, job, sharing]);
  useLayoutEffect(() => {
    if (job?.mode !== "confirm") return;
    const current = getDropboxTransfer();
    if (current.phase !== "analyzing") return;
    writeRestoreTrace("確認表示", current.received, current.total);
    finishDropboxTransfer();
  }, [job]);
  useImperativeHandle(ref, () => ({
    inspectFile(file: File) {
      void inspectRef.current(file);
    },
  }));

  const openDropboxChooser = () => {
    if (disabled || busy || sharingRef.current || dropboxRestoreBlocked()) return;
    if (jobRef.current?.mode === "work" || jobRef.current?.mode === "confirm") return;
    const key = readDropboxAppKey();
    if (!key) {
      setJob({ mode: "error", canDownload: false, message: dropboxUserMessage("missing-key") });
      return;
    }
    const api = currentDropboxChooser();
    if (!api) {
      if (isDropboxScriptLoading()) {
        setJob({ mode: "error", canDownload: false, message: dropboxUserMessage("loading") });
        return;
      }
      void loadDropboxChooser(key).catch(() => {});
      setJob({ mode: "error", canDownload: false, message: dropboxUserMessage("load") });
      return;
    }
    if (typeof api.isBrowserSupported === "function" && !api.isBrowserSupported()) {
      setJob({ mode: "error", canDownload: false, message: dropboxUserMessage("unsupported") });
      return;
    }
    try {
      api.choose({
        ...DROPBOX_CHOOSER_OPTIONS,
        success: (files) => {
          void acceptDropboxSelection(files);
        },
        cancel: () => {},
      });
    } catch {
      setJob({ mode: "error", canDownload: false, message: dropboxUserMessage("open") });
    }
  };

  const acceptDropboxSelection = (files: unknown) => {
    if (sharingRef.current || jobRef.current?.mode === "work" || jobRef.current?.mode === "confirm" || dropboxRestoreBlocked()) return;
    const picked = describeChooserFiles(files);
    if (!picked.ok) {
      setJob({ mode: "error", canDownload: false, message: dropboxUserMessage(picked.code) });
      return;
    }
    startDropboxTransfer(picked.file);
  };

  const restore = async (parsed: ParsedBackup) => {
    const started = performance.now();
    setJob({ mode: "work", title: "復元", status: "下書きを用意しています\n現在のデータは、まだ消していません" });
    try {
      await restoreLibrary(parsed, (progress) => {
        setJob({ mode: "work", title: "復元", status: saveStatus(progress) });
      });
      await releaseRestoreFile();
    } catch (error) {
      await releaseRestoreFile();
      setJob({ mode: "error", message: reason(error, "復元に失敗しました。現在のデータは変更していません。"), canDownload: false });
      return;
    }
    const { summary } = parsed;
    const seconds = Math.max(1, Math.round((performance.now() - started) / 1000));
    try {
      sessionStorage.setItem(
        "komacho-restored",
        `復元しました。画像${summary.images}枚（動画${summary.videos}件）、フォルダ${summary.folders}、タグ${summary.tags}、タグフォルダ${summary.tagFolders}、お気に入り${summary.favorites}です。ファイル ${formatBytes(summary.bytes)}、${seconds}秒。`,
      );
    } catch {
      /* the library already switched; reloading still shows the restored data */
    }
    window.location.reload();
  };

  return (
    <>
      {viewer ? (
        <HoverTip text="kmbファイルを読み込みタブ状態を復元する">
          <Button variant="quiet" className="aux-btn" disabled={restoreLocked} aria-label="バックアップから復元" onClick={() => inputRef.current?.click()}>
            復元
          </Button>
        </HoverTip>
      ) : (
        <div className="backup-split" role="group" aria-label="バックアップ">
          <span className="backup-split-label">バックアップ</span>
          <HoverTip text="タブ全体の状態をkmbファイルで保存する">
            <Button variant="quiet" className="aux-btn" disabled={disabled || busy || sharing} aria-label="バックアップを保存" onClick={() => void download()}>
              保存
            </Button>
          </HoverTip>
          <HoverTip text="kmbファイルを読み込みタブ状態を復元する">
            <Button variant="quiet" className="aux-btn" disabled={restoreLocked} aria-label="バックアップから復元" onClick={() => inputRef.current?.click()}>
              復元
            </Button>
          </HoverTip>
        </div>
      )}
      <HoverTip text="Dropboxに保存したkmbファイルを選んで復元する">
        <Button variant="quiet" className="aux-btn" disabled={restoreLocked} aria-label="Dropboxから復元" onClick={openDropboxChooser}>
          Dropboxから復元
        </Button>
      </HoverTip>
      <input
        ref={inputRef}
        type="file"
        accept=".kmb,application/octet-stream"
        className="sr-only"
        aria-label="バックアップファイル"
        disabled={restoreLocked}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void inspect(file);
        }}
      />
      <Dialog.Root
        open={job !== null}
        modal={job?.mode === "work" || job?.mode === "confirm"}
        onOpenChange={(open) => {
          if (open || busy || sharingRef.current) return;
          if (fileRef.current) return;
          const confirming = jobRef.current?.mode === "confirm";
          setJob(null);
          if (confirming) void releaseRestoreFile();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay" />
          <Dialog.Content
            className="storage-sheet"
            aria-describedby={undefined}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            onPointerDownOutside={(event) => event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
            onFocusOutside={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => event.preventDefault()}
          >
            <div className="border-b border-line px-4 py-3">
              <Dialog.Title className="font-medium">
                {job?.mode === "confirm" ? "復元の確認" : job?.mode === "work" ? job.title : job?.mode === "error" ? "できませんでした" : "バックアップ"}
              </Dialog.Title>
            </div>
            <div className="space-y-3 px-4 py-4 text-sm">
              {job?.mode === "work" ? <p className="whitespace-pre-wrap">{job.status}</p> : null}
              {job?.mode === "done" || job?.mode === "error" || job?.mode === "ready" ? <p className="whitespace-pre-wrap">{job.message}</p> : null}
              {job?.mode === "confirm" ? (
                <>
                  <p>復元先はタブ{tab}です。他のタブは変更しません。現在の保存データは、このバックアップの時点の内容にすべて置き換わります。先に「バックアップを保存」で今のデータを保存しておくことをおすすめします。</p>
                  <dl className="grid grid-cols-[8rem_1fr] gap-y-1">
                    <dt className="text-ink-muted">復元先</dt>
                    <dd>タブ{tab}</dd>
                    <dt className="text-ink-muted">作成日時</dt>
                    <dd>{when(job.parsed.summary.createdAt)}</dd>
                    <dt className="text-ink-muted">画像</dt>
                    <dd>
                      {job.parsed.summary.images}枚（動画{job.parsed.summary.videos}件）
                    </dd>
                    <dt className="text-ink-muted">フォルダ</dt>
                    <dd>{job.parsed.summary.folders}</dd>
                    <dt className="text-ink-muted">タグ</dt>
                    <dd>
                      {job.parsed.summary.tags}（フォルダ{job.parsed.summary.tagFolders}）
                    </dd>
                    <dt className="text-ink-muted">お気に入り</dt>
                    <dd>{job.parsed.summary.favorites}</dd>
                    <dt className="text-ink-muted">ファイル</dt>
                    <dd>{formatBytes(job.parsed.summary.bytes)}</dd>
                  </dl>
                </>
              ) : null}
            </div>
            <div className="flex justify-end gap-2 border-t border-line px-4 py-3">
              {job?.mode === "confirm" ? (
                <>
                  <Button variant="quiet" onClick={() => {
                    setJob(null);
                    void releaseRestoreFile();
                  }}>
                    キャンセル
                  </Button>
                  <Button onClick={() => void restore(job.parsed)}>置き換える</Button>
                </>
              ) : job?.mode === "ready" ? (
                <>
                  <Button
                    variant="quiet"
                    onClick={() => {
                      forgetFile();
                      setSharingFlag(false);
                      setJob(null);
                    }}
                  >
                    閉じる
                  </Button>
                  <Button variant="quiet" onClick={() => downloadSaved()}>
                    ダウンロード
                  </Button>
                  <Button disabled={sharing} onClick={() => shareSaved()}>
                    共有する
                  </Button>
                </>
              ) : job?.mode === "work" ? null : (
                <>
                  {job?.mode === "error" && job.canDownload ? (
                    <Button variant="quiet" onClick={() => downloadSaved()}>
                      ダウンロード
                    </Button>
                  ) : null}
                  <Button
                    variant="quiet"
                    onClick={() => {
                      forgetFile();
                      setJob(null);
                    }}
                  >
                    閉じる
                  </Button>
                </>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
});
