import { expect, test } from '@playwright/test';
import { docWithWeek, freshApp, seedDoc, storedDoc } from './helpers';

test('export downloads the stored document and waits for a confirmation', async ({ page }) => {
  await seedDoc(page, docWithWeek('strength'));
  await page.getByTestId('nav-backup').click();
  await expect(page.getByTestId('last-export')).toHaveText('Never backed up.');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()]);
  expect(download.suggestedFilename()).toMatch(/^warden-backup-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.getByTestId('export-result')).toContainText('Check your downloads');
  expect((await storedDoc(page)).lastExportAt).toBeNull();            // not a backup until confirmed
  await page.getByTestId('export-confirm').click();
  expect((await storedDoc(page)).lastExportAt).not.toBeNull();
});

test('import shows a summary and replaces the document; a wrong file is refused', async ({ page }) => {
  await freshApp(page);
  await page.getByTestId('nav-backup').click();
  await page.getByTestId('import-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(page.getByTestId('import-error')).toHaveText('This is not a backup file.');

  const file = { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(docWithWeek('surf'))) };
  await page.getByTestId('import-file').setInputFiles(file);
  await expect(page.getByTestId('import-summary')).toContainText('The file has 1 weeks');
  await page.getByTestId('import-confirm').click();
  await expect(page.getByTestId('import-done')).toBeVisible();
  await page.getByTestId('nav-home').click();
  await expect(page.getByTestId('active-plan')).toContainText('Surf');
  await expect(page.getByTestId('current-week')).toContainText('WEEK 1');
});
