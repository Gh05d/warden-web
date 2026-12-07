import type { ExerciseSeed, PlanSeed, Prescription, SeedBundle, SessionTemplateSeed } from './types';

type Obj = Record<string, unknown>;
function fail(msg: string): never { throw new Error(`seeds: ${msg}`); }
const obj = (v: unknown, where: string): Obj =>
  (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : fail(`${where} must be an object`));
const list = (v: unknown, where: string): unknown[] => (Array.isArray(v) ? v : fail(`${where} must be a list`));
const str = (v: unknown, where: string): string => (typeof v === 'string' ? v : fail(`${where} must be a string`));
const strOrNull = (v: unknown, where: string): string | null => (v === null ? null : str(v, where));
const int = (v: unknown, where: string): number =>
  (typeof v === 'number' && Number.isInteger(v) ? v : fail(`${where} must be a whole number`));
const intOrNull = (v: unknown, where: string): number | null => (v === null ? null : int(v, where));
const bool = (v: unknown, where: string): boolean => (typeof v === 'boolean' ? v : fail(`${where} must be true or false`));

/** Reads the exported JSON into a clean bundle (unknown fields dropped) and checks it. Throws on the first problem. */
export function parseSeedBundle(raw: unknown): SeedBundle {
  const b = obj(raw, 'bundle');
  const bundle: SeedBundle = {
    seedRevision: int(b.seedRevision, 'seedRevision'),
    exercises: list(b.exercises, 'exercises').map((v, i): ExerciseSeed => {
      const e = obj(v, `exercises[${i}]`);
      return {
        slug: str(e.slug, `exercises[${i}].slug`), name: str(e.name, `exercises[${i}].name`),
        video: strOrNull(e.video, `exercises[${i}].video`), description: strOrNull(e.description, `exercises[${i}].description`),
      };
    }),
    plans: list(b.plans, 'plans').map((v, i): PlanSeed => {
      const p = obj(v, `plans[${i}]`);
      const w = `plan '${String(p.slug)}'`;
      return {
        slug: str(p.slug, `plans[${i}].slug`), name: str(p.name, `${w} name`), description: strOrNull(p.description, `${w} description`),
        sessionTemplates: list(p.sessionTemplates, `${w} sessionTemplates`).map((tv, ti): SessionTemplateSeed => {
          const t = obj(tv, `${w} sessionTemplates[${ti}]`);
          const tw = `${w} template '${String(t.slug)}'`;
          return {
            slug: str(t.slug, `${tw} slug`), name: str(t.name, `${tw} name`),
            equipment: list(t.equipment, `${tw} equipment`).map((x) => str(x, `${tw} equipment entry`)),
            exercises: list(t.exercises, `${tw} exercises`).map((xv, xi): Prescription => {
              const x = obj(xv, `${tw} exercises[${xi}]`);
              const xw = `${tw} exercises[${xi}]`;
              return {
                exerciseSlug: str(x.exerciseSlug, `${xw}.exerciseSlug`), orderIndex: int(x.orderIndex, `${xw}.orderIndex`),
                prescribedSets: int(x.prescribedSets, `${xw}.prescribedSets`),
                prescribedReps: intOrNull(x.prescribedReps, `${xw}.prescribedReps`),
                prescribedSeconds: intOrNull(x.prescribedSeconds, `${xw}.prescribedSeconds`),
                perSide: bool(x.perSide, `${xw}.perSide`), asMaximum: bool(x.asMaximum, `${xw}.asMaximum`),
                circuitIndex: intOrNull(x.circuitIndex, `${xw}.circuitIndex`), circuitRounds: intOrNull(x.circuitRounds, `${xw}.circuitRounds`),
                hint: strOrNull(x.hint, `${xw}.hint`),
              };
            }),
          };
        }),
        days: list(p.days, `${w} days`).map((dv, di) => {
          const d = obj(dv, `${w} days[${di}]`);
          return {
            dayIndex: int(d.dayIndex, `${w} days[${di}].dayIndex`),
            sessionTemplateSlug: str(d.sessionTemplateSlug, `${w} days[${di}].sessionTemplateSlug`),
            weekdayLabel: strOrNull(d.weekdayLabel, `${w} days[${di}].weekdayLabel`),
          };
        }),
      };
    }),
    activities: list(b.activities, 'activities').map((v, i) => {
      const a = obj(v, `activities[${i}]`);
      return { slug: str(a.slug, `activities[${i}].slug`), name: str(a.name, `activities[${i}].name`) };
    }),
  };
  validateSeed(bundle);
  return bundle;
}

const SLUG = /^[a-z0-9-]+$/;

/** Internal consistency, the same rules as the Android app's validateSeed plus what this app relies on. */
export function validateSeed(bundle: SeedBundle): void {
  const unique = (slugs: string[], what: string) => {
    const seen = new Set<string>();
    for (const s of slugs) {
      if (!SLUG.test(s)) fail(`${what} slug '${s}' must match [a-z0-9-]+`);
      if (seen.has(s)) fail(`duplicate ${what} slug '${s}'`);
      seen.add(s);
    }
    return seen;
  };
  unique(bundle.activities.map((a) => a.slug), 'activity');
  const catalogue = unique(bundle.exercises.map((e) => e.slug), 'exercise');
  unique(bundle.plans.map((p) => p.slug), 'plan');
  for (const plan of bundle.plans) {
    const templates = unique(plan.sessionTemplates.map((t) => t.slug), `plan '${plan.slug}' template`);
    if (plan.days.length === 0) fail(`plan '${plan.slug}' has no days`);
    const dayIndexes = new Set<number>();
    for (const day of plan.days) {
      if (dayIndexes.has(day.dayIndex)) fail(`plan '${plan.slug}': duplicate dayIndex ${day.dayIndex}`);
      dayIndexes.add(day.dayIndex);
      if (!templates.has(day.sessionTemplateSlug)) {
        fail(`plan '${plan.slug}' dayIndex ${day.dayIndex}: template '${day.sessionTemplateSlug}' not defined in plan`);
      }
    }
    for (const tpl of plan.sessionTemplates) {
      const where = `plan '${plan.slug}' template '${tpl.slug}'`;
      for (const item of tpl.equipment) {
        if (item.trim() === '' || item.includes('\n')) fail(`${where}: equipment entries must be single non-blank lines`);
      }
      const circuits = new Map<number, number | null>();
      tpl.exercises.forEach((ex, i) => {
        if (ex.orderIndex !== i + 1) fail(`${where}: orderIndex must be dense 1..N in order (got ${ex.orderIndex} at position ${i + 1})`);
        if (!catalogue.has(ex.exerciseSlug)) fail(`${where}: exercise '${ex.exerciseSlug}' not in catalogue`);
        if (ex.prescribedSets < 1) fail(`${where} order ${ex.orderIndex}: prescribedSets must be at least 1`);
        const hasReps = ex.prescribedReps !== null;
        const hasSecs = ex.prescribedSeconds !== null;
        if (hasReps === hasSecs) fail(`${where} order ${ex.orderIndex}: exactly one of prescribedReps / prescribedSeconds`);
        if (ex.circuitIndex !== null) {
          if (ex.circuitRounds === null) fail(`${where} order ${ex.orderIndex}: circuitIndex requires circuitRounds`);
          if (circuits.has(ex.circuitIndex) && circuits.get(ex.circuitIndex) !== ex.circuitRounds) {
            fail(`${where}: circuitIndex ${ex.circuitIndex} has inconsistent circuitRounds`);
          }
          circuits.set(ex.circuitIndex, ex.circuitRounds);
        }
      });
    }
  }
}
