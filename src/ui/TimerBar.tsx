import { formatClock } from '../domain/weeks';
import { unlockAudio } from './sound';
import { useTimer, useTimerStore } from './useTimer';

const PRESETS = [30, 60, 90, 120, 180];

/** The running countdown on every screen; the rest presets only where `showPresets` is set. */
export function TimerBar({ showPresets }: { showPresets: boolean }) {
  const { timer, remaining, expired } = useTimer();
  const store = useTimerStore();
  if (!timer) {
    if (!showPresets) return null;
    return (
      <div class="timer-presets" data-testid="timer-presets">
        <span class="label muted">Rest</span>
        {PRESETS.map((s) => (
          <button
            key={s} type="button" class="btn" data-testid={`timer-preset-${s}`}
            onClick={() => { unlockAudio(); store.start(s, 'Rest'); }}
          >{formatClock(s)}</button>
        ))}
      </div>
    );
  }
  const left = timer.total > 0 ? Math.min(100, (remaining / timer.total) * 100) : 0;
  return (
    <div class={`timer${expired ? ' timer-expired' : ''}`} role="timer" data-testid="timer">
      <div class="timer-track"><div class="timer-fill" style={{ width: `${left}%` }} /></div>
      <div class="timer-row">
        <div class="timer-main">
          <span class="timer-clock" data-testid="timer-clock">{expired ? 'TIME’S UP' : formatClock(remaining)}</span>
          <span class="label muted timer-label">{timer.label}</span>
        </div>
        <button type="button" class="btn" data-testid="timer-add" onClick={() => { unlockAudio(); store.add(30); }}>+0:30</button>
        <button type="button" class="btn btn-primary" data-testid="timer-stop" onClick={() => store.stop()}>{expired ? 'OK' : 'Stop'}</button>
      </div>
    </div>
  );
}
