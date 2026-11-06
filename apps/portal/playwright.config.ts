import { defineConfig, devices } from '@playwright/test';

const serviceWorkerRequired = process.env.E2E_REQUIRE_SERVICE_WORKER === 'true';
const productionBuildRequired = serviceWorkerRequired || process.env.E2E_SERVE_BUILD === 'true';

export default defineConfig({
  testDir: './e2e',
  // The per-role suite needs the local stack and its own config (pnpm run e2e:roles).
  testIgnore: ['roles/**'],
  timeout: 30000,
  retries: 0,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'html',
  use: {
    baseURL: process.env.APP_URL || 'http://localhost:8080',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Vite's development server never emits the generated /sw.js worker.
    // The dedicated offline command builds with VITE_ENABLE_PWA=true, then
    // sets E2E_REQUIRE_SERVICE_WORKER=true so Playwright serves that build.
    // Ordinary E2E remains on the development server and may honestly skip
    // the production-only service-worker assertion.
    command: productionBuildRequired ? 'pnpm preview --host 127.0.0.1 --port 8080' : 'pnpm dev',
    port: 8080,
    timeout: productionBuildRequired ? 120000 : 60000,
    // Never let a production-build lane attach to an unrelated development
    // server: offline and full local E2E proofs must exercise the dist tree
    // generated immediately before Playwright starts.
    reuseExistingServer: !process.env.CI && !productionBuildRequired,
    env: {
      // Default to the real prod Supabase project so authenticated specs
      // (auth.fixture.ts) can sign in against the live auth API. The
      // publishable key is client-safe by Supabase's design — `sb_publishable_`
      // prefix is the explicit "OK to ship in client bundle" marker.
      // Override via env vars to point at a sandbox project.
      VITE_SUPABASE_URL:
        process.env.VITE_SUPABASE_URL || 'https://goyccjlekcczyyjipcqx.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY:
        process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
        'sb_publishable_VEBWzGVt4QLRCbakgtommw_nKOsx9F0',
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
