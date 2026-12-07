import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { activityFacts, addActivity, deleteActivity, sortedActivities } from '../domain/activities';
import { localDay, stepDay, weekdayLabel } from '../domain/dates';
import { parseKm, parseMinutes } from '../domain/numberInput';
import { SEEDS } from '../seeds/seeds';
import type { ActivityEntry } from '../store/doc';
import { ConfirmDialog } from './ConfirmDialog';
import { useStore } from './useStore';

const TEXT_INPUT = { type: 'text', autocomplete: 'off', autocorrect: 'off' } as const;
/** Only a run has a distance. */
const DISTANCE_SLUG = 'run';

export function ActivitiesScreen({ notices }: { notices: ComponentChildren }) {
  const { doc, update } = useStore();
  const today = localDay(new Date());
  const [slug, setSlug] = useState(SEEDS.activities[0]?.slug ?? '');
  const [day, setDay] = useState(today);
  const [minutes, setMinutes] = useState('');
  const [km, setKm] = useState('');
  const [note, setNote] = useState('');
  const [failed, setFailed] = useState(false);
  const [toDelete, setToDelete] = useState<ActivityEntry | null>(null);

  const withDistance = slug === DISTANCE_SLUG;
  const parsedMinutes = parseMinutes(minutes);
  const parsedKm = withDistance ? parseKm(km) : null;
  const valid = parsedMinutes !== 'invalid' && parsedKm !== 'invalid';

  const add = () => {
    const activity = SEEDS.activities.find((a) => a.slug === slug);
    if (!activity || parsedMinutes === 'invalid' || parsedKm === 'invalid') return;
    const ok = update((d) => addActivity(d, { slug, name: activity.name, day, minutes: parsedMinutes, km: parsedKm, note: note.trim() })).ok;
    setFailed(!ok);
    if (ok) { setMinutes(''); setKm(''); setNote(''); setDay(today); }
  };

  return (
    <>
      <header class="bar"><h1 class="label">Activities</h1></header>
      {notices}

      <section class="form" data-testid="activity-form">
        <div class="chips" role="group" aria-label="Activity">
          {SEEDS.activities.map((a) => (
            <button key={a.slug} type="button" class="chip" aria-pressed={a.slug === slug} data-testid={`activity-type-${a.slug}`} onClick={() => setSlug(a.slug)}>
              {a.name}
            </button>
          ))}
        </div>
        <div class="stepper">
          <button type="button" class="btn" aria-label="Previous day" data-testid="day-prev" onClick={() => setDay(stepDay(day, -1, today))}>‹</button>
          <span class="stepper-value" data-testid="activity-day">{day === today ? `TODAY · ${weekdayLabel(day)}` : weekdayLabel(day)}</span>
          <button type="button" class="btn" aria-label="Next day" data-testid="day-next" disabled={day >= today} onClick={() => setDay(stepDay(day, 1, today))}>›</button>
        </div>
        <div class={withDistance ? 'set-fields' : ''}>
          <label class="num">
            <input
              {...TEXT_INPUT} inputMode="numeric" class="num-input" data-testid="activity-minutes" aria-label="Duration in minutes"
              aria-invalid={parsedMinutes === 'invalid'} value={minutes} onInput={(e) => setMinutes(e.currentTarget.value)}
            />
            <span class="num-unit" aria-hidden="true">min</span>
          </label>
          {withDistance && (
            <label class="num">
              <input
                {...TEXT_INPUT} inputMode="decimal" class="num-input" data-testid="activity-km" aria-label="Distance in kilometres"
                aria-invalid={parsedKm === 'invalid'} value={km} onInput={(e) => setKm(e.currentTarget.value)}
              />
              <span class="num-unit" aria-hidden="true">km</span>
            </label>
          )}
        </div>
        <input
          {...TEXT_INPUT} class="field-input" data-testid="activity-note" aria-label="Note" placeholder="Note (optional)" maxLength={200}
          value={note} onInput={(e) => setNote(e.currentTarget.value)}
        />
        {failed && <p class="notice notice-alarm" role="alert">Could not save the activity.</p>}
        <button type="button" class="btn btn-primary btn-big" data-testid="activity-add" disabled={!valid} onClick={add}>Add activity</button>
      </section>

      {doc.activities.length === 0 && <p class="muted" data-testid="activities-empty">Nothing logged yet.</p>}
      <ul class="rows" data-testid="activity-list">
        {sortedActivities(doc).map((a) => (
          <li key={a.id} class="row row-static" data-testid={`activity-${a.id}`}>
            <span class="row-body">
              <span class="row-title">{a.name}{activityFacts(a) && <span class="row-facts"> · {activityFacts(a)}</span>}</span>
              <span class="row-sub">{weekdayLabel(a.day)}{a.note && ` · ${a.note}`}</span>
            </span>
            <button type="button" class="btn btn-icon" aria-label={`Delete ${a.name} ${weekdayLabel(a.day)}`} data-testid={`activity-delete-${a.id}`} onClick={() => setToDelete(a)}>×</button>
          </li>
        ))}
      </ul>

      {toDelete && (
        <ConfirmDialog
          text={`Delete ${toDelete.name}, ${weekdayLabel(toDelete.day)}?`} yes="Delete" onNo={() => setToDelete(null)}
          onYes={() => { update((d) => deleteActivity(d, toDelete.id)); setToDelete(null); }}
        />
      )}
    </>
  );
}
