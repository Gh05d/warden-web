import type { ActivityEntry, Doc } from '../store/doc';

export function addActivity(doc: Doc, entry: Omit<ActivityEntry, 'id'>): Doc {
  const id = doc.activities.reduce((max, a) => Math.max(max, a.id), 0) + 1;
  return { ...doc, activities: [...doc.activities, { ...entry, id }] };
}

export function deleteActivity(doc: Doc, id: number): Doc {
  return { ...doc, activities: doc.activities.filter((a) => a.id !== id) };
}

/** Newest day first; within a day the entry added last comes first. */
export function sortedActivities(doc: Doc): ActivityEntry[] {
  return [...doc.activities].sort((a, b) => (a.day === b.day ? b.id - a.id : a.day < b.day ? 1 : -1));
}

/** "90 min · 5.2 km" */
export function activityFacts(a: ActivityEntry): string {
  return [a.minutes !== null ? `${a.minutes} min` : '', a.km !== null ? `${a.km} km` : ''].filter(Boolean).join(' · ');
}
