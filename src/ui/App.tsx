import { useEffect, useRef, useState } from 'preact/hooks';
import { ActivitiesScreen } from './ActivitiesScreen';
import { BackupScreen } from './BackupScreen';
import { DayScreen } from './DayScreen';
import { HomeScreen } from './HomeScreen';
import { PlansScreen } from './PlansScreen';
import type { Go, Route } from './screens';
import { TimerBar } from './TimerBar';
import { useStoreStatus } from './useStore';
import { WeekScreen, WeeksScreen } from './WeeksScreen';

const STARTUP_TEXT = {
  corrupt_reset: 'The stored data was damaged and has been set aside. The app starts empty.',
  read_only: 'The stored data cannot be read (newer app version or storage error). Nothing is overwritten and nothing is saved.',
};
const WRITE_FAILED_TEXT = 'Saving failed. Entries only last until the app is closed.';
const AFTER_FINISH_TAP_GUARD_MS = 600;

function Notices() {
  const { startupNotice, writeFailed } = useStoreStatus();
  return (
    <>
      {startupNotice !== 'none' && <p class="notice" role="status" data-testid="startup-notice">{STARTUP_TEXT[startupNotice]}</p>}
      {writeFailed && <p class="notice notice-alarm" role="alert" data-testid="error-banner">{WRITE_FAILED_TEXT}</p>}
    </>
  );
}

interface Finished { outcome: 'day' | 'week'; dayName: string; saved: boolean }

/** Shown on the home screen right after finishing a day; gone after the next navigation or a reload. */
function FinishedBanner({ finished }: { finished: Finished }) {
  return (
    <>
      <div class={`celebrate${finished.outcome === 'week' ? ' celebrate-week' : ''}`} role="status" data-testid="finished-banner">
        <span class="celebrate-mark" aria-hidden="true">✓</span>
        <div>
          <p class="celebrate-title">{finished.outcome === 'week' ? 'Week complete' : 'Day complete'}</p>
          <p class="celebrate-sub">{finished.dayName}</p>
        </div>
      </div>
      {!finished.saved && <p class="notice notice-alarm" role="alert" data-testid="finished-unsaved">The day is finished but could not be saved.</p>}
    </>
  );
}

/** Which tab a route belongs to: a day opened from a week of the WEEKS tab stays there. */
function tabOf(route: Route): 'home' | 'weeks' | 'activities' | 'backup' {
  switch (route.screen) {
    case 'home': case 'plans': return 'home';
    case 'weeks': case 'week': return 'weeks';
    case 'day': return tabOf(route.back);
    default: return route.screen;
  }
}

const TABS: Array<{ tab: ReturnType<typeof tabOf>; label: string; route: Route }> = [
  { tab: 'home', label: 'Home', route: { screen: 'home' } },
  { tab: 'weeks', label: 'Weeks', route: { screen: 'weeks' } },
  { tab: 'activities', label: 'Activities', route: { screen: 'activities' } },
  { tab: 'backup', label: 'Backup', route: { screen: 'backup' } },
];

/** What the update rule needs to know about the visible view. */
export interface View { onHome: boolean; finishNoticeVisible: boolean }

export function App({ onViewChange }: { onViewChange?: (view: View) => void }) {
  const [route, setRoute] = useState<Route>({ screen: 'home' });
  const [finished, setFinished] = useState<Finished | null>(null);
  const onHome = route.screen === 'home';
  const finishNoticeVisible = onHome && finished !== null;
  useEffect(() => { onViewChange?.({ onHome, finishNoticeVisible }); }, [onHome, finishNoticeVisible]);
  const show = (r: Route, f: Finished | null) => { setFinished(f); setRoute(r); window.scrollTo(0, 0); };
  const go: Go = (r) => show(r, null);
  // The second tap of a double tap on FINISH DAY would land on the home screen (a day row or the nav).
  const ignoreTapsUntil = useRef(0);
  const swallowTap = (e: Event) => {
    if (Date.now() < ignoreTapsUntil.current) { e.stopPropagation(); e.preventDefault(); }
  };
  const onFinished = (outcome: 'day' | 'week', dayName: string, saved: boolean) => {
    ignoreTapsUntil.current = Date.now() + AFTER_FINISH_TAP_GUARD_MS;
    show({ screen: 'home' }, { outcome, dayName, saved });
  };
  const notices = <Notices />;
  const active = tabOf(route);
  return (
    <div class="app" onClickCapture={swallowTap}>
      <main class="screen">
        {route.screen === 'home' && <HomeScreen go={go} notices={<>{finished && <FinishedBanner finished={finished} />}{notices}</>} />}
        {route.screen === 'plans' && <PlansScreen go={go} notices={notices} />}
        {route.screen === 'weeks' && <WeeksScreen go={go} notices={notices} />}
        {route.screen === 'week' && <WeekScreen weekId={route.weekId} go={go} notices={notices} />}
        {route.screen === 'day' && (
          <DayScreen
            key={`${route.weekId}-${route.dayIndex}`} weekId={route.weekId} dayIndex={route.dayIndex} back={route.back}
            go={go} onFinished={onFinished} notices={notices}
          />
        )}
        {route.screen === 'activities' && <ActivitiesScreen notices={notices} />}
        {route.screen === 'backup' && <BackupScreen notices={notices} />}
      </main>
      <footer class="dock">
        <TimerBar showPresets={route.screen === 'day'} />
        <nav class="nav" aria-label="Sections">
          {TABS.map((t) => (
            <button
              key={t.tab} type="button" class="nav-tab" data-testid={`nav-${t.tab}`}
              aria-current={active === t.tab ? 'page' : undefined} onClick={() => go(t.route)}
            >{t.label}</button>
          ))}
        </nav>
      </footer>
    </div>
  );
}
