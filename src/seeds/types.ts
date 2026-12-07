// Shape of src/seeds/seeds.json, exported from the Android app's Kotlin seeds
// (workout-warden: SeedExportTest → scripts/import-seeds.ts). Never edit seeds.json by hand.
export interface ExerciseSeed { slug: string; name: string; video: string | null; description: string | null }

/** One prescription row. Exactly one of prescribedReps / prescribedSeconds. */
export interface Prescription {
  exerciseSlug: string; orderIndex: number; prescribedSets: number;
  prescribedReps: number | null; prescribedSeconds: number | null;
  perSide: boolean; asMaximum: boolean;
  circuitIndex: number | null; circuitRounds: number | null; hint: string | null;
}
export interface SessionTemplateSeed { slug: string; name: string; equipment: string[]; exercises: Prescription[] }
export interface PlanDaySeed { dayIndex: number; sessionTemplateSlug: string; weekdayLabel: string | null }
export interface PlanSeed {
  slug: string; name: string; description: string | null;
  sessionTemplates: SessionTemplateSeed[]; days: PlanDaySeed[];
}
export interface ActivitySeed { slug: string; name: string }
export interface SeedBundle { seedRevision: number; exercises: ExerciseSeed[]; plans: PlanSeed[]; activities: ActivitySeed[] }
