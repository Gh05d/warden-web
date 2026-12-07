import { expect, test } from '@playwright/test';
import { docWithWeek, freshApp, seedDoc, storedDoc } from './helpers';

test('weeks list, open a day from a week, delete the week', async ({ page }) => {
  await freshApp(page);
  await page.getByTestId('nav-weeks').click();
  await expect(page.getByTestId('weeks-empty')).toBeVisible();

  await seedDoc(page, docWithWeek('surf'));
  await page.getByTestId('nav-weeks').click();
  await expect(page.getByTestId('week-1')).toContainText('WEEK 1');
  await page.getByTestId('week-1').click();
  await page.getByTestId('day-1').click();
  await expect(page.getByTestId('finish-day')).toBeVisible();
  await page.getByTestId('back').click();
  await expect(page.getByTestId('delete-week')).toBeVisible();        // back returns to the week, not home

  await page.getByTestId('delete-week').click();
  await page.getByTestId('confirm-yes').click();
  await expect(page.getByTestId('weeks-empty')).toBeVisible();
  expect((await storedDoc(page)).weeks).toHaveLength(0);
});
