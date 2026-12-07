import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { parseReps, parseWeight } from '../domain/numberInput';
import { youtubeWatchUrl } from '../domain/video';
import {
  dayLabel, findDay, findWeek, finishDay, formatClock, formatEntries, formatPrescription, groupByCircuit,
  lastEntries, setEntry, setExerciseDone, weekTitle, type FinishOutcome,
} from '../domain/weeks';
import { exerciseBySlug } from '../seeds/seeds';
import type { DayExercise, SetEntry } from '../store/doc';
import { NumberField } from './NumberField';
import type { Go, Route } from './screens';
import { unlockAudio } from './sound';
import { useStore } from './useStore';
import { useTimerStore } from './useTimer';

const OPEN_EXERCISES = 'There are still exercises open.';

function ExerciseCard({ ex, index, last, onEntry, onDone }: {
  ex: DayExercise; index: number; last: SetEntry[] | null;
  onEntry: (setIndex: number, patch: Partial<SetEntry>) => void; onDone: (done: boolean) => void;
}) {
  const [open, setOpen] = useState(!ex.done);
  const [info, setInfo] = useState(false);
  const timer = useTimerStore();
  const seed = exerciseBySlug(ex.slug);
  const video = youtubeWatchUrl(seed?.video);
  const seconds = ex.seconds;
  return (
    <li class={`exercise${ex.done ? ' exercise-done' : ''}`} data-testid={`ex-${index}`}>
      <button type="button" class="exercise-head" aria-expanded={open} data-testid={`ex-head-${index}`} onClick={() => setOpen(!open)}>
        <span class="exercise-name">{ex.done && <span class="tick" aria-hidden="true">✓ </span>}{ex.name}</span>
        <span class="exercise-target">{formatPrescription(ex)}</span>
      </button>
      {open && (
        <div class="exercise-body">
          {ex.hint && <p class="exercise-hint">{ex.hint}</p>}
          {(video || seed?.description || seconds !== null) && (
            <div class="exercise-links">
              {seconds !== null && (
                <button
                  type="button" class="btn btn-small btn-outline" data-testid={`ex-timer-${index}`}
                  onClick={() => { unlockAudio(); timer.start(seconds, ex.name); }}
                >Start {formatClock(seconds)}</button>
              )}
              {video && <a class="btn btn-small" href={video} target="_blank" rel="noopener noreferrer">Video ↗</a>}
              {seed?.description && (
                <button type="button" class="btn btn-small" aria-expanded={info} data-testid={`ex-info-${index}`} onClick={() => setInfo(!info)}>
                  {info ? 'Hide info' : 'Info'}
                </button>
              )}
            </div>
          )}
          {info && seed?.description && <p class="exercise-info">{seed.description}</p>}
          {ex.entries.length > 0 && (
            <ul class="sets">
              {ex.entries.map((entry, set) => (
                <li class="set-row" key={set}>
                  <span class="set-no label">{set + 1}</span>
                  <div class="set-fields">
                    <NumberField
                      testId={`w-${index}-${set}`} label={`${ex.name} set ${set + 1} weight`} unit="kg" mode="decimal"
                      initial={entry.weight} placeholder={last?.[set]?.weight != null ? String(last[set].weight) : undefined}
                      parse={parseWeight} onValue={(weight) => { if (weight !== entry.weight) onEntry(set, { weight }); }}
                    />
                    <NumberField
                      testId={`r-${index}-${set}`} label={`${ex.name} set ${set + 1} reps`} unit="reps" mode="numeric"
                      initial={entry.reps} placeholder={last?.[set]?.reps != null ? String(last[set].reps) : undefined}
                      parse={parseReps} onValue={(reps) => { if (reps !== entry.reps) onEntry(set, { reps }); }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {last && <p class="set-last" data-testid={`last-${index}`}>Last time: {formatEntries(last)}</p>}
          <button
            type="button" class={`btn complete${ex.done ? ' complete-done' : ''}`} aria-pressed={ex.done} data-testid={`ex-done-${index}`}
            onClick={() => { onDone(!ex.done); if (!ex.done) setOpen(false); }}
          >{ex.done ? 'Completed' : 'Mark complete'}</button>
        </div>
      )}
    </li>
  );
}

export function DayScreen({ weekId, dayIndex, back, go, onFinished, notices }: {
  weekId: number; dayIndex: number; back: Route; go: Go;
  onFinished: (outcome: 'day' | 'week', dayName: string, saved: boolean) => void; notices: ComponentChildren;
}) {
  const { doc, update } = useStore();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const week = findWeek(doc, weekId);
  const day = findDay(doc, weekId, dayIndex);
  const backButton = <button type="button" class="btn btn-ghost" data-testid="back" onClick={() => go(back)}>‹ Back</button>;
  if (!week || !day) {
    return (
      <>
        <header class="bar">{backButton}</header>
        <p class="notice">This day no longer exists.</p>
      </>
    );
  }

  const finish = () => {
    let outcome: FinishOutcome = 'open';
    const result = update((d) => {
      const r = finishDay(d, weekId, dayIndex, new Date());
      outcome = r.outcome;
      return r.doc;
    });
    // TypeScript cannot see the assignment inside the callback.
    const o = outcome as FinishOutcome;
    if (o === 'open') setMessage({ text: OPEN_EXERCISES, error: true });
    else if (o === 'updated') setMessage({ text: 'Day updated.', error: false });
    else onFinished(o, day.name, result.ok);
  };

  return (
    <>
      <header class="bar">
        {backButton}
        <div class="bar-title">
          <h1 class="label">{day.name}</h1>
          <span class="label muted">{weekTitle(week)} · {dayLabel(day)} · {week.planName}</span>
        </div>
      </header>
      {notices}

      {day.equipment.length > 0 && (
        <p class="equipment" data-testid="equipment"><span class="label muted">Set out </span>{day.equipment.join(' · ')}</p>
      )}

      <div class="groups">
        {groupByCircuit(day.exercises).map((group) => {
        const cards = group.exercises.map(({ ex, index }) => (
          <ExerciseCard
            key={index} ex={ex} index={index} last={ex.entries.length > 0 ? lastEntries(doc, weekId, dayIndex, ex.slug) : null}
            onEntry={(set, patch) => { update((d) => setEntry(d, weekId, dayIndex, index, set, patch)); }}
            onDone={(done) => { setMessage(null); update((d) => setExerciseDone(d, weekId, dayIndex, index, done)); }}
          />
        ));
        const first = group.exercises[0].index;
        return group.circuitRounds !== null
          ? (
            <section class="circuit" key={first}>
              <h2 class="label circuit-head">Circuit · {group.circuitRounds} rounds</h2>
              <ul class="exercises">{cards}</ul>
            </section>
          )
          : <ul class="exercises" key={first}>{cards}</ul>;
        })}
      </div>

      {message && (
        <p class={`notice ${message.error ? 'notice-alarm' : 'notice-done'}`} role={message.error ? 'alert' : 'status'} data-testid="day-message">
          {message.text}
        </p>
      )}
      <button type="button" class="btn btn-primary btn-big" data-testid="finish-day" onClick={finish}>
        {day.finishedAt === null ? 'Finish day' : 'Update day'}
      </button>
    </>
  );
}
