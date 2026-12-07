import { expect, test } from 'bun:test';
import raw from '../../src/seeds/seeds.json' with { type: 'json' };
import { SEEDS, exerciseBySlug } from '../../src/seeds/seeds';
import type { SeedBundle } from '../../src/seeds/types';
import { parseSeedBundle, validateSeed } from '../../src/seeds/validate';

const copy = (): SeedBundle => JSON.parse(JSON.stringify(raw));

test('the shipped seeds parse, validate and are stored exactly as the importer writes them', () => {
  expect(parseSeedBundle(JSON.parse(JSON.stringify(raw)))).toEqual(SEEDS);
  expect(SEEDS.plans.length).toBeGreaterThan(0);
  expect(SEEDS.activities.length).toBeGreaterThan(0);
});

test('every prescribed exercise is in the catalogue', () => {
  for (const plan of SEEDS.plans) for (const t of plan.sessionTemplates) for (const p of t.exercises) {
    expect(exerciseBySlug(p.exerciseSlug)?.name).toBeTruthy();
  }
});

test('parseSeedBundle names the field with the wrong type', () => {
  const b = copy() as unknown as { plans: Array<{ name: unknown }> };
  b.plans[0].name = 5;
  expect(() => parseSeedBundle(b)).toThrow(/name must be a string/);
  expect(() => parseSeedBundle([])).toThrow(/bundle must be an object/);
});

test('validateSeed rejects duplicates, unknown exercises, unknown templates and broken prescriptions', () => {
  let b = copy();
  b.exercises.push({ ...b.exercises[0] });
  expect(() => validateSeed(b)).toThrow(/duplicate exercise slug/);

  b = copy();
  b.plans[0].sessionTemplates[0].exercises[0].exerciseSlug = 'no-such-exercise';
  expect(() => validateSeed(b)).toThrow(/not in catalogue/);

  b = copy();
  b.plans[0].days[0].sessionTemplateSlug = 'no-such-template';
  expect(() => validateSeed(b)).toThrow(/not defined in plan/);

  b = copy();
  const ex = b.plans[0].sessionTemplates[0].exercises[0];
  ex.prescribedReps = 5;
  ex.prescribedSeconds = 30;
  expect(() => validateSeed(b)).toThrow(/exactly one of/);

  b = copy();
  b.plans[0].sessionTemplates[0].exercises[0].orderIndex = 7;
  expect(() => validateSeed(b)).toThrow(/dense/);

  b = copy();
  const first = b.plans[0].sessionTemplates[0].exercises[0];
  first.circuitIndex = 9;
  first.circuitRounds = null;
  expect(() => validateSeed(b)).toThrow(/requires circuitRounds/);
});
