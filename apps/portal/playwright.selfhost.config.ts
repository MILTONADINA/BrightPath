import { defineConfig, devices } from '@playwright/test';

// Local-only fixture: no shared stack, provider credentials or deployed target.
export default defineConfig({
  testDir: './e2e',
  testMatch: 'selfhost-headers.spec.ts',
  workers: 2,
  retries: 0,
  forbidOnly: true,
  reporter: [['list'], ['json', { outputFile: './test-results/selfhost-headers-report.json' }]],
  outputDir: './test-results/selfhost-headers',
  use: { ...devices['Desktop Chrome'] },
});
