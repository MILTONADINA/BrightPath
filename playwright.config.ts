import { defineConfig, devices } from '@playwright/test';

// Set environment variable to indicate we're running Playwright
process.env.PLAYWRIGHT = 'true';

// Set default environment variables for E2E tests if not already set
process.env.VITE_SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://test.supabase.co';
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'test-anon-key';
process.env.VITE_SUPABASE_PROJECT_ID = process.env.VITE_SUPABASE_PROJECT_ID || 'test-project';
process.env.VITE_API_BASE_URL = process.env.VITE_API_BASE_URL || 'http://localhost:8080';
process.env.VITE_STORAGE_ENCRYPTION_KEY = process.env.VITE_STORAGE_ENCRYPTION_KEY || 'dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItdGVzdHMtMTIzNDU2Nzg5MA==';

export default defineConfig({
  testDir: './src/tests/e2e',
  // Temporarily exclude mobile tests (require test.use() refactoring)
  testIgnore: ['**/mobile-*.spec.ts', '**/pwa-install.spec.ts'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [['html', { outputFolder: 'playwright-report' }], ['json', { outputFile: 'test-results.json' }]]
    : 'html',
  // Global setup removed - env vars set in webServer config below
  use: {
    baseURL: 'http://localhost:8080',
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.CI ? 'retain-on-failure' : 'off',
    // Enhanced observability
    actionTimeout: 10000,
    navigationTimeout: 30000,
  },

  // Output directory for test artifacts
  outputDir: 'test-results',

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    // Mobile
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },
  ],

  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:8080',
    reuseExistingServer: !process.env.CI,
    env: {
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://test.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'test-anon-key',
      VITE_SUPABASE_PROJECT_ID: process.env.VITE_SUPABASE_PROJECT_ID || 'test-project',
      VITE_API_BASE_URL: process.env.VITE_API_BASE_URL || 'http://localhost:8080',
      VITE_STORAGE_ENCRYPTION_KEY: process.env.VITE_STORAGE_ENCRYPTION_KEY || 'dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItdGVzdHMtMTIzNDU2Nzg5MA==',
    },
  },
});
