import { describe, expect, test } from 'bun:test';
import { emptyDoc, type Doc } from '../../src/store/doc';
import { exportFileName } from '../../src/store/backup';
import { runExport, type ExportDeps } from '../../src/store/exportFlow';

const NOW = new Date(2026, 11, 1, 12);
const OLD = '2026-11-01T08:00:00.000Z';

function setup(over: Partial<ExportDeps> & { writeOk?: boolean; docOverride?: Partial<Doc> } = {}) {
  let doc: Doc = { ...emptyDoc(), lastExportAt: OLD, finishedSinceExport: 7, ...over.docOverride };
  let stored = JSON.stringify(doc);
  const calls = { share: [] as File[][], download: [] as File[] };
  const deps: ExportDeps = {
    getDoc: () => doc,
    update: (fn) => {
      doc = fn(doc);
      if (over.writeOk === false) return { ok: false, error: 'write_failed' };
      stored = JSON.stringify(doc);
      return { ok: true };
    },
    readStored: () => stored,
    canShare: () => true,
    share: async (d) => { calls.share.push(d.files); },
    download: (f) => { calls.download.push(f); },
    now: () => NOW,
    ...over,
  };
  const wrap = (d: ExportDeps) => ({ deps: d, calls, doc: () => doc, stored: () => stored });
  return wrap(deps);
}

describe('runExport', () => {
  test('share resolves: shared, marked, file is the stored text', async () => {
    const t = setup();
    expect(await runExport(t.deps)).toBe('shared');
    expect(t.doc()).toMatchObject({ lastExportAt: NOW.toISOString(), finishedSinceExport: 0 });
    expect(t.calls.share).toHaveLength(1);
    expect(t.calls.share[0]![0]!.name).toBe(exportFileName(NOW));
    expect(await t.calls.share[0]![0]!.text()).toBe(t.stored());
    expect(t.calls.download).toHaveLength(0);
  });
  test('AbortError: cancelled, previous values restored, no download', async () => {
    const t = setup({ share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } });
    expect(await runExport(t.deps)).toBe('cancelled');
    expect(t.doc()).toMatchObject({ lastExportAt: OLD, finishedSinceExport: 7 });
    expect(t.calls.download).toHaveLength(0);
  });
  test('AbortError restores a null lastExportAt', async () => {
    const t = setup({ docOverride: { lastExportAt: null }, share: async () => { throw new DOMException('x', 'AbortError'); } });
    expect(await runExport(t.deps)).toBe('cancelled');
    expect(t.doc().lastExportAt).toBeNull();
    expect(t.doc().finishedSinceExport).toBe(7);
  });
  test('other share error: downloads the same file, previous values restored', async () => {
    const files: File[][] = [];
    const t = setup({ share: async (d) => { files.push(d.files); throw new DOMException('x', 'NotAllowedError'); } });
    expect(await runExport(t.deps)).toBe('downloaded');
    expect(t.calls.download).toHaveLength(1);
    expect(t.calls.download[0]).toBe(files[0]![0]!);
    expect(t.doc()).toMatchObject({ lastExportAt: OLD, finishedSinceExport: 7 });
  });
  test('canShare missing or false: download, no share', async () => {
    for (const canShare of [undefined, () => false]) {
      const t = setup({ canShare });
      expect(await runExport(t.deps)).toBe('downloaded');
      expect(t.calls.download).toHaveLength(1);
      expect(t.calls.share).toHaveLength(0);
      expect(await t.calls.download[0]!.text()).toContain(NOW.toISOString());   // file is the marked text
      expect(t.doc()).toMatchObject({ lastExportAt: OLD, finishedSinceExport: 7 });
    }
  });
  test('failing save: failed, nothing handed out', async () => {
    const t = setup({ writeOk: false });
    expect(await runExport(t.deps)).toBe('failed');
    expect(t.calls.share).toHaveLength(0);
    expect(t.calls.download).toHaveLength(0);
    expect(t.doc()).toMatchObject({ lastExportAt: OLD, finishedSinceExport: 7 });
  });
  test('share is called before the first await', () => {
    const t = setup();
    const p = runExport(t.deps);
    expect(t.calls.share).toHaveLength(1);
    return p;
  });
});
