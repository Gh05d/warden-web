import { formatDayShort } from '../domain/dates';
import { dayLabel, doneExercises } from '../domain/weeks';
import type { Week } from '../store/doc';
import type { Go, Route } from './screens';

/** The days of a week; a tap opens the day and `back` is where its back button returns to. */
export function DayList({ week, go, back }: { week: Week; go: Go; back: Route }) {
  return (
    <ul class="rows" data-testid="day-list">
      {week.days.map((day) => {
        const finished = day.finishedDay !== null;
        const done = doneExercises(day);
        const status = finished ? `✓ ${formatDayShort(day.finishedDay!)}`
          : done > 0 ? `${done}/${day.exercises.length} exercises` : `${day.exercises.length} exercises`;
        return (
          <li key={day.dayIndex}>
            <button
              type="button" class={`row${finished ? ' row-done' : ''}`} data-testid={`day-${day.dayIndex}`}
              onClick={() => go({ screen: 'day', weekId: week.id, dayIndex: day.dayIndex, back })}
            >
              <span class="row-tag">{dayLabel(day)}</span>
              <span class="row-body">
                <span class="row-title">{day.name}</span>
                <span class="row-sub">{status}</span>
              </span>
              <span class="chevron" aria-hidden="true">›</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
