import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { APP_UPDATED_LABEL, APP_VERSION } from "@/lib/portfolio/app-version";
import { measureStorage } from "@/lib/portfolio/db";
import {
  BROWSER_ESTIMATE_NOTES,
  formatBytes,
  formatCheckedAt,
  storageRatio,
  type StorageSnapshot,
} from "@/lib/portfolio/storage-usage";
import { dropboxRestoreBlocked } from "@/lib/portfolio/dropbox-download";
import { deleteIdleRestoreTemps, listRestoreTemps, restoreHoldActive, summarizeRestoreTemps, type RestoreTempReport } from "@/lib/portfolio/dropbox-opfs";

function Amount({ value, pending }: { value: number | null; pending: boolean }) {
  if (pending) return <span className="text-ink-muted">計測しています</span>;
  return <span className="tabular-nums">{value === null ? "取得できません" : formatBytes(value)}</span>;
}

export function StorageDialog({
  open,
  onOpenChange,
  cssFx,
  onToggleCssFx,
  gifMotion,
  onToggleGifMotion,
  resetDisabled,
  onAskReset,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cssFx: boolean;
  onToggleCssFx: () => void;
  gifMotion: boolean;
  onToggleGifMotion: () => void;
  resetDisabled: boolean;
  onAskReset: (rect: DOMRect) => void;
}) {
  const [snapshot, setSnapshot] = useState<StorageSnapshot | null>(null);
  const [temps, setTemps] = useState<RestoreTempReport | null>(null);
  const [measuring, setMeasuring] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteNote, setDeleteNote] = useState<string | null>(null);

  const reload = () => {
    let cancelled = false;
    setMeasuring(true);
    setSnapshot(null);
    setTemps(null);
    setAskDelete(false);
    setDeleteNote(null);
    void Promise.all([measureStorage(), listRestoreTemps()]).then(([next, files]) => {
      if (cancelled) return;
      setSnapshot(next);
      setTemps(files);
      setMeasuring(false);
    });
    return () => {
      cancelled = true;
    };
  };

  useEffect(() => {
    if (!open) return;
    return reload();
  }, [open]);

  const usage = snapshot?.browser.usage ?? null;
  const quota = snapshot?.browser.quota ?? null;
  const ratio = storageRatio(usage, quota);
  const remaining = usage !== null && quota !== null ? Math.max(0, quota - usage) : null;
  const appTotal =
    snapshot?.app == null
      ? null
      : snapshot.app.originals + snapshot.app.thumbs + (snapshot.app.meta ?? 0);
  const summary = temps?.listed ? summarizeRestoreTemps(temps.files) : null;
  const restoreBusy = restoreHoldActive() || dropboxRestoreBlocked();
  const canDelete = !!summary && summary.idleCount > 0 && !restoreBusy && !deleting;

  const removeIdleTemps = async () => {
    if (!temps?.listed || restoreBusy) return;
    const names = temps.files.filter((file) => !file.active).map((file) => file.name);
    setDeleting(true);
    setDeleteNote(null);
    const result = await deleteIdleRestoreTemps(names);
    setDeleting(false);
    setAskDelete(false);
    if (result.stopped && result.deleted === 0) {
      setDeleteNote("削除できませんでした。復元で使用中のファイルは残しています。画像やメタデータは変更していません。");
    } else if (result.stopped) {
      setDeleteNote(`途中で削除を止めました。削除できたのは${result.deleted}件、${formatBytes(result.bytes)}です。画像やメタデータは変更していません。`);
    } else {
      setDeleteNote(`${result.deleted}件、${formatBytes(result.bytes)}の一時ファイルを削除しました。画像やメタデータは変更していません。`);
    }
    setMeasuring(true);
    const [next, files] = await Promise.all([measureStorage(), listRestoreTemps()]);
    setSnapshot(next);
    setTemps(files);
    setMeasuring(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="storage-sheet">
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <Dialog.Title className="font-medium">詳細</Dialog.Title>
              <Dialog.Description className="text-sm text-ink-muted">
                アプリのバージョンと、ブラウザが示している保存容量の目安です。実際に保存できる量を保証するものではありません。
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="quiet">閉じる</Button>
            </Dialog.Close>
          </div>
          <div className="space-y-4 px-4 py-4 text-sm">
            <section className="space-y-1">
              <h2 className="font-medium">バージョン</h2>
              <p className="tabular-nums">{APP_VERSION}</p>
              <p>{APP_UPDATED_LABEL}</p>
            </section>
            {measuring ? <p className="text-ink-muted">容量を計測しています。</p> : null}
            <section className="space-y-2">
              <h2 className="font-medium">このアプリの使用量</h2>
              <p className="text-xs text-ink-faint">今開いているタブの保存データだけを、アプリ側で集計しています。</p>
              {snapshot?.app ? (
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                  <dt>画像・動画</dt>
                  <dd className="text-right">
                    <Amount value={snapshot.app.originals} pending={false} />
                  </dd>
                  <dt className="text-ink-muted">サムネイル</dt>
                  <dd className="text-right text-ink-muted">
                    <Amount value={snapshot.app.thumbs} pending={false} />
                  </dd>
                  <dt className="text-ink-muted">メタデータ（概算）</dt>
                  <dd className="text-right text-ink-muted">
                    <Amount value={snapshot.app.meta} pending={false} />
                  </dd>
                  <dt>合計</dt>
                  <dd className="text-right">
                    <Amount value={appTotal} pending={false} />
                  </dd>
                </dl>
              ) : measuring ? null : (
                <p>取得できません</p>
              )}
              <p className="text-xs text-ink-faint">
                画像・動画は元ファイル、サムネイルは一覧用の別データです。同じファイルを二重には数えていません。合計にデータベースの管理領域は含みません。
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-medium">ブラウザの保存容量の目安</h2>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                <dt>使用量（推定）</dt>
                <dd className="text-right">
                  <Amount value={usage} pending={!snapshot} />
                </dd>
                <dt>保存可能容量（推定）</dt>
                <dd className="text-right">
                  <Amount value={quota} pending={!snapshot} />
                </dd>
                <dt>残り容量の目安</dt>
                <dd className="text-right">
                  <Amount value={remaining} pending={!snapshot} />
                </dd>
              </dl>
              {ratio === null ? (
                <p className="text-ink-muted">{snapshot ? "使用率は取得できません" : "使用率を計測しています"}</p>
              ) : (
                <div
                  className="storage-bar"
                  role="meter"
                  aria-label="ブラウザの保存容量の使用率"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(Math.min(ratio, 1) * 100)}
                >
                  <span style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
                </div>
              )}
              {BROWSER_ESTIMATE_NOTES.map((note) => (
                <p key={note} className="text-xs text-ink-faint">
                  {note}
                </p>
              ))}
            </section>
            <section className="space-y-2">
              <h2 className="font-medium">Dropbox復元の一時ファイル</h2>
              {temps == null ? (
                <p className="text-ink-muted">一時ファイルを確認しています。</p>
              ) : !temps.listed ? (
                <p>一覧を取得できません。削除はしません。</p>
              ) : summary && summary.count === 0 ? (
                <p>一時ファイルはありません。</p>
              ) : summary ? (
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                  <dt>ファイル数</dt>
                  <dd className="text-right tabular-nums">{summary.count}件</dd>
                  <dt>合計容量</dt>
                  <dd className="text-right tabular-nums">{formatBytes(summary.bytes)}</dd>
                  <dt>削除できる数</dt>
                  <dd className="text-right tabular-nums">{summary.idleCount}件</dd>
                  <dt>削除できる容量</dt>
                  <dd className="text-right tabular-nums">{formatBytes(summary.idleBytes)}</dd>
                </dl>
              ) : null}
              {restoreBusy ? <p className="text-xs text-ink-faint">復元で使用中のファイルは削除しません。</p> : null}
              {canDelete && !askDelete ? (
                <Button variant="quiet" onClick={() => setAskDelete(true)}>
                  不要な一時ファイルを削除
                </Button>
              ) : null}
              {askDelete && summary ? (
                <div className="space-y-2">
                  <p>
                    削除するのは{summary.idleCount}件、{formatBytes(summary.idleBytes)}です。画像・動画・メモ・タグ・フォルダは削除しません。
                  </p>
                  <div className="flex gap-2">
                    <Button variant="quiet" disabled={deleting} onClick={() => setAskDelete(false)}>
                      やめる
                    </Button>
                    <Button disabled={deleting || !canDelete} onClick={() => void removeIdleTemps()}>
                      {deleting ? "削除しています" : "削除する"}
                    </Button>
                  </div>
                </div>
              ) : null}
              {deleteNote ? <p className="text-xs text-ink-faint">{deleteNote}</p> : null}
            </section>
            <p className="text-xs text-ink-faint">最終確認 {snapshot ? formatCheckedAt(snapshot.measuredAt) : "計測しています"}</p>
            <section className="space-y-3 border-t border-line pt-4">
              <h2 className="font-medium">表示</h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={cssFx ? "detail-fx-switch is-on" : "detail-fx-switch"}
                  role="switch"
                  aria-checked={cssFx}
                  onClick={onToggleCssFx}
                >
                  CSS演出
                  <span>{cssFx ? "オン" : "オフ"}</span>
                </button>
                <Button variant="quiet" aria-pressed={gifMotion} onClick={onToggleGifMotion}>
                  {gifMotion ? "サムネイルgif▶️" : "サムネイルgif⏸️"}
                </Button>
              </div>
              <div className="border-t border-line pt-3">
                <button
                  type="button"
                  className="detail-reset"
                  data-spot-trigger=""
                  disabled={resetDisabled}
                  onClick={(event) => onAskReset(event.currentTarget.getBoundingClientRect())}
                >
                  現在のタブを初期化
                </button>
              </div>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
