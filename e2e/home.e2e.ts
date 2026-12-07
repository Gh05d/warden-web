import { expect, test } from '@playwright/test';
import { SEEDS } from '../src/seeds/seeds';
import { freshApp, storedDoc } from './helpers';

test('choose a plan, start the first week, change the plan', async ({ page }) => {
  await freshApp(page);
  await expect(page.getByTestId('install-hint')).toBeVisible();
  await expect(page.getByTestId('plan-picker').locator('li')).toHaveCount(SEEDS.plans.length);

  await page.getByTestId('plan-strength').click();
  await expect(page.getByTestId('active-plan')).toContainText('Strength');
  await page.getByTestId('start-week').click();
  await expect(page.getByTestId('current-week')).toContainText('WEEK 1');
  await expect(page.getByTestId('week-progress')).toHaveText('0/5 days');
  await expect(page.getByTestId('day-list').locator('li')).toHaveCount(5);
  await expect(page.getByTestId('day-1')).toContainText('Mon');

  await page.getByTestId('change-plan').click();
  await page.getByTestId('plan-foundation').click();
  await expect(page.getByTestId('active-plan')).toContainText('Foundation');
  await expect(page.getByTestId('current-week')).toHaveCount(0);   // no week of that plan yet
  const doc = await storedDoc(page);
  expect(doc.activePlan).toBe('foundation');
  expect(doc.weeks).toHaveLength(1);                                // the Strength week is kept
});

test('starting a new week over open days asks first', async ({ page }) => {
  await freshApp(page);
  await page.getByTestId('plan-strength').click();
  await page.getByTestId('start-week').click();
  await page.getByTestId('start-week').click();
  await page.getByTestId('confirm-no').click();
  expect((await storedDoc(page)).weeks).toHaveLength(1);
  await page.getByTestId('start-week').click();
  await page.getByTestId('confirm-yes').click();
  await expect(page.getByTestId('current-week')).toContainText('WEEK 2');
});
