import { defineConfig, devices } from '@playwright/test';

// The site is served under a sub-path, as on GitHub Pages; tests navigate with page.goto('./').
const BASE_URL = 'http://localhost:4173/warden-web/';

const phone = {
  viewport: { width: 375, height: 667 },
  deviceScaleFactor: 2,
  hasTouch: true,
  locale: 'en-GB',
};

export default defineConfig({
  testDir: 'e2e',
  testMatch: /.*\.e2e\.ts/,
  webServer: { command: 'bun run build && bun run serve', url: BASE_URL },
  use: { baseURL: BASE_URL },
  projects: [
    { name: 'webkit', use: { ...devices['Desktop Safari'], ...phone } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...phone } },
  ],
});
