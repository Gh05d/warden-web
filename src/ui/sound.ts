// Timer alarm (beeps + vibration) and the screen wake lock. Everything here is best effort:
// browsers that lack a feature, or refuse it, simply do without.
let ctx: AudioContext | null = null;

/** Call from a tap: browsers only let audio start after a user gesture. */
export function unlockAudio(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* silent timer */ }
}

export function alarm(): void {
  try { navigator.vibrate?.([0, 300, 150, 300, 150, 300]); } catch { /* no vibration */ }
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const at = t0 + i * 0.4;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.32);
    }
  } catch { /* silent timer */ }
}

type Sentinel = { release(): Promise<void> };
let lock: Sentinel | null = null;
let wanted = false;

/** Keeps the screen on while a countdown runs, so the page is awake to sound the alarm. */
export function keepAwake(on: boolean): void {
  wanted = on;
  if (!on) {
    void lock?.release().catch(() => {});
    lock = null;
    return;
  }
  if (lock || document.visibilityState !== 'visible') return;
  const wakeLock = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<Sentinel> } }).wakeLock;
  wakeLock?.request('screen').then((s) => { if (wanted) lock = s; else void s.release().catch(() => {}); }).catch(() => {});
}

/** The browser drops the lock when the page is hidden; take it again on return. */
export function reacquireWakeLock(): void {
  lock = null;
  if (wanted) keepAwake(true);
}
