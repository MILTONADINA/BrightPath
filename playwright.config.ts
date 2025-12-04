import { defineConfig, devices } from '@playwright/test';
import { config } from 'dotenv';
import { existsSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Set environment variable to indicate we're running Playwright
process.env.PLAYWRIGHT = 'true';

// Get project root directory (ES module compatible)
// playwright.config.ts is in project root, so __dirname is already the root
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from .env.local or .env files
// This ensures tests use the correct Supabase configuration
const envLocalPath = join(__dirname, '.env.local');
const envPath = join(__dirname, '.env');

if (existsSync(envLocalPath)) {
  config({ path: envLocalPath });
  console.log('[Playwright] Loaded environment variables from .env.local');
} else if (existsSync(envPath)) {
  config({ path: envPath });
  console.log('[Playwright] Loaded environment variables from .env');
} else {
  // Fallback: try default .env location
  config();
}

// Validate required environment variables
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.warn('[Playwright] ⚠️  Missing Supabase configuration!');
  console.warn('[Playwright] Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local');
  console.warn('[Playwright] Using fallback values (tests may fail)');
}

// Set environment variables for E2E tests with proper fallbacks
process.env.VITE_SUPABASE_URL = SUPABASE_URL || 'http://127.0.0.1:54321';
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = SUPABASE_KEY || 'sb_publishable_test';
process.env.VITE_SUPABASE_PROJECT_ID = process.env.VITE_SUPABASE_PROJECT_ID || 'BrightPath';
process.env.VITE_API_BASE_URL = process.env.VITE_API_BASE_URL || 'http://localhost:8080';
process.env.VITE_STORAGE_ENCRYPTION_KEY = process.env.VITE_STORAGE_ENCRYPTION_KEY || 'dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItdGVzdHMtMTIzNDU2Nzg5MA==';

export default defineConfig({
  testDir: './e2e',
  // Mobile tests are now enabled
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0, // Reduced from 2 to 1 for faster CI
  // Maximize workers for fastest execution (50% of CPU cores, or 8 max)
  workers: process.env.CI ? 8 : 8, // Use 8 workers for maximum parallelization
  // Increase worker timeout to prevent teardown timeouts
  // 2 minutes (120000ms) for weak hardware - loading takes longer
  timeout: 120000, // 2 minutes per test (generous timeout for slow hardware)
  expect: {
    timeout: 120000, // 2 minutes for assertions (generous timeout for slow hardware)
  },
  reporter: process.env.CI
    ? [['html', { outputFolder: 'playwright-report' }], ['json', { outputFile: 'test-results.json' }]]
    : 'html',
  // Global setup removed - env vars set in webServer config below
  use: {
    baseURL: 'http://localhost:8080',
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.CI ? 'retain-on-failure' : 'off',
    // Enhanced observability - 2 minutes for weak hardware
    actionTimeout: 120000, // 2 minutes for actions (generous timeout for slow hardware)
    navigationTimeout: 120000, // 2 minutes for navigation (generous timeout for slow hardware)
    // Handle network failures gracefully
    ignoreHTTPSErrors: true,
    // Enable service worker in test environment
    storageState: undefined, // Don't persist storage between tests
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
    timeout: 180000, // 3 minutes for server to start (generous for slow hardware)
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      // Use the environment variables we loaded above
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      VITE_SUPABASE_PROJECT_ID: process.env.VITE_SUPABASE_PROJECT_ID,
      VITE_API_BASE_URL: process.env.VITE_API_BASE_URL,
      VITE_STORAGE_ENCRYPTION_KEY: process.env.VITE_STORAGE_ENCRYPTION_KEY,
      VITE_ENABLE_PWA: 'true', // Enable PWA for E2E tests
      VITE_SANDBOX: '1',
    },
  },
});
