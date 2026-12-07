import { expect, test } from 'bun:test';
import { createStore, DOC_KEY } from '../../src/store/appStore';
import { emptyDoc } from '../../src/store/doc';

const mem = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { map: m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const NOW = () => new Date('2026-12-01T10:00:00.000Z');

test('empty storage starts with an empty doc', () => {
  const s = createStore(mem(), NOW);
  expect(s.get()).toEqual(emptyDoc());
  expect(s.startupNotice).toBe('none');
});
test('update writes before notifying', () => {
  const st = mem(); const s = createStore(st, NOW);
  let seen = '';
  s.subscribe(() => { seen = st.map.get(DOC_KEY)!; });
  expect(s.update((d) => ({ ...d, finishedSinceExport: 3 }))).toEqual({ ok: true });
  expect(JSON.parse(seen).finishedSinceExport).toBe(3);
  expect(createStore(st, NOW).get().finishedSinceExport).toBe(3);
});
test('corrupt storage is kept aside, never overwritten silently', () => {
  const st = mem({ [DOC_KEY]: '{broken' }); const s = createStore(st, NOW);
  expect(s.startupNotice).toBe('corrupt_reset');
  expect(s.get()).toEqual(emptyDoc());
  expect(st.map.get(`${DOC_KEY}.corrupt-2026-12-01T10:00:00.000Z`)).toBe('{broken');
});
test('failed write keeps the value in memory and reports it', () => {
  const st = mem(); const s = createStore(st, NOW);
  st.setItem = () => { throw new Error('QuotaExceededError'); };
  let notified = 0; s.subscribe(() => notified++);
  expect(s.update((d) => ({ ...d, finishedSinceExport: 1 }))).toEqual({ ok: false, error: 'write_failed' });
  expect(s.get().finishedSinceExport).toBe(1);
  expect(notified).toBe(1);
});
const spy = (init: Record<string, string>, opts: { failKey?: RegExp; failGet?: boolean } = {}) => {
  const st = mem(init); const writes: string[] = [];
  return { map: st.map, writes,
    getItem: (k: string) => { if (opts.failGet) throw new Error('denied'); return st.getItem(k); },
    setItem: (k: string, v: string) => { if (opts.failKey?.test(k)) throw new Error('quota'); writes.push(k); st.setItem(k, v); } };
};

test('side copy throws: read-only, original stays in DOC_KEY', () => {
  const st = spy({ [DOC_KEY]: '{broken' }, { failKey: /corrupt-/ });
  const s = createStore(st, NOW);
  expect(s.startupNotice).toBe('read_only');
  expect(s.update((d) => ({ ...d, finishedSinceExport: 2 }))).toEqual({ ok: false, error: 'write_failed' });
  expect(s.get().finishedSinceExport).toBe(2);
  expect(st.map.get(DOC_KEY)).toBe('{broken');
});
test('newer version: read-only, nothing written', () => {
  const text = JSON.stringify({ ...emptyDoc(), schema: 99, extra: 1 });
  const st = spy({ [DOC_KEY]: text });
  const s = createStore(st, NOW);
  expect(s.startupNotice).toBe('read_only');
  expect([...st.map.keys()].some((k) => k.includes('corrupt-'))).toBe(false);
  expect(s.update((d) => d)).toEqual({ ok: false, error: 'write_failed' });
  expect(st.map.get(DOC_KEY)).toBe(text);
  expect(st.writes).toEqual([]);
});
test('getItem throws: read-only, setItem never called', () => {
  const st = spy({}, { failGet: true });
  const s = createStore(st, NOW);
  expect(s.startupNotice).toBe('read_only');
  expect(s.update((d) => d)).toEqual({ ok: false, error: 'write_failed' });
  expect(st.writes).toEqual([]);
});
test('corrupt with side copy: DOC_KEY reset, second start is clean', () => {
  const st = mem({ [DOC_KEY]: '{broken' });
  createStore(st, NOW);
  expect(JSON.parse(st.map.get(DOC_KEY)!)).toEqual(emptyDoc());
  const s2 = createStore(st, NOW);
  expect(s2.startupNotice).toBe('none');
  expect([...st.map.keys()].filter((k) => k.includes('corrupt-')).length).toBe(1);
});
test('unsubscribe stops notifications', () => {
  const s = createStore(mem(), NOW);
  let n = 0; const off = s.subscribe(() => n++);
  off(); s.update((d) => d);
  expect(n).toBe(0);
});
