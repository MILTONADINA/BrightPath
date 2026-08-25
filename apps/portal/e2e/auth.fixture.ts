import { test as base, type Page } from '@playwright/test';
import {
  requirementLabels,
  resolvePrincipalCredentials,
  type AuthPrincipal,
} from './auth-principals';

/**
 * E2E auth fixtures sign in through the real portal form. This deliberately
 * avoids direct storage injection: the production client owns encrypted
 * persistence, auth-state listeners, refresh, and profile hydration.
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

const PRINCIPAL_CREDENTIALS = resolvePrincipalCredentials(process.env);

export const authRequirements = Object.fromEntries(
  (Object.keys(PRINCIPAL_CREDENTIALS) as AuthPrincipal[]).map((principal) => [
    principal,
    {
      available: PRINCIPAL_CREDENTIALS[principal] !== null,
      notVerified:
        `NOT VERIFIED: the ${principal} authenticated Playwright journey did not run; ` +
        `${requirementLabels[principal]} are unset.`,
    },
  ]),
) as Record<AuthPrincipal, { available: boolean; notVerified: string }>;

/**
 * Sign in via the actual login form. Going through the UI ensures every
 * supabase-js side-effect (auth state change listeners, token refresh,
 * onauthchange callbacks) runs in the correct order. Direct localStorage
 * injection would skip that lifecycle and the AuthContext would render
 * with `user=null` even though the storage adapter shows a hydrated key.
 */
async function loginViaUI(page: Page, principal: AuthPrincipal) {
  const pair = PRINCIPAL_CREDENTIALS[principal];
  if (!pair) {
    throw new Error(
      `${requirementLabels[principal]} must be set with a dedicated test account; ` +
        'never use the platform owner.',
    );
  }

  await page.goto('/auth', { waitUntil: 'domcontentloaded' });

  const emailInput = page.locator('#email-login, input[name="email"]').first();
  const passwordInput = page.locator('#password, input[type="password"]').first();
  const submitBtn = page.getByRole('button', { name: /^sign in$/i });

  await emailInput.waitFor({ timeout: 10_000 });
  await emailInput.fill(pair.email);
  await passwordInput.fill(pair.password);
  await submitBtn.click();

  // Wait until we leave /auth — successful sign-in triggers a route
  // change to either / or a role-based home (/dashboard, /admin, etc.).
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), {
    timeout: 30_000,
  });
}

type AuthFixtures = {
  authedPage: Page;
  adminPage: Page;
  teacherPage: Page;
  parentPage: Page;
  studentPage: Page;
  financePage: Page;
};

async function authenticatedPage(
  page: Page,
  use: (page: Page) => Promise<void>,
  principal: AuthPrincipal,
) {
  await loginViaUI(page, principal);
  await use(page);
}

export const test = base.extend<AuthFixtures>({
  authedPage: async ({ page }, use) => {
    await authenticatedPage(page, use, 'default');
  },
  adminPage: async ({ page }, use) => {
    await authenticatedPage(page, use, 'admin');
  },
  teacherPage: async ({ page }, use) => {
    await authenticatedPage(page, use, 'teacher');
  },
  parentPage: async ({ page }, use) => {
    await authenticatedPage(page, use, 'parent');
  },
  studentPage: async ({ page }, use) => {
    await authenticatedPage(page, use, 'student');
  },
  financePage: async ({ page }, use) => {
    await authenticatedPage(page, use, 'finance');
  },
});

export { expect } from '@playwright/test';
