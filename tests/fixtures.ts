import type { PlanSeed } from '../src/seeds/types';

const p = (exerciseSlug: string, orderIndex: number, over: Partial<PlanSeed['sessionTemplates'][0]['exercises'][0]> = {}) => ({
  exerciseSlug, orderIndex, prescribedSets: 1, prescribedReps: 10, prescribedSeconds: null,
  perSide: false, asMaximum: false, circuitIndex: null, circuitRounds: null, hint: null, ...over,
});

/** Two days: A has a timed exercise, a 3-set lift and a two-exercise circuit; B has one lift. */
export const PLAN: PlanSeed = {
  slug: 'test', name: 'Test Plan', description: null,
  sessionTemplates: [
    {
      slug: 'a', name: 'Day A', equipment: ['Sled', 'Bar'], exercises: [
        p('sled', 1, { prescribedReps: null, prescribedSeconds: 300 }),
        p('squat', 2, { prescribedSets: 3, prescribedReps: 5, hint: 'slow' }),
        p('curl', 3, { circuitIndex: 1, circuitRounds: 3 }),
        p('raise', 4, { circuitIndex: 1, circuitRounds: 3, perSide: true }),
      ],
    },
    { slug: 'b', name: 'Day B', equipment: [], exercises: [p('squat', 1, { prescribedSets: 2, prescribedReps: 8 })] },
  ],
  days: [
    { dayIndex: 2, sessionTemplateSlug: 'b', weekdayLabel: null },
    { dayIndex: 1, sessionTemplateSlug: 'a', weekdayLabel: 'Mon' },
  ],
};

export const name = (slug: string): string => slug.toUpperCase();
