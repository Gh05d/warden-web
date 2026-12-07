import type { Page } from '@playwright/test';
import { startWeek } from '../src/domain/weeks';
import { SEEDS, exerciseBySlug } from '../src/seeds/seeds';
import { DOC_KEY } from '../src/store/appStore';
import { emptyDoc, type Doc } from '../src/store/doc';

/** Opens the app with empty storage. */
export async function freshApp(page: Page): Promise<void> {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

/** Writes `doc` as the stored document and reloads the app. */
export async function seedDoc(page: Page, doc: Doc): Promise<void> {
  await page.goto('./');
  await page.evaluate(([key, text]) => { localStorage.clear(); localStorage.setItem(key, text); }, [DOC_KEY, JSON.stringify(doc)] as const);
  await page.reload();
}

/** A document with one started week of the plan `slug`. */
export function docWithWeek(slug: string): Doc {
  const plan = SEEDS.plans.find((p) => p.slug === slug)!;
  return startWeek(emptyDoc(), plan, (s) => exerciseBySlug(s)?.name ?? s, new Date('2026-12-01T08:00:00'));
}

export async function storedDoc(page: Page): Promise<Doc> {
  return JSON.parse(await page.evaluate((key) => localStorage.getItem(key)!, DOC_KEY));
}
