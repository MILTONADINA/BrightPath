import { defineConfig, devices } from '@playwright/test';

const serviceWorkerRequired =
  process.env.E2E_REQUIRE_SERVICE_WORKER === 'true';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  retries: 1,
  workers: 1,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:8080',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Vite's development server never emits the generated /sw.js worker.
    // The dedicated offline command builds with VITE_ENABLE_PWA=true, then
    // sets E2E_REQUIRE_SERVICE_WORKER=true so Playwright serves that build.
    // Ordinary E2E remains on the development server and may honestly skip
    // the production-only service-worker assertion.
    command: serviceWorkerRequired
      ? 'pnpm preview --host 127.0.0.1 --port 8080'
      : 'pnpm dev',
    port: 8080,
    timeout: serviceWorkerRequired ? 120000 : 60000,
    // Never let the offline job attach to an unrelated development server:
    // it must exercise the production build and its generated /sw.js.
    reuseExistingServer: !process.env.CI && !serviceWorkerRequired,
    env: {
      // Default to the real prod Supabase project so authenticated specs
      // (auth.fixture.ts) can sign in against the live auth API. The
      // publishable key is client-safe by Supabase's design — `sb_publishable_`
      // prefix is the explicit "OK to ship in client bundle" marker.
      // Override via env vars to point at a sandbox project.
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://goyccjlekcczyyjipcqx.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_VEBWzGVt4QLRCbakgtommw_nKOsx9F0',
      VITE_SUPABASE_PROJECT_ID: process.env.VITE_SUPABASE_PROJECT_ID || 'goyccjlekcczyyjipcqx',
      VITE_ENV: 'test',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
