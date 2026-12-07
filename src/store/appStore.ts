import { emptyDoc, parseDoc, type Doc } from './doc';

export interface KeyValueStorage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const DOC_KEY = 'warden-web.doc';
export type UpdateResult = { ok: true } | { ok: false; error: 'write_failed' };
export interface AppStore {
  get(): Doc;
  update(fn: (d: Doc) => Doc): UpdateResult;
  subscribe(cb: () => void): () => void;
  readonly startupNotice: 'none' | 'corrupt_reset' | 'read_only';
}

export function createStore(storage: KeyValueStorage, now: () => Date): AppStore {
  let doc = emptyDoc();
  let startupNotice: 'none' | 'corrupt_reset' | 'read_only' = 'none';
  const listeners = new Set<() => void>();

  let readOnly = false;
  let rawText: string | null = null;
  try { rawText = storage.getItem(DOC_KEY); } catch { readOnly = true; }
  if (rawText !== null) {
    const parsed = parseDoc(rawText);
    if (parsed.ok) doc = parsed.doc;
    else if (parsed.error === 'newer_version') readOnly = true;
    else {
      let copied = false;
      try { storage.setItem(`${DOC_KEY}.corrupt-${now().toISOString()}`, rawText); copied = true; } catch { /* no copy */ }
      if (copied) {
        startupNotice = 'corrupt_reset';
        // Replace the unreadable text now so a reload does not make a second side copy.
        try { storage.setItem(DOC_KEY, JSON.stringify(doc)); } catch { /* the side copy exists */ }
      } else readOnly = true;
    }
  }
  if (readOnly) startupNotice = 'read_only';

  return {
    get: () => doc,
    update(fn) {
      doc = fn(doc);
      let result: UpdateResult = readOnly ? { ok: false, error: 'write_failed' } : { ok: true };
      if (!readOnly) try { storage.setItem(DOC_KEY, JSON.stringify(doc)); } catch { result = { ok: false, error: 'write_failed' }; }
      for (const cb of [...listeners]) cb();
      return result;
    },
    subscribe(cb) { listeners.add(cb); return () => { listeners.delete(cb); }; },
    startupNotice,
  };
}
