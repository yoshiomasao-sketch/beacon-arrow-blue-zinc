import { DropboxChooserError, downloadChooserFile, downloadPercent, dropboxUserMessage, type DropboxChooserFile } from "./dropbox-chooser.ts";
import { claimRestoreHold, releaseRestoreFile, resetRestoreHoldForTests } from "./dropbox-opfs.ts";
import { clearRestoreTrace, writeRestoreTrace } from "./restore-trace.ts";
import { formatBytes } from "./storage-usage.ts";

export const DROPBOX_DOWNLOAD_LEAVE_NOTE =
  "ホーム画面に戻ったり、ほかのアプリに切り替えると、ダウンロードが途中で止まることがあります。バックグラウンドで続きからは取得しません。止まったときは、もう一度「Dropboxから復元」で選び直してください。";

export type DropboxTransfer =
  | { phase: "idle" }
  | { phase: "downloading"; name: string; received: number; total: number | null }
  | { phase: "assembling"; name: string; received: number; total: number | null }
  | { phase: "downloaded"; name: string; received: number; total: number | null; file: File }
  | { phase: "analyzing"; name: string; received: number; total: number | null; file: File; status: string }
  | { phase: "failed"; name: string; stage: string; message: string };

type Listener = () => void;

let snapshot: DropboxTransfer = { phase: "idle" };
let listeners = new Set<Listener>();
let ticket = 0;
let lastNotify = 0;
let trailing: ReturnType<typeof setTimeout> | null = null;
let controller: AbortController | null = null;

function traceBytes(): { received: number | null; total: number | null } {
  if (snapshot.phase === "idle" || snapshot.phase === "failed") return { received: null, total: null };
  return { received: snapshot.received, total: snapshot.total };
}

function emit(): void {
  lastNotify = Date.now();
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      /* a view must not stop the download */
    }
  }
}

function notifyProgress(id: number): void {
  const now = Date.now();
  if (now - lastNotify >= 80) {
    emit();
    return;
  }
  if (trailing != null) return;
  trailing = setTimeout(() => {
    trailing = null;
    if (id !== ticket || snapshot.phase !== "downloading") return;
    emit();
  }, 80);
}

export function getDropboxTransfer(): DropboxTransfer {
  return snapshot;
}

export function subscribeDropboxTransfer(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dropboxRestoreBlocked(): boolean {
  return snapshot.phase === "downloading" || snapshot.phase === "assembling" || snapshot.phase === "downloaded" || snapshot.phase === "analyzing";
}

export function describeDropboxProgress(received: number, total: number | null): { percent: number | null; amount: string } {
  const percent = downloadPercent(received, total);
  const amount = total == null ? `${formatBytes(received)} を取得済み` : `${formatBytes(received)} / ${formatBytes(total)}`;
  return { percent, amount };
}

export function dismissDropboxTransfer(): void {
  if (snapshot.phase !== "failed") return;
  snapshot = { phase: "idle" };
  emit();
}

/** Stops the read. The partial body is discarded and never restored. */
export function cancelDropboxTransfer(): void {
  if (snapshot.phase !== "downloading" && snapshot.phase !== "assembling") return;
  controller?.abort();
}

/** Moves the saved file into analysis. Does not copy it. */
export function beginDropboxAnalysis(): { name: string; file: File } | null {
  if (snapshot.phase !== "downloaded") return null;
  const { name, received, total, file } = snapshot;
  snapshot = { phase: "analyzing", name, received, total, file, status: "バックアップを確認しています…" };
  writeRestoreTrace("解析開始", received, total);
  emit();
  return { name, file };
}

export function noteDropboxAnalysis(status: string): void {
  if (snapshot.phase !== "analyzing" || snapshot.status === status) return;
  snapshot = { ...snapshot, status };
  emit();
}

/** Drops the blob after the confirm screen has taken over. */
export function finishDropboxTransfer(): void {
  if (snapshot.phase !== "analyzing" && snapshot.phase !== "downloaded") return;
  snapshot = { phase: "idle" };
  emit();
}

export function failDropboxTransfer(stage: string, message: string): void {
  const name = snapshot.phase === "idle" ? "" : snapshot.name;
  snapshot = { phase: "failed", name, stage, message };
  emit();
}

export function resetDropboxTransferForTests(): void {
  ticket += 1;
  controller?.abort();
  controller = null;
  if (trailing != null) clearTimeout(trailing);
  trailing = null;
  snapshot = { phase: "idle" };
  lastNotify = 0;
  listeners = new Set();
  resetRestoreHoldForTests();
}

/** Starts a download that keeps running when views unmount. Returns null if one is already in progress. */
export function startDropboxTransfer(file: DropboxChooserFile, fetchImpl?: typeof fetch): Promise<void> | null {
  if (snapshot.phase === "downloading" || snapshot.phase === "assembling" || snapshot.phase === "downloaded" || snapshot.phase === "analyzing") return null;
  const id = ++ticket;
  const name = file.name;
  controller?.abort();
  const active = new AbortController();
  controller = active;
  const hold = claimRestoreHold();
  snapshot = { phase: "downloading", name, received: 0, total: file.bytes };
  clearRestoreTrace();
  emit();
  const task = (async () => {
    let markedFull = false;
    try {
      const saved = await downloadChooserFile(file, fetchImpl, (progress) => {
        if (id !== ticket || snapshot.phase !== "downloading") return;
        snapshot = { phase: "downloading", name, received: progress.received, total: progress.total };
        if (!markedFull && progress.total != null && progress.received >= progress.total) {
          markedFull = true;
          writeRestoreTrace("受信完了", progress.received, progress.total, progress.received);
        }
        if (progress.total != null && progress.received >= progress.total) emit();
        else notifyProgress(id);
      }, active.signal, hold, () => {
        if (id !== ticket || snapshot.phase !== "downloading") return;
        const current = snapshot;
        snapshot = { phase: "assembling", name, received: current.received, total: current.total };
        emit();
      });
      if (id !== ticket) return;
      if (active.signal.aborted) {
        await releaseRestoreFile(hold);
        const bytes = traceBytes();
        writeRestoreTrace("エラー", bytes.received, bytes.total);
        snapshot = { phase: "failed", name, stage: "ダウンロード", message: dropboxUserMessage("abort") };
        emit();
        return;
      }
      snapshot = { phase: "downloaded", name, received: saved.size, total: saved.size, file: saved };
      emit();
    } catch (error) {
      if (id !== ticket) return;
      await releaseRestoreFile(hold);
      const code = error instanceof DropboxChooserError ? error.code : "opfs";
      const bytes = traceBytes();
      writeRestoreTrace("エラー", bytes.received, bytes.total);
      snapshot = { phase: "failed", name, stage: "ダウンロード", message: dropboxUserMessage(code) };
      emit();
    } finally {
      if (controller === active) controller = null;
    }
  })();
  return task;
}
