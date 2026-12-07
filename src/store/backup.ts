import { localDay } from '../domain/dates';
import type { Doc } from './doc';

export function exportFileName(now: Date): string {
  return `warden-backup-${localDay(now)}.json`;
}

export function markExported(doc: Doc, now: Date): Doc {
  return { ...doc, lastExportAt: now.toISOString(), finishedSinceExport: 0 };
}

export function applyImport(imported: Doc, now: Date): Doc {
  return markExported(imported, now);
}

export interface ImportSummary { currentWeeks: number; importedWeeks: number; currentActivities: number; importedActivities: number }

export function importSummary(current: Doc, imported: Doc): ImportSummary {
  return {
    currentWeeks: current.weeks.length, importedWeeks: imported.weeks.length,
    currentActivities: current.activities.length, importedActivities: imported.activities.length,
  };
}

/** Finished days since the last backup from which the home screen asks for one. */
export const BACKUP_REMINDER_AFTER = 5;
export const needsBackupReminder = (doc: Doc): boolean => doc.finishedSinceExport >= BACKUP_REMINDER_AFTER;

/** The share sheet when the browser can share this file (iOS), otherwise a download. */
export function exportMethod(nav: { canShare?: (data: { files: File[] }) => boolean }, file: File): 'share' | 'download' {
  return typeof nav.canShare === 'function' && nav.canShare({ files: [file] }) ? 'share' : 'download';
}
