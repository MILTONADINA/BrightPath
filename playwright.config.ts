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
  testDir: './e2e',
  // Mobile tests are now enabled
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0, // Reduced from 2 to 1 for faster CI
  workers: process.env.CI ? 4 : undefined, // Increased to 4 for faster parallel execution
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
    actionTimeout: process.env.CI ? 10000 : 10000, // Increased for CI stability
    navigationTimeout: process.env.CI ? 60000 : 60000, // Increased for CI stability
    // Handle network failures gracefully
    ignoreHTTPSErrors: true,
  },

  // Output directory for test artifacts
  outputDir: 'test-results',

  // In CI, run only critical browsers for speed. Locally, run all browsers for comprehensive testing.
  projects: process.env.CI
    ? [
        // CI: Only run desktop Chrome for fastest execution (mobile tests can run locally)
        {
          name: 'chromium',
          use: { ...devices['Desktop Chrome'] },
        },
      ]
    : [
        // Local: Run all browsers for comprehensive testing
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
        // Mobile Browsers
        {
          name: 'Mobile Chrome - Pixel 5',
          use: { ...devices['Pixel 5'] },
        },
        {
          name: 'Mobile Chrome - Small',
          use: { ...devices['Galaxy S9+'] },
        },
        {
          name: 'Mobile Safari - iPhone 14',
          use: { ...devices['iPhone 14'] },
        },
        // Tablet Browsers
        {
          name: 'Tablet Chrome - iPad',
          use: { ...devices['iPad (gen 7)'] },
        },
        {
          name: 'Tablet Safari - iPad Mini',
          use: { ...devices['iPad Mini'] },
        },
      ],

  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:8080',
    reuseExistingServer: !process.env.CI,
    timeout: 120000, // 2 minutes for server to start
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://test.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'test-anon-key',
      VITE_SUPABASE_PROJECT_ID: process.env.VITE_SUPABASE_PROJECT_ID || 'test-project',
      VITE_API_BASE_URL: process.env.VITE_API_BASE_URL || 'http://localhost:8080',
      VITE_STORAGE_ENCRYPTION_KEY: process.env.VITE_STORAGE_ENCRYPTION_KEY || 'dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItdGVzdHMtMTIzNDU2Nzg5MA==',
      VITE_ENABLE_PWA: 'false',
      VITE_SANDBOX: '1',
    },
  },
});
