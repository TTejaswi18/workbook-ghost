// Playwright config: starts a static server so ES modules load over http.
import { defineConfig } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
  },
  webServer: {
    command: `npx serve . -l ${PORT} --no-clipboard`,
    url: `http://localhost:${PORT}/weekly-log/`,
    reuseExistingServer: true,
    timeout: 60000,
  },
});

