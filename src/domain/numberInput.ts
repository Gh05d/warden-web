// A trailing separator ('12,') or a leading one (',5') is accepted so typing a decimal never flashes invalid.
const WEIGHT = /^(?:\d{1,3}(?:[.,]\d{0,2})?|[.,]\d{1,2})$/;
const WHOLE = /^\d{1,3}$/;
const KM = /^(?:\d{1,3}(?:[.,]\d{0,2})?|[.,]\d{1,2})$/;

/** '' (after trim) → null; anything not a plain number in range → 'invalid'. Comma and dot both work. */
export function parseWeight(text: string): number | null | 'invalid' {
  const t = text.trim();
  if (t === '') return null;
  if (!WEIGHT.test(t)) return 'invalid';
  return Number(t.replace(',', '.'));
}

export function parseReps(text: string): number | null | 'invalid' {
  const t = text.trim();
  if (t === '') return null;
  return WHOLE.test(t) ? Number(t) : 'invalid';
}

/** Whole minutes, 1–999; '' → null. */
export function parseMinutes(text: string): number | null | 'invalid' {
  const n = parseReps(text);
  return n === 0 ? 'invalid' : n;
}

/** Kilometres rounded to one decimal, above 0; '' → null. */
export function parseKm(text: string): number | null | 'invalid' {
  const t = text.trim();
  if (t === '') return null;
  if (!KM.test(t)) return 'invalid';
  const km = Math.round(Number(t.replace(',', '.')) * 10) / 10;
  return km > 0 ? km : 'invalid';
}

export function formatWeight(n: number): string {
  return String(n);
}
