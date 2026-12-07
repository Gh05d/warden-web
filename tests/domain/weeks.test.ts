import { expect, test } from 'bun:test';
import {
  currentWeek, deleteWeek, doneExercises, dayLabel, findDay, finishDay, finishedDays, formatClock, formatEntries,
  formatPrescription, groupByCircuit, lastEntries, setEntry, setExerciseDone, startWeek, weekFinished, weekTitle,
} from '../../src/domain/weeks';
import { emptyDoc, parseDoc, type Doc } from '../../src/store/doc';
import { PLAN, name } from '../fixtures';

const at = (iso: string) => new Date(iso);
const started = (): Doc => startWeek(emptyDoc(), PLAN, name, at('2026-12-01T08:00:00'));
const allDone = (doc: Doc, weekId: number, dayIndex: number): Doc =>
  findDay(doc, weekId, dayIndex)!.exercises.reduce((d, _e, i) => setExerciseDone(d, weekId, dayIndex, i, true), doc);

test('startWeek copies the prescription, sorts the days and activates the plan', () => {
  const doc = started();
  expect(doc.activePlan).toBe('test');
  const [week] = doc.weeks;
  expect(week.id).toBe(1);
  expect(week.planName).toBe('Test Plan');
  expect(week.days.map((d) => d.dayIndex)).toEqual([1, 2]);
  const a = week.days[0];
  expect(a.name).toBe('Day A');
  expect(a.equipment).toEqual(['Sled', 'Bar']);
  expect(a.exercises.map((e) => e.name)).toEqual(['SLED', 'SQUAT', 'CURL', 'RAISE']);
  expect(a.exercises[0].entries).toEqual([]);                  // timed: nothing to enter
  expect(a.exercises[1].entries).toHaveLength(3);
  expect(a.exercises[1].hint).toBe('slow');
  expect(parseDoc(JSON.stringify(doc)).ok).toBe(true);
});

test('a second week gets the next id; currentWeek is the newest week of the active plan', () => {
  let doc = startWeek(started(), PLAN, name, at('2026-12-08T08:00:00'));
  expect(doc.weeks.map((w) => w.id)).toEqual([1, 2]);
  expect(currentWeek(doc)?.id).toBe(2);
  doc = { ...doc, activePlan: 'other' };
  expect(currentWeek(doc)).toBeUndefined();
  expect(deleteWeek(doc, 1).weeks.map((w) => w.id)).toEqual([2]);
});

test('setEntry and setExerciseDone change only their target', () => {
  const doc = setExerciseDone(setEntry(started(), 1, 1, 1, 2, { weight: 42.5 }), 1, 1, 1, true);
  const ex = findDay(doc, 1, 1)!.exercises[1];
  expect(ex.entries).toEqual([{ weight: null, reps: null }, { weight: null, reps: null }, { weight: 42.5, reps: null }]);
  expect(ex.done).toBe(true);
  expect(doneExercises(findDay(doc, 1, 1)!)).toBe(1);
  expect(findDay(doc, 1, 2)!.exercises[0].done).toBe(false);
});

test('finishDay refuses while exercises are open', () => {
  const doc = started();
  const r = finishDay(doc, 1, 1, at('2026-12-01T09:00:00'));
  expect(r.outcome).toBe('open');
  expect(r.doc).toBe(doc);
});

test('finishDay: first finish stamps the local day, the last day finishes the week, a repeat only updates', () => {
  let doc = allDone(started(), 1, 1);
  let r = finishDay(doc, 1, 1, at('2026-12-01T23:30:00'));
  expect(r.outcome).toBe('day');
  expect(findDay(r.doc, 1, 1)!.finishedDay).toBe('2026-12-01');
  expect(r.doc.finishedSinceExport).toBe(1);
  expect(finishedDays(r.doc.weeks[0])).toBe(1);

  const again = finishDay(r.doc, 1, 1, at('2026-12-05T10:00:00'));
  expect(again.outcome).toBe('updated');
  expect(again.doc).toBe(r.doc);

  doc = allDone(r.doc, 1, 2);
  r = finishDay(doc, 1, 2, at('2026-12-03T10:00:00'));
  expect(r.outcome).toBe('week');
  expect(weekFinished(r.doc.weeks[0])).toBe(true);
  expect(weekTitle(r.doc.weeks[0])).toBe('WEEK 1 · 01.12 – 03.12');
});

test('weekTitle without and with a single trained day; dayLabel', () => {
  const doc = started();
  expect(weekTitle(doc.weeks[0])).toBe('WEEK 1');
  const r = finishDay(allDone(doc, 1, 2), 1, 2, at('2026-12-02T10:00:00'));
  expect(weekTitle(r.doc.weeks[0])).toBe('WEEK 1 · 02.12');
  expect(dayLabel(doc.weeks[0].days[0])).toBe('Mon');
  expect(dayLabel(doc.weeks[0].days[1])).toBe('Day 2');
});

test('formatPrescription and formatClock', () => {
  const [sled, squat, , raise] = started().weeks[0].days[0].exercises;
  expect(formatPrescription(sled)).toBe('5:00');
  expect(formatPrescription({ ...sled, seconds: 45, perSide: true })).toBe('45S / SIDE');
  expect(formatPrescription(squat)).toBe('3 × 5');
  expect(formatPrescription(raise)).toBe('10 / SIDE');
  expect(formatPrescription({ ...squat, sets: 1, asMaximum: true })).toBe('MAX 5');
  expect(formatClock(90)).toBe('1:30');
  expect(formatClock(5)).toBe('0:05');
});

test('groupByCircuit folds consecutive circuit exercises and keeps their day positions', () => {
  const groups = groupByCircuit(started().weeks[0].days[0].exercises);
  expect(groups.map((g) => [g.circuitRounds, g.exercises.map((x) => x.index)])).toEqual([[null, [0]], [null, [1]], [3, [2, 3]]]);
});

test('lastEntries takes the most recently finished other day that has values', () => {
  let doc = started();
  expect(lastEntries(doc, 1, 2, 'squat')).toBeNull();
  doc = setEntry(doc, 1, 1, 1, 0, { weight: 40, reps: 5 });
  expect(lastEntries(doc, 1, 2, 'squat')).toBeNull();          // day A is not finished yet
  doc = finishDay(allDone(doc, 1, 1), 1, 1, at('2026-12-01T10:00:00')).doc;
  expect(lastEntries(doc, 1, 2, 'squat')?.[0]).toEqual({ weight: 40, reps: 5 });
  expect(lastEntries(doc, 1, 1, 'squat')).toBeNull();          // never the day itself

  doc = setEntry(doc, 1, 2, 0, 0, { weight: 50, reps: 8 });
  doc = finishDay(allDone(doc, 1, 2), 1, 2, at('2026-12-03T10:00:00')).doc;
  doc = startWeek(doc, PLAN, name, at('2026-12-08T08:00:00'));
  expect(lastEntries(doc, 2, 1, 'squat')?.[0]).toEqual({ weight: 50, reps: 8 });
});

test('formatEntries', () => {
  expect(formatEntries([{ weight: 40, reps: 8 }, { weight: 42.5, reps: null }, { weight: null, reps: 12 }, { weight: null, reps: null }]))
    .toBe('40 kg × 8 · 42.5 kg · 12 · –');
});
