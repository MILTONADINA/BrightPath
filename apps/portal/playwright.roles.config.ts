import { defineConfig, devices } from '@playwright/test';
import { resolveLocalEnv } from './e2e/seed/local-env';

/**
 * Per-role end-to-end suite. LOCAL ONLY: the portal dev server is pointed at
 * the local Supabase stack and proxies /api to the local backend, and
 * resolveLocalEnv() refuses any host that is not 127.0.0.1 or localhost.
 * Run it through `pnpm run e2e:roles`, which seeds before Playwright starts.
 */
const local = resolveLocalEnv();

export default defineConfig({
  testDir: './e2e/roles',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: 0,
  workers: 1,
  forbidOnly: true,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report-roles', open: 'never' }]],
  use: {
    baseURL: local.portalUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'pnpm dev',
    port: 8080,
    timeout: 90_000,
    // Never attach to an unknown server: it could be wired to a hosted project.
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: local.apiUrl,
      VITE_SUPABASE_PUBLISHABLE_KEY: local.publishableKey,
      VITE_SUPABASE_PROJECT_ID: 'local',
      VITE_ENV: 'test',
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
