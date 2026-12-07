import type { PlanSeed } from '../seeds/types';
import type { Day, DayExercise, Doc, SetEntry, Week } from '../store/doc';
import { formatDayShort, localDay } from './dates';

/** A new week of `plan`: every day gets a copy of its template's prescription with empty entries. */
export function buildWeek(plan: PlanSeed, exerciseName: (slug: string) => string, id: number, now: Date): Week {
  const days = [...plan.days].sort((a, b) => a.dayIndex - b.dayIndex).map((day): Day => {
    const tpl = plan.sessionTemplates.find((t) => t.slug === day.sessionTemplateSlug);
    if (!tpl) throw new Error(`plan '${plan.slug}': template '${day.sessionTemplateSlug}' missing`);
    return {
      dayIndex: day.dayIndex, name: tpl.name, weekdayLabel: day.weekdayLabel, equipment: [...tpl.equipment],
      finishedAt: null, finishedDay: null,
      exercises: [...tpl.exercises].sort((a, b) => a.orderIndex - b.orderIndex).map((p): DayExercise => ({
        slug: p.exerciseSlug, name: exerciseName(p.exerciseSlug), sets: p.prescribedSets,
        reps: p.prescribedReps, seconds: p.prescribedSeconds, perSide: p.perSide, asMaximum: p.asMaximum,
        circuitIndex: p.circuitIndex, circuitRounds: p.circuitRounds, hint: p.hint, done: false,
        entries: p.prescribedSeconds !== null ? [] : Array.from({ length: p.prescribedSets }, () => ({ weight: null, reps: null })),
      })),
    };
  });
  return { id, planSlug: plan.slug, planName: plan.name, createdAt: now.toISOString(), days };
}

const nextId = (items: Array<{ id: number }>): number => items.reduce((max, x) => Math.max(max, x.id), 0) + 1;

/** Appends a new week of `plan` and makes that plan the active one. */
export function startWeek(doc: Doc, plan: PlanSeed, exerciseName: (slug: string) => string, now: Date): Doc {
  return { ...doc, activePlan: plan.slug, weeks: [...doc.weeks, buildWeek(plan, exerciseName, nextId(doc.weeks), now)] };
}

export function deleteWeek(doc: Doc, weekId: number): Doc {
  return { ...doc, weeks: doc.weeks.filter((w) => w.id !== weekId) };
}

export const findWeek = (doc: Doc, weekId: number): Week | undefined => doc.weeks.find((w) => w.id === weekId);
export const findDay = (doc: Doc, weekId: number, dayIndex: number): Day | undefined =>
  findWeek(doc, weekId)?.days.find((d) => d.dayIndex === dayIndex);

/** The newest week of the active plan. */
export function currentWeek(doc: Doc): Week | undefined {
  for (let i = doc.weeks.length - 1; i >= 0; i--) if (doc.weeks[i].planSlug === doc.activePlan) return doc.weeks[i];
  return undefined;
}

function mapDay(doc: Doc, weekId: number, dayIndex: number, fn: (d: Day) => Day): Doc {
  return {
    ...doc,
    weeks: doc.weeks.map((w) => (w.id !== weekId ? w : { ...w, days: w.days.map((d) => (d.dayIndex !== dayIndex ? d : fn(d))) })),
  };
}

function mapExercise(doc: Doc, weekId: number, dayIndex: number, exIndex: number, fn: (e: DayExercise) => DayExercise): Doc {
  return mapDay(doc, weekId, dayIndex, (d) => ({ ...d, exercises: d.exercises.map((e, i) => (i !== exIndex ? e : fn(e))) }));
}

export function setEntry(doc: Doc, weekId: number, dayIndex: number, exIndex: number, setIndex: number, patch: Partial<SetEntry>): Doc {
  return mapExercise(doc, weekId, dayIndex, exIndex, (e) => ({
    ...e, entries: e.entries.map((s, i) => (i !== setIndex ? s : { ...s, ...patch })),
  }));
}

export function setExerciseDone(doc: Doc, weekId: number, dayIndex: number, exIndex: number, done: boolean): Doc {
  return mapExercise(doc, weekId, dayIndex, exIndex, (e) => ({ ...e, done }));
}

/** 'open': exercises are still open, nothing changed. 'updated': the day was finished before. */
export type FinishOutcome = 'open' | 'updated' | 'day' | 'week';

export function finishDay(doc: Doc, weekId: number, dayIndex: number, now: Date): { doc: Doc; outcome: FinishOutcome } {
  const day = findDay(doc, weekId, dayIndex);
  if (!day || !day.exercises.every((e) => e.done)) return { doc, outcome: 'open' };
  if (day.finishedAt !== null) return { doc, outcome: 'updated' };
  const next = mapDay(doc, weekId, dayIndex, (d) => ({ ...d, finishedAt: now.toISOString(), finishedDay: localDay(now) }));
  const week = findWeek(next, weekId)!;
  return {
    doc: { ...next, finishedSinceExport: next.finishedSinceExport + 1 },
    outcome: weekFinished(week) ? 'week' : 'day',
  };
}

export const weekFinished = (week: Week): boolean => week.days.every((d) => d.finishedAt !== null);
export const finishedDays = (week: Week): number => week.days.filter((d) => d.finishedAt !== null).length;
export const doneExercises = (day: Day): number => day.exercises.filter((e) => e.done).length;

/** "Mon" from the plan, otherwise "Day 3". */
export const dayLabel = (day: Day): string => day.weekdayLabel ?? `Day ${day.dayIndex}`;

/** "WEEK 7", plus " · 21.07 – 23.07" from the days it was trained on. */
export function weekTitle(week: Week): string {
  const days = week.days.flatMap((d) => (d.finishedDay ? [d.finishedDay] : [])).sort();
  if (days.length === 0) return `WEEK ${week.id}`;
  const first = formatDayShort(days[0]);
  const last = formatDayShort(days[days.length - 1]);
  return first === last ? `WEEK ${week.id} · ${first}` : `WEEK ${week.id} · ${first} – ${last}`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "3 × 5 / SIDE", "MAX 10 / SIDE", "1:30", "45S / SIDE" */
export function formatPrescription(ex: DayExercise): string {
  const sets = ex.sets > 1 ? `${ex.sets} × ` : '';
  const side = ex.perSide ? ' / SIDE' : '';
  if (ex.seconds !== null) return `${sets}${ex.seconds >= 60 ? formatClock(ex.seconds) : `${ex.seconds}S`}${side}`;
  return `${sets}${ex.asMaximum ? 'MAX ' : ''}${ex.reps}${side}`;
}

export interface ExerciseGroup { circuitRounds: number | null; exercises: Array<{ ex: DayExercise; index: number }> }

/** Consecutive exercises sharing a circuitIndex (and rounds) fold into one block; `index` is the position in the day. */
export function groupByCircuit(exercises: DayExercise[]): ExerciseGroup[] {
  const out: ExerciseGroup[] = [];
  exercises.forEach((ex, index) => {
    const last = out[out.length - 1];
    if (ex.circuitIndex !== null && last && last.circuitRounds === ex.circuitRounds && last.exercises[0].ex.circuitIndex === ex.circuitIndex) {
      last.exercises.push({ ex, index });
    } else {
      out.push({ circuitRounds: ex.circuitIndex !== null ? ex.circuitRounds : null, exercises: [{ ex, index }] });
    }
  });
  return out;
}

/**
 * What was logged for `slug` the last time before this day: the entries of the most recently finished
 * other day (any week, any plan) that has at least one value for it.
 */
export function lastEntries(doc: Doc, weekId: number, dayIndex: number, slug: string): SetEntry[] | null {
  let best: { at: string; entries: SetEntry[] } | null = null;
  for (const week of doc.weeks) {
    for (const day of week.days) {
      if (day.finishedAt === null || (week.id === weekId && day.dayIndex === dayIndex)) continue;
      for (const ex of day.exercises) {
        if (ex.slug !== slug || !ex.entries.some((s) => s.weight !== null || s.reps !== null)) continue;
        if (best === null || day.finishedAt > best.at) best = { at: day.finishedAt, entries: ex.entries };
      }
    }
  }
  return best ? best.entries : null;
}

/** "40 kg × 8 · 40 kg × 6 · –" */
export function formatEntries(entries: SetEntry[]): string {
  return entries.map((s) => {
    if (s.weight !== null && s.reps !== null) return `${s.weight} kg × ${s.reps}`;
    if (s.weight !== null) return `${s.weight} kg`;
    if (s.reps !== null) return `${s.reps}`;
    return '–';
  }).join(' · ');
}
