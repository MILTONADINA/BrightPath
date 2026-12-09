import { defineConfig, devices } from '@playwright/test';
import { resolveE2ESupabaseTarget } from './e2e/supabase-target.ts';
import { stagingTlsLaunchArgs } from './e2e/staging-tls.ts';

const serviceWorkerRequired = process.env.E2E_REQUIRE_SERVICE_WORKER === 'true';
const productionBuildRequired = serviceWorkerRequired || process.env.E2E_SERVE_BUILD === 'true';
// Fixture-only staging work must not build, sync, start or reuse another job's local server.
const externalStaging = process.env.E2E_EXTERNAL_STAGING === 'true';
if (
  externalStaging &&
  (process.env.APP_URL !== 'https://bp-staging.localhost:18443' || productionBuildRequired)
) {
  throw new Error(
    'REFUSED: external staging requires staging A APP_URL and cannot claim a locally built PWA.'
  );
}
// Throws (and stops the run) when the configured Supabase target is production or an
// unapproved hosted project. There is no hosted default (INV-SEC-053).
const supabaseTarget = externalStaging ? null : resolveE2ESupabaseTarget(process.env);

export default defineConfig({
  testDir: './e2e',
  // Per-role journeys need the stack; self-host policy trials have their own
  // production-build lane in gate [71] (playwright.selfhost.config.ts).
  testIgnore: ['roles/**', 'selfhost-headers.spec.ts'],
  timeout: 30000,
  retries: 0,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'html',
  // Keep prebuilt sibling fixtures intact when Playwright clears its outputs.
  outputDir: './test-results/portal',
  use: {
    baseURL: process.env.APP_URL || 'http://localhost:8080',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: supabaseTarget
    ? {
        // Vite's development server never emits the generated /sw.js worker.
        // The PWA-off command (test:e2e:offline) sets E2E_SERVE_BUILD=true so
        // Playwright serves the production build it has just made.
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
          // The Supabase target comes only from the resolver (INV-SEC-053): the local
          // stack by default, a hosted project only with ALLOW_HOSTED_SUPABASE_TARGET=true.
          VITE_SUPABASE_URL: supabaseTarget.apiUrl,
          VITE_SUPABASE_PUBLISHABLE_KEY: supabaseTarget.publishableKey,
          VITE_SUPABASE_PROJECT_ID: supabaseTarget.projectId,
          VITE_ENV: 'test',
        },
      }
    : undefined,
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Pins the local staging leaf only (e2e/staging-tls.ts); empty for every other target.
        launchOptions: { args: stagingTlsLaunchArgs(process.env) },
      },
    },
  ],
});
