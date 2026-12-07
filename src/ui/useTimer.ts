import { createContext, createElement, type ComponentChildren } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { TimerSnapshot, TimerStore } from '../domain/timer';

const TimerContext = createContext<TimerStore | null>(null);

export function TimerProvider({ store, children }: { store: TimerStore; children: ComponentChildren }) {
  return createElement(TimerContext.Provider, { value: store }, children);
}

export function useTimerStore(): TimerStore {
  const store = useContext(TimerContext);
  if (!store) throw new Error('useTimerStore outside TimerProvider');
  return store;
}

export function useTimer(): TimerSnapshot {
  const store = useTimerStore();
  const [snapshot, setSnapshot] = useState(store.get());
  useEffect(() => {
    setSnapshot(store.get());
    return store.subscribe(() => setSnapshot(store.get()));
  }, [store]);
  return snapshot;
}
