import { expect, test } from '@playwright/test';
import { freshApp, storedDoc } from './helpers';

test('log a run with distance, reject garbage, delete it again', async ({ page }) => {
  await freshApp(page);
  await page.getByTestId('nav-activities').click();
  await expect(page.getByTestId('activities-empty')).toBeVisible();
  await expect(page.getByTestId('activity-km')).toHaveCount(0);       // distance only for a run

  await page.getByTestId('activity-type-run').click();
  await page.getByTestId('activity-minutes').fill('abc');
  await expect(page.getByTestId('activity-add')).toBeDisabled();
  await page.getByTestId('activity-minutes').fill('32');
  await page.getByTestId('activity-km').fill('5,25');
  await page.getByTestId('activity-note').fill('easy');
  await page.getByTestId('day-prev').click();
  await expect(page.getByTestId('day-next')).toBeEnabled();
  await page.getByTestId('activity-add').click();

  await expect(page.getByTestId('activity-1')).toContainText('Running · 32 min · 5.3 km');
  await expect(page.getByTestId('activity-1')).toContainText('easy');
  await expect(page.getByTestId('day-next')).toBeDisabled();          // the form is back on today
  const doc = await storedDoc(page);
  expect(doc.activities[0]).toMatchObject({ slug: 'run', minutes: 32, km: 5.3, note: 'easy' });

  await page.getByTestId('activity-delete-1').click();
  await page.getByTestId('confirm-yes').click();
  await expect(page.getByTestId('activities-empty')).toBeVisible();
});
