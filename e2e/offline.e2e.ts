import { expect, test } from '@playwright/test';
import { docWithWeek, seedDoc } from './helpers';

test('works offline after the service worker is ready', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name === 'webkit', "Playwright's WebKit does not reliably support service workers");
  await seedDoc(page, docWithWeek('strength'));
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('day-1').click();
  await page.getByTestId('w-1-0').fill('50');
  await page.reload();
  await page.getByTestId('day-1').click();
  await expect(page.getByTestId('w-1-0')).toHaveValue('50');
});

test('manifest stays inside the sub-path', async ({ request }) => {
  const res = await request.get('./manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('.');
  expect(manifest.icons).toHaveLength(3);
  for (const icon of manifest.icons) expect((await request.get(`./${icon.src}`)).ok()).toBe(true);
  expect((await request.get('./favicon.png')).ok()).toBe(true);
});

test('no console errors and no blocked requests on a full pass through the tabs', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));
  await seedDoc(page, docWithWeek('surf-2'));
  await page.getByTestId('day-1').click();
  for (const tab of ['weeks', 'activities', 'backup', 'home']) await page.getByTestId(`nav-${tab}`).click();
  expect(problems).toEqual([]);
});
