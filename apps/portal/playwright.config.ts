import { defineConfig, devices } from '@playwright/test';
import { assertNotProductionApplicationUrl, resolveE2eSupabaseTarget } from './e2e/supabase-target.ts';

const serviceWorkerRequired = process.env.E2E_REQUIRE_SERVICE_WORKER === 'true';
const productionBuildRequired = serviceWorkerRequired || process.env.E2E_SERVE_BUILD === 'true';

// INV-SEC-045: the Supabase project is chosen in exactly one place. Unset means
// the loopback default; a production project is refused (this throws, so a
// misconfigured run fails here with a message instead of contacting it).
const supabaseTarget = resolveE2eSupabaseTarget(process.env);

// The origins the specs load (APP_URL) and probe with auth-bypass and
// cross-tenant requests (API_URL) are judged here too, before any spec starts.
// The specs read the variables themselves, so this is the one place both are
// refused. Unset or blank leaves each spec on its own loopback default.
assertNotProductionApplicationUrl('APP_URL', process.env.APP_URL);
assertNotProductionApplicationUrl('API_URL', process.env.API_URL);

export default defineConfig({
  testDir: './e2e',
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
      // Authenticated specs (auth.fixture.ts) sign in through the real form, so
      // they need a Supabase project that holds throwaway test accounts: a
      // local stack (`supabase start`) or an approved non-production project.
      // See supabase-target.ts and docs/testing/E2E_SETUP.md; the defaults and
      // the production refusal live there, not here.
      VITE_SUPABASE_URL: supabaseTarget.url,
      VITE_SUPABASE_PUBLISHABLE_KEY: supabaseTarget.publishableKey,
      VITE_SUPABASE_PROJECT_ID: supabaseTarget.projectId,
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
