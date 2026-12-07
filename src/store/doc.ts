// The whole app state is one document in localStorage. A week is a copy of the plan's
// prescription taken when the week is started, so later plan changes never touch history.
export interface SetEntry { weight: number | null; reps: number | null }
export interface DayExercise {
  slug: string; name: string; sets: number;
  /** Exactly one of reps / seconds is set. Timed exercises have no entries. */
  reps: number | null; seconds: number | null;
  perSide: boolean; asMaximum: boolean;
  circuitIndex: number | null; circuitRounds: number | null; hint: string | null;
  done: boolean; entries: SetEntry[];
}
export interface Day {
  dayIndex: number; name: string; weekdayLabel: string | null; equipment: string[];
  /** ISO time of the first FINISH DAY, and the local calendar day (YYYY-MM-DD) it happened on. */
  finishedAt: string | null; finishedDay: string | null;
  exercises: DayExercise[];
}
export interface Week { id: number; planSlug: string; planName: string; createdAt: string; days: Day[] }
export interface ActivityEntry {
  id: number; slug: string; name: string; day: string;
  minutes: number | null; km: number | null; note: string;
}
export interface Doc {
  schema: number; activePlan: string | null;
  /** Oldest first; ids ascend. */
  weeks: Week[];
  activities: ActivityEntry[];
  lastExportAt: string | null; finishedSinceExport: number;
}

export const CURRENT_SCHEMA = 1;

// Index i lifts schema i+1 to i+2. A migration only adds.
export const MIGRATIONS: Array<(raw: unknown) => unknown> = [];

export function emptyDoc(): Doc {
  return { schema: CURRENT_SCHEMA, activePlan: null, weeks: [], activities: [], lastExportAt: null, finishedSinceExport: 0 };
}

export type ParseResult =
  | { ok: true; doc: Doc }
  | { ok: false; error: 'not_json' | 'wrong_shape' | 'newer_version' };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const orNull = (v: unknown, check: (x: unknown) => boolean) => v === null || check(v);
const isDayString = (v: unknown) => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
const uniqueInts = (ids: unknown[]) => ids.every(isInt) && new Set(ids).size === ids.length;

function validEntry(e: unknown): boolean {
  return isObj(e) && orNull(e.weight, isNum) && orNull(e.reps, isInt);
}

function validExercise(e: unknown): boolean {
  if (!isObj(e)) return false;
  const timed = e.seconds !== null;
  return isStr(e.slug) && isStr(e.name) && isInt(e.sets) && e.sets >= 1
    && orNull(e.reps, isInt) && orNull(e.seconds, isInt) && (e.reps === null) === timed
    && typeof e.perSide === 'boolean' && typeof e.asMaximum === 'boolean'
    && orNull(e.circuitIndex, isInt) && orNull(e.circuitRounds, isInt) && orNull(e.hint, isStr)
    && typeof e.done === 'boolean'
    && Array.isArray(e.entries) && e.entries.length === (timed ? 0 : e.sets) && e.entries.every(validEntry);
}

function validDay(d: unknown): boolean {
  if (!isObj(d)) return false;
  return isInt(d.dayIndex) && isStr(d.name) && orNull(d.weekdayLabel, isStr)
    && Array.isArray(d.equipment) && d.equipment.every(isStr)
    && orNull(d.finishedAt, isStr) && orNull(d.finishedDay, isDayString) && (d.finishedAt === null) === (d.finishedDay === null)
    && Array.isArray(d.exercises) && d.exercises.every(validExercise);
}

function validWeek(w: unknown): boolean {
  if (!isObj(w)) return false;
  return isInt(w.id) && isStr(w.planSlug) && isStr(w.planName) && isStr(w.createdAt)
    && Array.isArray(w.days) && w.days.every(validDay) && uniqueInts(w.days.map((d) => (d as Obj).dayIndex));
}

function validActivity(a: unknown): boolean {
  if (!isObj(a)) return false;
  return isInt(a.id) && isStr(a.slug) && isStr(a.name) && isDayString(a.day)
    && orNull(a.minutes, isInt) && orNull(a.km, isNum) && isStr(a.note);
}

function validDoc(d: unknown): d is Doc {
  if (!isObj(d)) return false;
  return d.schema === CURRENT_SCHEMA && orNull(d.activePlan, isStr)
    && Array.isArray(d.weeks) && d.weeks.every(validWeek) && uniqueInts(d.weeks.map((w) => (w as Obj).id))
    && Array.isArray(d.activities) && d.activities.every(validActivity) && uniqueInts(d.activities.map((a) => (a as Obj).id))
    && orNull(d.lastExportAt, isStr) && isInt(d.finishedSinceExport) && d.finishedSinceExport >= 0;
}

export function parseDoc(text: string): ParseResult {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'not_json' }; }
  if (!isObj(raw) || !isInt(raw.schema) || raw.schema < 1) return { ok: false, error: 'wrong_shape' };
  if (raw.schema > CURRENT_SCHEMA) return { ok: false, error: 'newer_version' };
  let cur: unknown = raw;
  for (let v = raw.schema; v < CURRENT_SCHEMA; v++) {
    const step = MIGRATIONS[v - 1];
    if (!step) return { ok: false, error: 'wrong_shape' };
    try { cur = step(cur); } catch { return { ok: false, error: 'wrong_shape' }; }
  }
  return validDoc(cur) ? { ok: true, doc: cur } : { ok: false, error: 'wrong_shape' };
}
