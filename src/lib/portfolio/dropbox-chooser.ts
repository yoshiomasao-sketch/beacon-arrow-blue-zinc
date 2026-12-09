import { isBackupFileName } from "./backup.ts";
import { createRestoreWriter, estimateRestoreRoom, removeRestoreFile, RestoreStorageError } from "./dropbox-opfs.ts";
import { writeRestoreTrace } from "./restore-trace.ts";

/** Public Chooser app key. Not a secret. An explicit env value wins. */
export const DROPBOX_CHOOSER_SRC = "https://www.dropbox.com/static/api/2/dropins.js";
export const DROPBOX_SCRIPT_ID = "dropboxjs";

export const DROPBOX_CHOOSER_OPTIONS = {
  linkType: "direct",
  multiselect: false,
  folderselect: false,
  extensions: [".kmb"],
} as const;

export type DropboxChooserCode =
  | "missing-key"
  | "loading"
  | "load"
  | "unsupported"
  | "open"
  | "none"
  | "many"
  | "folder"
  | "name"
  | "extension"
  | "link"
  | "network"
  | "http"
  | "abort"
  | "opfs"
  | "storage";

export class DropboxChooserError extends Error {
  readonly code: DropboxChooserCode;

  constructor(code: DropboxChooserCode) {
    super(code);
    this.name = "DropboxChooserError";
    this.code = code;
  }
}

export type DropboxChooserFile = {
  name: string;
  link: string;
  bytes: number | null;
};

export type DropboxChooseOptions = {
  success: (files: unknown) => void;
  cancel?: () => void;
  linkType: "direct";
  multiselect: false;
  folderselect: false;
  extensions: readonly [".kmb"];
};

export type DropboxChooserApi = {
  choose: (options: DropboxChooseOptions) => void;
  isBrowserSupported?: () => boolean;
};

type ChooserScriptElement = {
  id: string;
  src: string;
  async: boolean;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  setAttribute: (name: string, value: string) => void;
  remove: () => void;
};

type ChooserDocument = {
  getElementById: (id: string) => unknown;
  createElement: (tag: "script") => ChooserScriptElement;
  head: { appendChild: (node: ChooserScriptElement) => void } | null;
};

let loading: Promise<void> | null = null;

export function resetDropboxChooserForTests(): void {
  loading = null;
}

/** The key baked in at build time. Empty when the placeholder was not replaced. */
export function readDropboxAppKey(): string {
  const value = import.meta.env.VITE_DROPBOX_APP_KEY;
  return typeof value === "string" ? value.trim() : "";
}

export function dropboxUserMessage(code: DropboxChooserCode): string {
  switch (code) {
    case "missing-key":
      return "DropboxのApp Keyが未設定のため、Dropboxを開けません。\n「復元」からバックアップファイルを選ぶ方法はそのまま使えます。保存データは変更していません。";
    case "loading":
      return "Dropboxの準備がまだ終わっていません。少し待ってから、もう一度「Dropboxから復元」を押してください。\nファイルを選んで復元する方法はそのまま使えます。保存データは変更していません。";
    case "load":
      return "Dropboxの読み込みに失敗しました。通信状況を確認して、もう一度「Dropboxから復元」を押してください。\nファイルを選んで復元する方法はそのまま使えます。保存データは変更していません。";
    case "unsupported":
      return "このブラウザではDropboxの選択画面を開けません。\n「復元」からバックアップファイルを選んでください。保存データは変更していません。";
    case "open":
      return "Dropboxの選択画面を開けませんでした。ポップアップが拒否された可能性があります。もう一度押すか、「復元」からファイルを選んでください。保存データは変更していません。";
    case "none":
      return "Dropboxからファイルを受け取れませんでした。復元は始めていません。もう一度KMBファイルを選び直してください。保存データは変更していません。";
    case "many":
      return "Dropboxから複数のファイルが返されました。復元できるのは1ファイルだけです。やり直してください。保存データは変更していません。";
    case "folder":
      return "フォルダは復元できません。KMBファイルを1つ選んでください。保存データは変更していません。";
    case "name":
    case "extension":
      return "選ばれたファイルはKMBではありません。復元は始めていません。KMBファイルを選び直すか、「復元」からファイルを指定してください。保存データは変更していません。";
    case "link":
      return "Dropboxからファイルの取得先を受け取れませんでした。復元は始めていません。もう一度選び直してください。保存データは変更していません。";
    case "network":
      return "Dropboxからファイルを取得できませんでした。通信状況を確認して、もう一度選んでください。復元は始めていません。保存データは変更していません。";
    case "http":
      return "Dropboxからファイルを取得できませんでした。もう一度「Dropboxから復元」から選び直してください。復元は始めていません。保存データは変更していません。";
    case "abort":
      return "ダウンロードを中断しました。復元は始めていません。もう一度「Dropboxから復元」で選び直してください。保存データは変更していません。";
    case "opfs":
      return "このブラウザでは一時ファイルを保存できないため、Dropboxからの復元を続行できません。\n「復元」からバックアップファイルを選ぶ方法はそのまま使えます。保存データは変更していません。";
    case "storage":
      return "保存できる空きが足りないため、Dropboxからの復元を中断しました。不要なデータを整理してから、もう一度選んでください。保存データは変更していません。";
    default:
      return "Dropboxからの復元を完了できませんでした。保存データは変更していません。";
  }
}

export function readDropboxChooserApi(host: { Dropbox?: DropboxChooserApi } | undefined | null): DropboxChooserApi | null {
  const api = host?.Dropbox;
  if (!api || typeof api.choose !== "function") return null;
  return api;
}

export function isDropboxScriptLoading(): boolean {
  return loading !== null;
}

function scriptNode(doc: ChooserDocument): ChooserScriptElement {
  const script = doc.createElement("script");
  script.id = DROPBOX_SCRIPT_ID;
  script.src = DROPBOX_CHOOSER_SRC;
  script.async = true;
  return script;
}

/** Loads the official script once. A second call reuses the same request. */
export function loadDropboxChooserScript(appKey: string, doc: ChooserDocument, host: { Dropbox?: DropboxChooserApi } | undefined | null): Promise<void> {
  const key = appKey.trim();
  if (!key) return Promise.reject(new DropboxChooserError("missing-key"));
  if (readDropboxChooserApi(host)) return Promise.resolve();
  const existing = doc.getElementById(DROPBOX_SCRIPT_ID);
  if (existing) {
    if (loading) return loading;
    return Promise.reject(new DropboxChooserError("load"));
  }
  if (loading) return loading;
  const parent = doc.head;
  if (!parent) return Promise.reject(new DropboxChooserError("load"));
  const script = scriptNode(doc);
  script.setAttribute("data-app-key", key);
  loading = new Promise<void>((resolve, reject) => {
    script.onload = () => {
      loading = null;
      if (!readDropboxChooserApi(host)) {
        script.remove();
        reject(new DropboxChooserError("load"));
        return;
      }
      resolve();
    };
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new DropboxChooserError("load"));
    };
  });
  parent.appendChild(script);
  return loading;
}

function httpsLink(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 4096) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  return url.toString();
}

/** One KMB file from the Chooser result. Anything else refuses the restore. */
export function describeChooserFiles(files: unknown): { ok: true; file: DropboxChooserFile } | { ok: false; code: DropboxChooserCode } {
  if (!Array.isArray(files)) return { ok: false, code: "none" };
  if (files.length === 0) return { ok: false, code: "none" };
  if (files.length > 1) return { ok: false, code: "many" };
  const item = files[0];
  if (!item || typeof item !== "object") return { ok: false, code: "none" };
  const record = item as { name?: unknown; link?: unknown; bytes?: unknown; isDir?: unknown };
  if (record.isDir === true) return { ok: false, code: "folder" };
  if (typeof record.name !== "string" || record.name.trim() === "" || record.name.includes("/") || record.name.includes("\\")) {
    return { ok: false, code: "name" };
  }
  const name = record.name.trim();
  if (!isBackupFileName(name)) return { ok: false, code: "extension" };
  const link = httpsLink(record.link);
  if (!link) return { ok: false, code: "link" };
  const bytes = typeof record.bytes === "number" && Number.isFinite(record.bytes) && record.bytes >= 0 ? record.bytes : null;
  return { ok: true, file: { name, link, bytes } };
}

export type DropboxDownloadProgress = {
  received: number;
  total: number | null;
};

/** Percent from bytes actually read. Null when the total size is unknown or empty. */
export function downloadPercent(received: number, total: number | null): number | null {
  if (total == null || !Number.isFinite(total) || total <= 0) return null;
  if (!Number.isFinite(received) || received < 0) return null;
  return Math.min(100, Math.floor((received / total) * 100));
}

function contentLength(response: Response): number | null {
  const raw = response.headers.get("content-length");
  if (raw == null || !/^\d+$/.test(raw.trim())) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

function bodyIsEncoded(response: Response): boolean {
  const encoding = response.headers.get("content-encoding");
  return encoding != null && encoding.trim() !== "" && encoding.trim().toLowerCase() !== "identity";
}

/** Content-Length when it describes the bytes we read. Otherwise the Chooser size, if it sent one. */
export function resolveDownloadTotal(response: Response, hinted: number | null): { total: number | null; exact: number | null } {
  if (!bodyIsEncoded(response)) {
    const exact = contentLength(response);
    if (exact != null) return { total: exact, exact };
  }
  if (hinted != null && Number.isFinite(hinted) && hinted >= 0) return { total: hinted, exact: null };
  return { total: null, exact: null };
}

function downloadWasAborted(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  return !!error && typeof error === "object" && (error as { name?: unknown }).name === "AbortError";
}

function storageCode(error: unknown): DropboxChooserCode | null {
  if (error instanceof RestoreStorageError) return error.kind === "quota" ? "storage" : "opfs";
  if (!error || typeof error !== "object") return null;
  const name = (error as { name?: unknown }).name;
  if (name === "QuotaExceededError") return "storage";
  if (name === "NotSupportedError" || name === "SecurityError" || name === "InvalidStateError") return "opfs";
  return null;
}

/** Downloads the direct link and writes each chunk to the restore file. The chunks are not kept. */
export async function downloadChooserFile(
  file: DropboxChooserFile,
  fetchImpl: typeof fetch = fetch,
  onProgress?: (progress: DropboxDownloadProgress) => void,
  signal?: AbortSignal,
  holdId = 0,
  onFlush?: () => void,
): Promise<File> {
  const described = describeChooserFiles([{ name: file.name, link: file.link, bytes: file.bytes ?? undefined, isDir: false }]);
  if (!described.ok) throw new DropboxChooserError(described.code);
  if (signal?.aborted) throw new DropboxChooserError("abort");
  try {
    await estimateRestoreRoom(described.file.bytes);
  } catch (error) {
    const code = storageCode(error);
    if (code) throw new DropboxChooserError(code);
    throw new DropboxChooserError("opfs");
  }
  let response: Response;
  try {
    response = await fetchImpl(described.file.link, signal ? { signal } : undefined);
  } catch (error) {
    throw new DropboxChooserError(downloadWasAborted(error, signal) ? "abort" : "network");
  }
  if (signal?.aborted) throw new DropboxChooserError("abort");
  if (!response.ok) throw new DropboxChooserError("http");
  const { total, exact } = resolveDownloadTotal(response, described.file.bytes);
  let received = 0;
  let written = 0;
  const report = () => onProgress?.({ received, total });
  report();
  const body = response.body;
  if (!body) throw new DropboxChooserError("network");
  let writable: { write: (data: Uint8Array) => Promise<void>; close: () => Promise<void>; abort?: () => Promise<void> };
  let handle: { getFile: () => Promise<File> };
  try {
    const opened = await createRestoreWriter(holdId);
    writable = opened.writable;
    handle = opened.handle;
  } catch (error) {
    const code = storageCode(error);
    throw new DropboxChooserError(code ?? "opfs");
  }
  writeRestoreTrace("書き込み開始", received, total, 0);
  const reader = body.getReader();
  const fail = async (error: unknown): Promise<never> => {
    await reader.cancel().catch(() => {});
    await writable.abort?.().catch(() => {});
    await removeRestoreFile(holdId);
    if (error instanceof DropboxChooserError) throw error;
    const code = storageCode(error);
    if (code) throw new DropboxChooserError(code);
    throw new DropboxChooserError(downloadWasAborted(error, signal) ? "abort" : "network");
  };
  try {
    while (true) {
      if (signal?.aborted) return fail(new DropboxChooserError("abort"));
      const step = await reader.read();
      if (step.done) break;
      const value = step.value;
      if (!value || value.byteLength === 0) continue;
      received += value.byteLength;
      report();
      await writable.write(value);
      written += value.byteLength;
    }
  } catch (error) {
    return fail(error);
  }
  onFlush?.();
  try {
    await writable.close();
  } catch (error) {
    return fail(error);
  }
  writeRestoreTrace("書き込み完了", received, total, written);
  if (signal?.aborted) return fail(new DropboxChooserError("abort"));
  if (exact != null && received !== exact) return fail(new DropboxChooserError("network"));
  if (exact == null && total != null && received < total) return fail(new DropboxChooserError("network"));
  if (written !== received) return fail(new DropboxChooserError("network"));
  writeRestoreTrace("File取得開始", received, total, written);
  let saved: File;
  try {
    saved = await handle.getFile();
  } catch (error) {
    return fail(error);
  }
  if (saved.size !== received) return fail(new DropboxChooserError("network"));
  writeRestoreTrace("File取得完了", saved.size, total ?? saved.size, written);
  return saved;
}

export function currentDropboxChooser(): DropboxChooserApi | null {
  if (typeof window === "undefined") return null;
  return readDropboxChooserApi(window as { Dropbox?: DropboxChooserApi });
}

export function loadDropboxChooser(appKey: string): Promise<void> {
  if (typeof document === "undefined" || !document.head) return Promise.reject(new DropboxChooserError("load"));
  return loadDropboxChooserScript(appKey, document as unknown as ChooserDocument, window as { Dropbox?: DropboxChooserApi });
}
