import { expect, test } from 'bun:test';
import { startWeek } from '../../src/domain/weeks';
import { applyImport, exportFileName, importSummary, needsBackupReminder } from '../../src/store/backup';
import { CURRENT_SCHEMA, emptyDoc, parseDoc, type Doc } from '../../src/store/doc';
import { PLAN, name } from '../fixtures';

const doc = (): Doc => startWeek(emptyDoc(), PLAN, name, new Date('2026-12-01T08:00:00'));
const mutate = (fn: (d: any) => void): string => { const d = JSON.parse(JSON.stringify(doc())); fn(d); return JSON.stringify(d); };

test('parseDoc accepts the empty and a filled document', () => {
  expect(parseDoc(JSON.stringify(emptyDoc()))).toEqual({ ok: true, doc: emptyDoc() });
  expect(parseDoc(JSON.stringify(doc())).ok).toBe(true);
});

test('parseDoc tells apart broken text, wrong shapes and newer versions', () => {
  expect(parseDoc('{')).toEqual({ ok: false, error: 'not_json' });
  expect(parseDoc('[]')).toEqual({ ok: false, error: 'wrong_shape' });
  expect(parseDoc(JSON.stringify({ ...emptyDoc(), schema: CURRENT_SCHEMA + 1 }))).toEqual({ ok: false, error: 'newer_version' });
  expect(parseDoc(JSON.stringify({ schema: 1 }))).toEqual({ ok: false, error: 'wrong_shape' });
});

test('parseDoc rejects documents the app could not render', () => {
  const bad = [
    mutate((d) => { d.weeks[0].days[0].exercises[1].entries.pop(); }),               // entries do not match sets
    mutate((d) => { d.weeks[0].days[0].exercises[0].entries.push({ weight: 1, reps: 1 }); }),   // timed exercise with entries
    mutate((d) => { d.weeks[0].days[0].exercises[1].entries[0].weight = '40'; }),
    mutate((d) => { d.weeks[0].days[0].finishedAt = '2026-12-01T10:00:00.000Z'; }),   // finishedAt without finishedDay
    mutate((d) => { d.weeks.push(d.weeks[0]); }),                                     // duplicate week id
    mutate((d) => { d.activities.push({ id: 1, slug: 'run', name: 'Running', day: '1.12.2026', minutes: null, km: null, note: '' }); }),
    mutate((d) => { d.finishedSinceExport = -1; }),
  ];
  for (const text of bad) expect(parseDoc(text)).toEqual({ ok: false, error: 'wrong_shape' });
});

test('backup helpers', () => {
  const now = new Date(2026, 11, 7, 9, 0);
  expect(exportFileName(now)).toBe('warden-backup-2026-12-07.json');
  const imported = applyImport({ ...doc(), finishedSinceExport: 9 }, now);
  expect(imported.finishedSinceExport).toBe(0);
  expect(imported.lastExportAt).toBe(now.toISOString());
  expect(importSummary(emptyDoc(), doc())).toEqual({ currentWeeks: 0, importedWeeks: 1, currentActivities: 0, importedActivities: 0 });
  expect(needsBackupReminder({ ...emptyDoc(), finishedSinceExport: 4 })).toBe(false);
  expect(needsBackupReminder({ ...emptyDoc(), finishedSinceExport: 5 })).toBe(true);
});
