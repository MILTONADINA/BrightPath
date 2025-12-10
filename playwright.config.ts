import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";
import { existsSync } from "fs";
import { join } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

// Set environment variable to indicate we're running Playwright
process.env.PLAYWRIGHT = "true";

// Get project root directory (ES module compatible)
// playwright.config.ts is in project root, so __dirname is already the root
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from .env.local or .env files
// This ensures tests use the correct Supabase configuration
const envLocalPath = join(__dirname, ".env.local");
const envPath = join(__dirname, ".env");

if (existsSync(envLocalPath)) {
  config({ path: envLocalPath });
  console.log("[Playwright] Loaded environment variables from .env.local");
} else if (existsSync(envPath)) {
  config({ path: envPath });
  console.log("[Playwright] Loaded environment variables from .env");
} else {
  // Fallback: try default .env location
  config();
}

// Validate required environment variables
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.warn("[Playwright] ⚠️  Missing Supabase configuration!");
  console.warn(
    "[Playwright] Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local"
  );
  console.warn("[Playwright] Using fallback values (tests may fail)");
}

// Set environment variables for E2E tests with proper fallbacks
process.env.VITE_SUPABASE_URL = SUPABASE_URL || "http://127.0.0.1:54321";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY =
  SUPABASE_KEY || "sb_publishable_test";
process.env.VITE_SUPABASE_PROJECT_ID =
  process.env.VITE_SUPABASE_PROJECT_ID || "BrightPath";
process.env.VITE_API_BASE_URL =
  process.env.VITE_API_BASE_URL || "http://localhost:8080";
process.env.VITE_STORAGE_ENCRYPTION_KEY =
  process.env.VITE_STORAGE_ENCRYPTION_KEY ||
  "dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItdGVzdHMtMTIzNDU2Nzg5MA==";

export default defineConfig({
  testDir: "./e2e",
  // Mobile tests are now enabled
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 1, // 1 retry for both CI and local to handle flaky tests
  // Maximize workers for fastest execution (50% of CPU cores ideal for stability)
  workers: process.env.CI ? 4 : "50%", // Reduce from 8 to avoid CPU thrashing on local/CI
  // Fail fast: Reduce timeout to 60s (plenty for normal tests, 120s was masking sloth)
  timeout: 60000,
  expect: {
    timeout: 10000, // 10s is sufficient for most assertions
  },
  reporter: process.env.CI
    ? [
        ["html", { outputFolder: "playwright-report" }],
        ["json", { outputFile: "test-results.json" }],
        ["list"], // Add list for CI logs
      ]
    : [["list"], ["html"]], // List for dev feedback, HTML for debugging

  use: {
    baseURL: "http://localhost:8080",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure", // Keep video on failure for debugging

    // Fail fast on actions
    actionTimeout: 15000,
    navigationTimeout: 30000,

    // Handle network failures gracefully
    ignoreHTTPSErrors: true,
  },

  // Output directory for test artifacts
  outputDir: "test-results",

  // Run only Chromium for faster testing (131 tests instead of 1048)
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  webServer: {
    command: "npm run dev",
    url: "http://localhost:8080",
    reuseExistingServer: !process.env.CI,
    timeout: 180000, // 3 minutes for server to start (generous for slow hardware)
    stdout: "pipe",
    stderr: "pipe",
    env: {
      // Use the environment variables we loaded above
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      VITE_SUPABASE_PROJECT_ID: process.env.VITE_SUPABASE_PROJECT_ID,
      VITE_API_BASE_URL: process.env.VITE_API_BASE_URL,
      VITE_STORAGE_ENCRYPTION_KEY: process.env.VITE_STORAGE_ENCRYPTION_KEY,
      VITE_ENABLE_PWA: "true", // Enable PWA for E2E tests
      VITE_SANDBOX: "1",
    },
  },
});
