import { type Page } from '@playwright/test';
import { test, expect } from './auth.fixture';
import { API_REQUIRED } from './require-api';

/**
 * Fee Payment Flow — money-path E2E.
 *
 * WHY THIS FILE LOOKS THE WAY IT DOES
 * -----------------------------------
 * It used to fabricate a session by writing `localStorage['sb-auth-token']`.
 * supabase-js never reads that key (the real one is
 * `sb-<project_ref>-auth-token`), and even the correct key injected directly
 * skips the auth lifecycle, so `AuthContext` renders with `user=null` — see
 * the note in auth.fixture.ts. The portal therefore bounced every one of
 * these tests to /auth, and the file handled that in the two worst ways
 * available:
 *
 *   - `if (page.url().includes('/auth')) { test.skip(); return; }` — a bare,
 *     message-less skip on both list-content tests, so the invoice and
 *     payment assertions had NEVER run, and the report said only "skipped".
 *   - the two "renders without crashing" tests asserted `pageerror` was empty
 *     against the LOGIN page while claiming to cover /finance/invoices and
 *     /finance/payments — green, having checked nothing about the money path.
 *
 * The precondition is real now, and its absence is never silent:
 *
 *   - E2E_USER_EMAIL / E2E_USER_PASSWORD set → auth.fixture signs in through
 *     the actual login form and every assertion below runs for real.
 *   - Unset with E2E_REQUIRE_API unset (CI today) → the whole group is
 *     skipped carrying the NOT VERIFIED text, which says coverage is ABSENT
 *     rather than the reassuring "skipping". CI deliberately leaves the flag
 *     off: it serves no API and this repository has zero Actions secrets, so
 *     requiring one would be an unpassable gate (docs/OWNER_ACTIONS.md §5b).
 *   - Unset with E2E_REQUIRE_API=true → nothing is skipped. auth.fixture
 *     throws its "E2E_USER_EMAIL and E2E_USER_PASSWORD must be set" error and
 *     the run fails loudly, which is the point of the flag.
 *   - Signed in but redirected away anyway (role without finance access, dead
 *     session) → requireFinanceView() applies the same two-branch rule
 *     per test, so a bounced navigation can never be read as a pass.
 */

const HAS_E2E_CREDENTIALS = Boolean(
  process.env.E2E_USER_EMAIL && process.env.E2E_USER_PASSWORD,
);

const NOT_VERIFIED_NO_SESSION =
  'NOT VERIFIED: the authenticated finance checks (invoice list, payment ' +
  'list) did NOT run — E2E_USER_EMAIL / E2E_USER_PASSWORD are unset, so no ' +
  'real session could be established and nothing about the money path was ' +
  'exercised. Supply a dedicated low-privilege test account to run them, or ' +
  'set E2E_REQUIRE_API=true to make their absence a failure ' +
  '(docs/OWNER_ACTIONS.md §5b).';

/**
 * Guard for "we asked for a finance page and the portal sent us to /auth".
 *
 * Same two branches as require-api.ts, for the session precondition rather
 * than the API one: fail loudly when the run claims to require real coverage,
 * otherwise skip with a message and an annotation that read as ABSENT
 * coverage. Returns true when the caller should proceed to assert.
 */
function requireFinanceView(page: Page, what: string): boolean {
  const url = page.url();
  if (!/\/(auth|login|signin)\b/.test(new URL(url).pathname)) return true;

  const message =
    `NOT VERIFIED: ${what} — the portal redirected to ${url}, so the finance ` +
    `view never rendered and this money-path assertion did not run. Set ` +
    `E2E_REQUIRE_API=true to make this a failure.`;

  if (API_REQUIRED) {
    throw new Error(
      `${what}: redirected to ${url} with E2E_REQUIRE_API=true — refusing to ` +
        `report success for a finance check that did not execute.`,
    );
  }

  test.info().annotations.push({ type: 'not-verified', description: message });
  // skip-ledger: finance-S1
  test.skip(true, message);
  return false;
}

/** Errors that say nothing about the page under test. */
function realPageErrors(errors: string[]): string[] {
  return errors.filter(
    (e) =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch'),
  );
}

test.describe('Fee Payment Flow', () => {
  test.describe('Authenticated finance routes', () => {
    // Boolean form at group scope: evaluated while the file is loaded, so the
    // tests are marked skipped before the authedPage fixture is ever built.
    // Deliberately NOT skipped when E2E_REQUIRE_API=true — there the missing
    // credentials must surface as a failure from auth.fixture, not a skip.
    // skip-ledger: finance-S1
    test.skip(
      !HAS_E2E_CREDENTIALS && !API_REQUIRED,
      NOT_VERIFIED_NO_SESSION,
    );

    test('invoice list page renders without crashing', async ({ authedPage: page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/finance/invoices');
      await page.waitForLoadState('networkidle');

      if (!requireFinanceView(page, test.info().title)) return;

      expect(realPageErrors(errors)).toHaveLength(0);
    });

    test('invoice list shows table or empty state', async ({ authedPage: page }) => {
      await page.goto('/finance/invoices');
      await page.waitForLoadState('networkidle');

      if (!requireFinanceView(page, test.info().title)) return;

      // Should show either a data table or an empty state message
      const content = page.locator(
        'table, [role="grid"], [class*="DataGrid"], text=/no invoices/i, text=/no data/i, text=/no records/i'
      );
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });

    test('payment list page renders without crashing', async ({ authedPage: page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/finance/payments');
      await page.waitForLoadState('networkidle');

      if (!requireFinanceView(page, test.info().title)) return;

      expect(realPageErrors(errors)).toHaveLength(0);
    });

    test('payment list shows table or empty state', async ({ authedPage: page }) => {
      await page.goto('/finance/payments');
      await page.waitForLoadState('networkidle');

      if (!requireFinanceView(page, test.info().title)) return;

      const content = page.locator(
        'table, [role="grid"], [class*="DataGrid"], text=/no payments/i, text=/no data/i, text=/no records/i'
      );
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });
  });

  // These need no session — they assert that the ABSENCE of one is enforced —
  // so they run everywhere, credentials or not.
  test.describe('Unauthenticated access', () => {
    test('unauthenticated access to /finance/invoices redirects to auth', async ({ page }) => {
      // Clear any existing auth state
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());

      await page.goto('/finance/invoices');
      await page.waitForURL(/auth|login|signin/, { timeout: 10000 });
    });

    test('unauthenticated access to /finance/payments redirects to auth', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());

      await page.goto('/finance/payments');
      await page.waitForURL(/auth|login|signin/, { timeout: 10000 });
    });

    test('unauthenticated access to /finance/dashboard redirects to auth', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());

      await page.goto('/finance/dashboard');
      await page.waitForURL(/auth|login|signin/, { timeout: 10000 });
    });
  });
});
