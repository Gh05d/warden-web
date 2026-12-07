import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { formatDay, localDay } from '../domain/dates';
import { SEEDS } from '../seeds/seeds';
import { DOC_KEY } from '../store/appStore';
import { applyImport, importSummary, markExported } from '../store/backup';
import { parseDoc, type Doc } from '../store/doc';
import { runExport, type ExportResult } from '../store/exportFlow';
import { useStore, useStoreStatus } from './useStore';

const IMPORT_ERROR_TEXT = {
  not_json: 'This is not a backup file.',
  wrong_shape: 'This is not a backup file.',
  newer_version: 'This file comes from a newer version of the app.',
};
const EXPORT_TEXT = {
  shared: 'Backup shared.',
  downloaded: 'File handed to the browser. Check your downloads to make sure it arrived.',
  cancelled: 'Cancelled. Nothing was backed up.',
  confirmed: 'Backup confirmed.',
};
const SAVE_ERROR_TEXT = 'Could not save. Nothing was backed up and nothing was replaced.';

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function BackupScreen({ notices }: { notices: ComponentChildren }) {
  const { doc, update } = useStore();
  const { startupNotice } = useStoreStatus();
  const [saveError, setSaveError] = useState(false);
  const [importError, setImportError] = useState<keyof typeof IMPORT_ERROR_TEXT | null>(null);
  const [pending, setPending] = useState<Doc | null>(null);
  const [imported, setImported] = useState(false);
  const [exportResult, setExportResult] = useState<Exclude<ExportResult, 'failed'> | 'confirmed' | null>(null);

  const clearMessages = () => { setSaveError(false); setImportError(null); setImported(false); setExportResult(null); };

  const doExport = async () => {
    clearMessages();
    const result = await runExport({
      getDoc: () => doc,
      update,
      readStored: () => { try { return localStorage.getItem(DOC_KEY); } catch { return null; } },
      canShare: typeof navigator.canShare === 'function' ? (d) => navigator.canShare(d) : undefined,
      share: (d) => navigator.share(d),
      download,
      now: () => new Date(),
    });
    if (result === 'failed') setSaveError(true); else setExportResult(result);
  };

  const confirmExport = () => {
    if (!update((d) => markExported(d, new Date())).ok) { setSaveError(true); return; }
    setSaveError(false);
    setExportResult('confirmed');
  };

  const onFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';   // the same file can be chosen again
    if (!file) return;
    clearMessages();
    setPending(null);
    if (startupNotice === 'read_only') { setSaveError(true); return; }
    let text: string;
    try { text = await file.text(); } catch { setImportError('not_json'); return; }
    const parsed = parseDoc(text);
    if (!parsed.ok) { setImportError(parsed.error); return; }
    setPending(parsed.doc);
  };

  const confirmImport = () => {
    if (!pending) return;
    if (!update(() => applyImport(pending, new Date())).ok) { setSaveError(true); return; }
    setPending(null);
    setImported(true);
  };

  const summary = pending ? importSummary(doc, pending) : null;

  return (
    <>
      <header class="bar"><h1 class="label">Backup</h1></header>
      {notices}
      <p class="muted">
        Your entries exist only on this device, in this browser. There is no account and no server.
        The backup file is the only copy: keep it somewhere outside the phone.
      </p>
      {saveError && <p class="notice notice-alarm" role="alert" data-testid="backup-error">{SAVE_ERROR_TEXT}</p>}

      <section class="backup-section">
        <h2 class="label">Export</h2>
        <button type="button" class="btn btn-primary" data-testid="export" onClick={doExport}>Save backup</button>
        {exportResult && <p class="notice notice-done" role="status" data-testid="export-result">{EXPORT_TEXT[exportResult]}</p>}
        {exportResult === 'downloaded' && (
          <button type="button" class="btn" data-testid="export-confirm" onClick={confirmExport}>The file arrived</button>
        )}
        <p class="muted" data-testid="last-export">
          {doc.lastExportAt ? `Last backup: ${formatDay(localDay(new Date(doc.lastExportAt)))}` : 'Never backed up.'}
        </p>
      </section>

      <section class="backup-section">
        <h2 class="label">Import</h2>
        <label class="btn backup-file">
          Choose backup file
          <input type="file" accept="application/json,.json" data-testid="import-file" onChange={onFile} />
        </label>
        {importError && <p class="notice notice-alarm" role="alert" data-testid="import-error">{IMPORT_ERROR_TEXT[importError]}</p>}
        {imported && <p class="notice notice-done" role="status" data-testid="import-done">Backup restored.</p>}
        {summary && (
          <div class="notice notice-warn" data-testid="import-summary">
            <p>
              The file has {summary.importedWeeks} weeks and {summary.importedActivities} activities; this device
              has {summary.currentWeeks} weeks and {summary.currentActivities} activities.
              Restoring replaces everything on this device.
            </p>
            <div class="dialog-actions">
              <button type="button" class="btn" data-testid="import-cancel" onClick={() => setPending(null)}>Cancel</button>
              <button type="button" class="btn btn-primary" data-testid="import-confirm" onClick={confirmImport}>Replace</button>
            </div>
          </div>
        )}
      </section>

      <p class="muted version" data-testid="version">Version {__BUILD__} · plans rev. {SEEDS.seedRevision}</p>
    </>
  );
}
