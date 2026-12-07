import { exportFileName, exportMethod, markExported } from './backup';
import type { Doc } from './doc';
import type { AppStore } from './appStore';

export type ExportResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

export interface ExportDeps {
  getDoc: () => Doc;
  update: AppStore['update'];
  readStored: () => string | null;
  canShare?: (data: { files: File[] }) => boolean;
  share: (data: { files: File[] }) => Promise<void>;
  download: (file: File) => void;
  now: () => Date;
}

/**
 * Marks the document as exported, then hands out exactly the stored text. Only a resolved share keeps
 * the mark; after a download the previous values are restored until the user confirms the file arrived.
 * Everything up to the share() call is synchronous: iOS only opens the share sheet inside the tap's call stack.
 */
export function runExport(deps: ExportDeps): Promise<ExportResult> {
  const { lastExportAt, finishedSinceExport } = deps.getDoc();
  const restore = () => { deps.update((d) => ({ ...d, lastExportAt, finishedSinceExport })); };
  const now = deps.now();
  if (!deps.update((d) => markExported(d, now)).ok) { restore(); return Promise.resolve('failed'); }
  const text = deps.readStored();
  if (text === null) { restore(); return Promise.resolve('failed'); }
  const file = new File([text], exportFileName(now), { type: 'application/json' });
  if (exportMethod({ canShare: deps.canShare }, file) === 'download') {
    deps.download(file);
    restore();   // an unconfirmed download is not a backup; the screen offers a confirm button
    return Promise.resolve('downloaded');
  }
  return deps.share({ files: [file] }).then<ExportResult, ExportResult>(
    () => 'shared',
    (e: unknown): ExportResult => {
      if ((e as { name?: string } | null)?.name === 'AbortError') { restore(); return 'cancelled'; }
      deps.download(file);
      restore();
      return 'downloaded';
    },
  );
}
