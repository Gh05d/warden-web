import { createContext, createElement, type ComponentChildren } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { AppStore } from '../store/appStore';
import type { Doc } from '../store/doc';

interface StoreState {
  doc: Doc;
  update: AppStore['update'];
  startupNotice: AppStore['startupNotice'];
  /** The most recent write failed; cleared by the next successful one. */
  writeFailed: boolean;
}

const StoreContext = createContext<StoreState | null>(null);

export function StoreProvider({ store, children }: { store: AppStore; children: ComponentChildren }) {
  const [doc, setDoc] = useState(store.get());
  const [writeFailed, setWriteFailed] = useState(false);
  useEffect(() => store.subscribe(() => setDoc(store.get())), [store]);
  const update: AppStore['update'] = (fn) => {
    const result = store.update(fn);
    setWriteFailed(!result.ok);
    return result;
  };
  const value: StoreState = { doc, update, startupNotice: store.startupNotice, writeFailed };
  return createElement(StoreContext.Provider, { value }, children);
}

function useStoreState(): StoreState {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

export function useStore(): { doc: Doc; update: AppStore['update'] } {
  const { doc, update } = useStoreState();
  return { doc, update };
}

export function useStoreStatus(): { startupNotice: AppStore['startupNotice']; writeFailed: boolean } {
  const { startupNotice, writeFailed } = useStoreState();
  return { startupNotice, writeFailed };
}
