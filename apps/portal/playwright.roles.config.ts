import { defineConfig, devices } from '@playwright/test';
import { resolveLocalEnv, type LocalEnv } from './e2e/seed/local-env';

/**
 * Per-role end-to-end suite. LOCAL ONLY: the portal dev server is pointed at
 * the local Supabase stack and proxies /api to the local backend, and
 * resolveLocalEnv() refuses any host that is not 127.0.0.1 or localhost.
 * Run it through `pnpm run e2e:roles`, which seeds before Playwright starts.
 *
 * `--list` only enumerates tests: it must work without the stack, so it gets
 * inert placeholders instead of a stack lookup. No test runs in that mode.
 */
const listOnly = process.argv.includes('--list');
const PLACEHOLDER: LocalEnv = {
  apiUrl: 'http://127.0.0.1:54321',
  dbUrl: 'postgresql://127.0.0.1:54322/postgres',
  backendUrl: 'http://127.0.0.1:3000',
  portalUrl: 'http://localhost:8080',
  anonKey: 'list-only',
  serviceKey: 'list-only',
  publishableKey: 'list-only',
};
const local = listOnly ? PLACEHOLDER : resolveLocalEnv();
// The dev server must listen where the tests expect it (APP_URL), not on a fixed port.
const portalPort = Number(new URL(local.portalUrl).port) || 80;

export default defineConfig({
  testDir: './e2e/roles',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: 0,
  workers: 1,
  forbidOnly: true,
  // Proves the backend and the database are the local stack even when seedRoles() was not run first.
  globalSetup: listOnly ? undefined : './e2e/global-setup.ts',
  reporter: [['list'], ['html', { outputFolder: 'playwright-report-roles', open: 'never' }]],
  use: {
    baseURL: local.portalUrl,
    // Traces record every filled value, i.e. the generated account passwords typed into the login form.
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `pnpm dev --port ${portalPort} --strictPort`,
    port: portalPort,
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
