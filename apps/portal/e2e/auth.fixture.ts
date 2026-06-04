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
 * Credentials MUST be supplied via the `E2E_USER_EMAIL` / `E2E_USER_PASSWORD`
 * env vars (a dedicated, low-privilege test account on a throwaway test
 * tenant — never the platform owner). There is intentionally no hardcoded
 * fallback: credentials must never live in the repo.
 */

const DEFAULT_SUPABASE_URL =
  process.env.VITE_SUPABASE_URL ||
  process.env.E2E_SUPABASE_URL ||
  'https://goyccjlekcczyyjipcqx.supabase.co';

// Publishable (anon) key — safe to ship as a default; it is the public key.
const DEFAULT_ANON_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.E2E_SUPABASE_ANON_KEY ||
  'sb_publishable_VEBWzGVt4QLRCbakgtommw_nKOsx9F0';

const DEFAULT_EMAIL = process.env.E2E_USER_EMAIL;
const DEFAULT_PASSWORD = process.env.E2E_USER_PASSWORD;

/**
 * Sign in via the actual login form. Going through the UI ensures every
 * supabase-js side-effect (auth state change listeners, token refresh,
 * onauthchange callbacks) runs in the correct order. Direct localStorage
 * injection would skip that lifecycle and the AuthContext would render
 * with `user=null` even though the storage adapter shows a hydrated key.
 */
async function loginViaUI(page: Page) {
  if (!DEFAULT_EMAIL || !DEFAULT_PASSWORD) {
    throw new Error(
      'E2E_USER_EMAIL and E2E_USER_PASSWORD must be set (use a dedicated test ' +
        'account, never the platform owner). Provide them via .env.local or CI secrets.',
    );
  }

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
