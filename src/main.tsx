import { render } from 'preact';
import { createTimerStore } from './domain/timer';
import { registerServiceWorker } from './pwa/update';
import { SEEDS } from './seeds/seeds';
import { validateSeed } from './seeds/validate';
import { createStore, type KeyValueStorage } from './store/appStore';
import { App, type View } from './ui/App';
import { alarm, keepAwake, reacquireWakeLock } from './ui/sound';
import { StoreProvider } from './ui/useStore';
import { TimerProvider } from './ui/useTimer';

validateSeed(SEEDS);

// Reading window.localStorage throws when the browser blocks storage; the store then goes read-only.
let storage: KeyValueStorage & { removeItem(k: string): void };
try {
  storage = window.localStorage;
} catch {
  const unavailable = (): never => { throw new Error('storage unavailable'); };
  storage = { getItem: unavailable, setItem: unavailable, removeItem: unavailable };
}

const store = createStore(storage, () => new Date());
const timer = createTimerStore({ storage, now: () => Date.now(), onExpire: alarm, onRunning: keepAwake });

// Asks the browser not to evict our storage; the answer changes nothing in the app.
void navigator.storage?.persist?.().catch(() => {});

let view: View = { onHome: true, finishNoticeVisible: false };
const updates = registerServiceWorker({
  onHome: () => view.onHome,
  finishNoticeVisible: () => view.finishNoticeVisible,
  timerRunning: () => timer.get().timer !== null,
});
const onViewChange = (v: View) => {
  view = v;
  updates.recheck();
};

setInterval(() => timer.tick(), 250);
timer.subscribe(() => { if (timer.get().timer === null) updates.recheck(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  timer.tick();
  reacquireWakeLock();
});
if (timer.get().timer !== null && !timer.get().expired) keepAwake(true);

render(
  <StoreProvider store={store}>
    <TimerProvider store={timer}>
      <App onViewChange={onViewChange} />
    </TimerProvider>
  </StoreProvider>,
  document.getElementById('app')!,
);
