// Service worker registration and the update rule: a new version is taken over only on the home
// screen, without the finish notice and without a running timer. Entries are saved on every
// keystroke, so a reload never loses data; it would only pull the page away under the user's
// fingers, wipe the finish notice or silence the timer's alarm.
export function shouldApplyUpdate(s: { hasWaiting: boolean; onHome: boolean; finishNoticeVisible: boolean; timerRunning: boolean }): boolean {
  return s.hasWaiting && s.onHome && !s.finishNoticeVisible && !s.timerRunning;
}

export function isStandalone(env: { displayModeStandalone: boolean; navigatorStandalone: boolean | undefined }): boolean {
  return env.displayModeStandalone || env.navigatorStandalone === true;
}

/** Reads the standalone state of the running page (iOS sets the non-standard `navigator.standalone`). */
export function runningStandalone(): boolean {
  return isStandalone({
    displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
}

export interface UpdateState {
  onHome(): boolean;
  finishNoticeVisible(): boolean;
  timerRunning(): boolean;
}

/**
 * Registers ./sw.js after load. Returns `recheck`, to be called whenever the screen, the finish
 * notice or the timer may have changed.
 */
export function registerServiceWorker(state: UpdateState): { recheck(): void } {
  let registration: ServiceWorkerRegistration | null = null;
  // The new worker took control but the reload had to wait.
  let reloadPending = false;
  let reloaded = false;
  const allowed = () => shouldApplyUpdate({
    hasWaiting: true,
    onHome: state.onHome(),
    finishNoticeVisible: state.finishNoticeVisible(),
    timerRunning: state.timerRunning(),
  });
  const reloadIfAllowed = () => {
    if (reloaded || !allowed()) { reloadPending = !reloaded; return; }
    reloaded = true;
    window.location.reload();
  };
  const recheck = () => {
    if (reloadPending) { reloadIfAllowed(); return; }
    const waiting = registration?.waiting ?? null;
    if (waiting && allowed()) waiting.postMessage('SKIP_WAITING');
  };
  if (!('serviceWorker' in navigator)) return { recheck };

  const sw = navigator.serviceWorker;
  // Only a controller replacing an earlier one is an update; the first install must not reload.
  let hadController = sw.controller !== null;
  sw.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }
    reloadIfAllowed();
  });

  // The browser looks for a new sw.js only on navigation; a home-screen app resumed from the
  // background does not navigate, so check when it becomes visible again (silent offline).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration?.update().catch(() => {});
  });

  const watch = (worker: ServiceWorker) => {
    worker.addEventListener('statechange', () => { if (worker.state === 'installed') recheck(); });
  };

  window.addEventListener('load', () => {
    sw.register('./sw.js').then((reg) => {
      registration = reg;
      if (reg.installing) watch(reg.installing);
      reg.addEventListener('updatefound', () => { if (reg.installing) watch(reg.installing); });
      recheck();
    }).catch(() => { /* no service worker: the app still works online */ });
  });

  return { recheck };
}
