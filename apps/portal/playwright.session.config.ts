import { defineConfig, devices } from '@playwright/test';

// Isolated loopback transport fixture; no provider, shared stack or env files.
export default defineConfig({
  testDir: './e2e',
  testMatch: 'portal-session-custody.spec.ts',
  workers: 2,
  retries: 0,
  forbidOnly: true,
  reporter: 'list',
  outputDir: './test-results/session-custody',
  timeout: 20000,
  use: { ...devices['Desktop Chrome'] },
});
