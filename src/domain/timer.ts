/** A countdown is its wall-clock end, so it stays right while the page sleeps in the background. */
export interface TimerState { endsAt: number; total: number; label: string }

export function remainingSeconds(t: TimerState, nowMs: number): number {
  return Math.max(0, Math.ceil((t.endsAt - nowMs) / 1000));
}

export function parseTimer(text: string | null): TimerState | null {
  if (text === null) return null;
  try {
    const t = JSON.parse(text) as Partial<TimerState> | null;
    if (t && Number.isFinite(t.endsAt) && Number.isFinite(t.total) && typeof t.label === 'string') {
      return { endsAt: t.endsAt!, total: t.total!, label: t.label };
    }
  } catch { /* not a timer */ }
  return null;
}

export interface TimerSnapshot { timer: TimerState | null; remaining: number; expired: boolean }
export interface TimerStore {
  get(): TimerSnapshot;
  start(seconds: number, label: string): void;
  /** Adds time to a running countdown; an expired one starts again from now. */
  add(seconds: number): void;
  stop(): void;
  /** Call a few times per second and when the page becomes visible again. */
  tick(): void;
  subscribe(cb: () => void): () => void;
}

export const TIMER_KEY = 'warden-web.timer';
/** An expiry noticed later than this (page was asleep) shows TIME'S UP without sounding the alarm. */
export const ALARM_GRACE_MS = 5000;

export function createTimerStore(env: {
  storage: { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
  now: () => number;
  onExpire: () => void;
  /** Running state changed (for the screen wake lock). */
  onRunning?: (running: boolean) => void;
}): TimerStore {
  const listeners = new Set<() => void>();
  let timer: TimerState | null = null;
  try { timer = parseTimer(env.storage.getItem(TIMER_KEY)); } catch { /* storage blocked: timer lives in memory */ }
  // A countdown found already expired at startup was noticed (or missed) in an earlier page life.
  let alarmed = timer !== null && env.now() >= timer.endsAt;
  let snapshot: TimerSnapshot = { timer: null, remaining: 0, expired: false };

  const compute = (): TimerSnapshot => {
    if (!timer) return { timer: null, remaining: 0, expired: false };
    const remaining = remainingSeconds(timer, env.now());
    return { timer, remaining, expired: remaining === 0 };
  };
  const publish = () => {
    const next = compute();
    if (next.timer === snapshot.timer && next.remaining === snapshot.remaining) return;
    snapshot = next;
    for (const cb of [...listeners]) cb();
  };
  const save = () => {
    try {
      if (timer) env.storage.setItem(TIMER_KEY, JSON.stringify(timer)); else env.storage.removeItem(TIMER_KEY);
    } catch { /* memory only */ }
  };
  const set = (next: TimerState | null) => {
    timer = next;
    alarmed = false;
    save();
    env.onRunning?.(timer !== null);
    publish();
  };
  snapshot = compute();

  return {
    get: () => snapshot,
    start(seconds, label) { set({ endsAt: env.now() + seconds * 1000, total: seconds, label }); },
    add(seconds) {
      if (!timer) return;
      const base = Math.max(timer.endsAt, env.now());
      set({ ...timer, endsAt: base + seconds * 1000, total: timer.total + seconds });
    },
    stop() { set(null); },
    tick() {
      if (!timer) return;
      const late = env.now() - timer.endsAt;
      if (late >= 0 && !alarmed) {
        alarmed = true;
        if (late < ALARM_GRACE_MS) env.onExpire();
      }
      publish();
    },
    subscribe(cb) { listeners.add(cb); return () => { listeners.delete(cb); }; },
  };
}
