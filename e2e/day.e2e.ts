import { expect, test } from '@playwright/test';
import { docWithWeek, seedDoc, storedDoc } from './helpers';

// Strength day 1: sled (5:00, timed), poliquin step up (3 × 15), then a circuit of two.
test('log sets, survive a reload, finish the day', async ({ page }) => {
  await seedDoc(page, docWithWeek('strength'));
  await page.getByTestId('day-1').click();
  await expect(page.getByTestId('ex-0')).toContainText('5:00');
  await expect(page.getByText('Circuit · 3 rounds')).toBeVisible();

  await page.getByTestId('w-1-0').fill('42,5');
  await page.getByTestId('r-1-0').fill('15');
  await page.getByTestId('w-1-1').fill('abc');
  await expect(page.getByTestId('w-1-1')).toHaveAttribute('aria-invalid', 'true');

  await page.reload();
  await page.getByTestId('day-1').click();
  await expect(page.getByTestId('w-1-0')).toHaveValue('42.5');
  await expect(page.getByTestId('r-1-0')).toHaveValue('15');
  await expect(page.getByTestId('w-1-1')).toHaveValue('');          // invalid text was never stored

  await page.getByTestId('finish-day').click();
  await expect(page.getByTestId('day-message')).toHaveText('There are still exercises open.');

  for (const i of [0, 1, 2, 3]) await page.getByTestId(`ex-done-${i}`).click();
  await expect(page.getByTestId('ex-done-1')).toHaveCount(0);        // a completed exercise collapses
  await page.getByTestId('finish-day').click();

  await expect(page.getByTestId('finished-banner')).toContainText('Day complete');
  await expect(page.getByTestId('week-progress')).toHaveText('1/5 days');
  const doc = await storedDoc(page);
  expect(doc.weeks[0].days[0].finishedDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(doc.weeks[0].days[0].exercises[1].entries[0]).toEqual({ weight: 42.5, reps: 15 });

  // A finished day can be reopened and updated without a second celebration.
  await page.waitForTimeout(700);                                    // tap guard after finishing
  await page.getByTestId('day-1').click();
  await page.getByTestId('ex-head-1').click();
  await page.getByTestId('r-1-1').fill('12');
  await page.getByTestId('finish-day').click();
  await expect(page.getByTestId('day-message')).toHaveText('Day updated.');
});

test('the next week shows what was logged last time', async ({ page }) => {
  await seedDoc(page, docWithWeek('strength'));
  await page.getByTestId('day-1').click();
  await page.getByTestId('w-1-0').fill('40');
  await page.getByTestId('r-1-0').fill('15');
  for (const i of [0, 1, 2, 3]) await page.getByTestId(`ex-done-${i}`).click();
  await page.getByTestId('finish-day').click();
  await page.waitForTimeout(700);
  await page.getByTestId('start-week').click();
  await page.getByTestId('confirm-yes').click();
  await page.getByTestId('day-1').click();
  await expect(page.getByTestId('last-1')).toHaveText('Last time: 40 kg × 15 · – · –');
  await expect(page.getByTestId('w-1-0')).toHaveAttribute('placeholder', '40');
});

test('rest timer and exercise timer', async ({ page }) => {
  await seedDoc(page, docWithWeek('strength'));
  await expect(page.getByTestId('timer-presets')).toHaveCount(0);    // presets only on a day
  await page.getByTestId('day-1').click();
  await page.getByTestId('timer-preset-30').click();
  await expect(page.getByTestId('timer-clock')).toHaveText(/^0:(30|29|28)$/);
  await page.getByTestId('timer-add').click();
  await expect(page.getByTestId('timer-clock')).toHaveText(/^(1:00|0:5\d)$/);
  await page.getByTestId('nav-weeks').click();
  await expect(page.getByTestId('timer')).toBeVisible();             // a running timer follows to every screen
  await page.reload();
  await expect(page.getByTestId('timer')).toBeVisible();             // and survives a reload
  await page.getByTestId('timer-stop').click();
  await expect(page.getByTestId('timer')).toHaveCount(0);

  await page.getByTestId('nav-home').click();
  await page.getByTestId('day-1').click();
  await page.getByTestId('ex-timer-0').click();
  await expect(page.getByTestId('timer-clock')).toHaveText(/^(5:00|4:5\d)$/);
  await expect(page.getByTestId('timer')).toContainText('Sled');
});

test('a short timer expires and can be dismissed', async ({ page }) => {
  await seedDoc(page, docWithWeek('strength'));
  await page.evaluate(() => localStorage.setItem('warden-web.timer', JSON.stringify({ endsAt: Date.now() + 1500, total: 2, label: 'Rest' })));
  await page.reload();
  await expect(page.getByTestId('timer-clock')).toHaveText('TIME’S UP');
  await page.getByTestId('timer-stop').click();
  await expect(page.getByTestId('timer')).toHaveCount(0);
});
