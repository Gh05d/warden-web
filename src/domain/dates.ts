const pad = (n: number): string => String(n).padStart(2, '0');

/** Local calendar day as YYYY-MM-DD, built from local date parts (never via UTC). */
export function localDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "2026-12-01" → local midnight of that day. */
export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** "2026-12-01" → "01.12.2026" */
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}.${m}.${y}`;
}

/** "2026-12-01" → "01.12" */
export function formatDayShort(day: string): string {
  const [, m, d] = day.split('-');
  return `${d}.${m}`;
}

const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** "2026-07-20" → "MON 20.07." */
export function weekdayLabel(day: string): string {
  return `${DAY_NAMES[parseDay(day).getDay()]} ${formatDayShort(day)}.`;
}

/** ±`delta` days, never past `today` (both YYYY-MM-DD). */
export function stepDay(day: string, delta: number, today: string): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + delta);
  const next = localDay(d);
  return next > today ? today : next;
}
