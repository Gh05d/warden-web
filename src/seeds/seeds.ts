import raw from './seeds.json' with { type: 'json' };
import type { ExerciseSeed, SeedBundle } from './types';

/** Plans, exercise catalogue and activity types, as exported from the Android app. */
export const SEEDS = raw as unknown as SeedBundle;

const BY_SLUG = new Map<string, ExerciseSeed>(SEEDS.exercises.map((e) => [e.slug, e]));
export const exerciseBySlug = (slug: string): ExerciseSeed | undefined => BY_SLUG.get(slug);
