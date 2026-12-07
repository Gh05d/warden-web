import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { currentWeek, finishedDays, startWeek, weekFinished, weekTitle } from '../domain/weeks';
import { runningStandalone } from '../pwa/update';
import { SEEDS, exerciseBySlug } from '../seeds/seeds';
import { needsBackupReminder } from '../store/backup';
import { ConfirmDialog } from './ConfirmDialog';
import { DayList } from './DayList';
import { PlanPicker } from './PlansScreen';
import type { Go } from './screens';
import { useStore } from './useStore';

export const exerciseName = (slug: string): string => exerciseBySlug(slug)?.name ?? slug;

export function HomeScreen({ go, notices }: { go: Go; notices: ComponentChildren }) {
  const { doc, update } = useStore();
  const [confirmNew, setConfirmNew] = useState(false);
  const plan = SEEDS.plans.find((p) => p.slug === doc.activePlan);
  const week = currentWeek(doc);
  const start = () => { if (plan) update((d) => startWeek(d, plan, exerciseName, new Date())); };

  return (
    <>
      <header class="bar"><h1 class="brand">Warden</h1></header>
      {notices}

      {!runningStandalone() && (
        <p class="notice notice-warn" data-testid="install-hint">
          Install this app so the browser keeps your entries: on iPhone Share → Add to Home Screen,
          on Android the browser menu → Install app.
        </p>
      )}

      {needsBackupReminder(doc) && (
        <button type="button" class="notice notice-warn notice-btn" data-testid="backup-reminder" onClick={() => go({ screen: 'backup' })}>
          {doc.finishedSinceExport} days finished since the last backup. Back up now ›
        </button>
      )}

      {!plan && (
        <>
          <h2 class="label">Choose a plan</h2>
          <PlanPicker onPicked={() => {}} />
        </>
      )}

      {plan && (
        <section class="card" data-testid="active-plan">
          <div class="card-head">
            <span class="label muted">Plan</span>
            <button type="button" class="btn btn-ghost" data-testid="change-plan" onClick={() => go({ screen: 'plans' })}>Change ›</button>
          </div>
          <p class="plan-name">{plan.name}</p>
          {plan.description && <p class="plan-desc">{plan.description}</p>}
        </section>
      )}

      {plan && !week && (
        <button type="button" class="btn btn-primary btn-big" data-testid="start-week" onClick={start}>Start first week</button>
      )}

      {plan && week && (
        <section class="week" data-testid="current-week">
          <div class="week-head">
            <h2 class="label">{weekTitle(week)}</h2>
            <span class="label muted" data-testid="week-progress">{finishedDays(week)}/{week.days.length} days</span>
          </div>
          <div class="track"><div class="track-fill" style={{ width: `${(finishedDays(week) / week.days.length) * 100}%` }} /></div>
          <DayList week={week} go={go} back={{ screen: 'home' }} />
          {weekFinished(week)
            ? <button type="button" class="btn btn-primary btn-big" data-testid="start-week" onClick={start}>Start next week</button>
            : <button type="button" class="btn" data-testid="start-week" onClick={() => setConfirmNew(true)}>Start a new week</button>}
        </section>
      )}

      {confirmNew && (
        <ConfirmDialog
          text="This week still has open days. Start a new week anyway? The open week stays under WEEKS."
          yes="Start" onNo={() => setConfirmNew(false)} onYes={() => { setConfirmNew(false); start(); }}
        />
      )}
    </>
  );
}
