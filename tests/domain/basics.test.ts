import { expect, test } from 'bun:test';
import { activityFacts, addActivity, deleteActivity, sortedActivities } from '../../src/domain/activities';
import { formatDay, localDay, stepDay, weekdayLabel } from '../../src/domain/dates';
import { parseKm, parseMinutes, parseReps, parseWeight } from '../../src/domain/numberInput';
import { emptyDoc, parseDoc } from '../../src/store/doc';

test('localDay uses local date parts', () => {
  expect(localDay(new Date(2026, 11, 1, 23, 59))).toBe('2026-12-01');
  expect(localDay(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
  expect(formatDay('2026-12-01')).toBe('01.12.2026');
});

test('weekdayLabel and stepDay', () => {
  expect(weekdayLabel('2026-07-20')).toBe('MON 20.07.');
  expect(stepDay('2026-03-01', -1, '2026-03-10')).toBe('2026-02-28');
  expect(stepDay('2026-03-09', 1, '2026-03-10')).toBe('2026-03-10');
  expect(stepDay('2026-03-10', 1, '2026-03-10')).toBe('2026-03-10');   // never past today
});

test('number parsing accepts comma and dot, rejects garbage', () => {
  expect(parseWeight('42,5')).toBe(42.5);
  expect(parseWeight('42.5')).toBe(42.5);
  expect(parseWeight('12,')).toBe(12);
  expect(parseWeight(' ')).toBeNull();
  expect(parseWeight('abc')).toBe('invalid');
  expect(parseWeight('1234')).toBe('invalid');
  expect(parseReps('12')).toBe(12);
  expect(parseReps('1.5')).toBe('invalid');
  expect(parseMinutes('0')).toBe('invalid');
  expect(parseMinutes('90')).toBe(90);
  expect(parseMinutes('')).toBeNull();
  expect(parseKm('5,25')).toBe(5.3);
  expect(parseKm('0,04')).toBe('invalid');
  expect(parseKm('')).toBeNull();
});

test('activities: ids ascend, list is newest day first, delete removes one', () => {
  const base = { slug: 'run', name: 'Running', minutes: 30, km: 5.2, note: '' };
  let doc = addActivity(emptyDoc(), { ...base, day: '2026-12-01' });
  doc = addActivity(doc, { ...base, day: '2026-12-03', km: null });
  doc = addActivity(doc, { ...base, day: '2026-12-03', minutes: null, km: null });
  expect(sortedActivities(doc).map((a) => a.id)).toEqual([3, 2, 1]);
  expect(activityFacts(doc.activities[0])).toBe('30 min · 5.2 km');
  expect(activityFacts(doc.activities[2])).toBe('');
  expect(parseDoc(JSON.stringify(doc)).ok).toBe(true);
  doc = deleteActivity(doc, 2);
  expect(doc.activities.map((a) => a.id)).toEqual([1, 3]);
  expect(addActivity(doc, { ...base, day: '2026-12-04' }).activities.at(-1)?.id).toBe(4);
});
