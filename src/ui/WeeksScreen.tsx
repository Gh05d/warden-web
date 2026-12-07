import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { deleteWeek, findWeek, finishedDays, weekTitle } from '../domain/weeks';
import { ConfirmDialog } from './ConfirmDialog';
import { DayList } from './DayList';
import type { Go } from './screens';
import { useStore } from './useStore';

export function WeeksScreen({ go, notices }: { go: Go; notices: ComponentChildren }) {
  const { doc } = useStore();
  const weeks = [...doc.weeks].reverse();
  return (
    <>
      <header class="bar"><h1 class="label">Weeks</h1></header>
      {notices}
      {weeks.length === 0 && <p class="muted" data-testid="weeks-empty">No weeks yet. Start one on the home screen.</p>}
      <ul class="rows" data-testid="week-list">
        {weeks.map((week) => {
          const done = finishedDays(week) === week.days.length;
          return (
            <li key={week.id}>
              <button type="button" class={`row${done ? ' row-done' : ''}`} data-testid={`week-${week.id}`} onClick={() => go({ screen: 'week', weekId: week.id })}>
                <span class="row-tag">{finishedDays(week)}/{week.days.length}</span>
                <span class="row-body">
                  <span class="row-title">{weekTitle(week)}</span>
                  <span class="row-sub">{week.planName}</span>
                </span>
                <span class="chevron" aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function WeekScreen({ weekId, go, notices }: { weekId: number; go: Go; notices: ComponentChildren }) {
  const { doc, update } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState(false);
  const week = findWeek(doc, weekId);
  const back = <button type="button" class="btn btn-ghost" data-testid="back" onClick={() => go({ screen: 'weeks' })}>‹ Weeks</button>;
  if (!week) {
    return (
      <>
        <header class="bar">{back}</header>
        <p class="notice">This week no longer exists.</p>
      </>
    );
  }
  const remove = () => {
    if (!update((d) => deleteWeek(d, weekId)).ok) { setFailed(true); return; }
    go({ screen: 'weeks' });
  };
  return (
    <>
      <header class="bar">
        {back}
        <div class="bar-title">
          <h1 class="label">{weekTitle(week)}</h1>
          <span class="label muted">{week.planName}</span>
        </div>
      </header>
      {notices}
      <DayList week={week} go={go} back={{ screen: 'week', weekId }} />
      <button type="button" class="btn btn-danger" data-testid="delete-week" onClick={() => setConfirm(true)}>Delete week</button>
      {confirm && (
        <ConfirmDialog text={`Delete ${weekTitle(week)} with everything logged in it?`} yes="Delete" onNo={() => setConfirm(false)} onYes={remove}>
          {failed && <p class="notice notice-alarm" role="alert">Could not save. Nothing was deleted.</p>}
        </ConfirmDialog>
      )}
    </>
  );
}
