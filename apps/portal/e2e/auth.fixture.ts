import { test as base, type Page } from '@playwright/test';

/**
 * E2E auth fixture — signs in as a real Supabase user, stores the
 * session JWT in localStorage under the same key the production portal
 * client uses (`sb-<project_ref>-auth-token`), so the rendered page
 * thinks the user is already authenticated.
 *
 * Used by the student-enrollment, tenant-isolation, and any other spec
 * that needs to exercise authenticated UI without going through the
 * actual login form on every test.
 *
 * Credentials default to the master dev account (`miltonadina@gmail.com`)
 * — override per-spec via the `E2E_*` env vars or by spreading the
 * fixture and supplying your own.
 */

const DEFAULT_SUPABASE_URL =
  process.env.VITE_SUPABASE_URL ||
  process.env.E2E_SUPABASE_URL ||
  'https://goyccjlekcczyyjipcqx.supabase.co';

const DEFAULT_ANON_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.E2E_SUPABASE_ANON_KEY ||
  'sb_publishable_VEBWzGVt4QLRCbakgtommw_nKOsx9F0';

const DEFAULT_EMAIL = process.env.E2E_USER_EMAIL || 'miltonadina@gmail.com';
const DEFAULT_PASSWORD = process.env.E2E_USER_PASSWORD || 'myltonnE@9906.';

/**
 * Sign in via the actual login form. Going through the UI ensures every
 * supabase-js side-effect (auth state change listeners, token refresh,
 * onauthchange callbacks) runs in the correct order. Direct localStorage
 * injection would skip that lifecycle and the AuthContext would render
 * with `user=null` even though the storage adapter shows a hydrated key.
 */
async function loginViaUI(page: Page) {
  await page.goto('/auth', { waitUntil: 'domcontentloaded' });

  // The shadcn `Input` wrapper drops the `id`/`name` props in some
  // renders, so target by accessible role / label instead.
  const emailInput = page.getByRole('textbox', { name: /email or username/i });
  const passwordInput = page.getByRole('textbox', { name: /^password$/i });
  const submitBtn = page.getByRole('button', { name: /^sign in$/i });

  await emailInput.waitFor({ timeout: 10_000 });
  await emailInput.fill(DEFAULT_EMAIL);
  await passwordInput.fill(DEFAULT_PASSWORD);
  await submitBtn.click();

  // Wait until we leave /auth — successful sign-in triggers a route
  // change to either / or a role-based home (/dashboard, /admin, etc.).
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), {
    timeout: 30_000,
  });
}

export const test = base.extend<{ authedPage: Page }>({
  authedPage: async ({ page }, use) => {
    await loginViaUI(page);
    await use(page);
  },
});

export { expect } from '@playwright/test';
