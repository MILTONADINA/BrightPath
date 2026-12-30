import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';

/**
 * Session Expiry E2E Tests
 *
 * Verifies unauthenticated redirects and actual session invalidation. It never
 * fabricates a Supabase storage key: authenticated coverage uses the production
 * sign-in form and is explicitly NOT VERIFIED when credentials are unavailable.
 */
test.describe('Session Expiry & Token Invalidation', () => {
  test('clearing all storage and navigating to /admin/dashboard redirects away', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    await page.goto('/admin/dashboard', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => new URL(page.url()).pathname).not.toBe('/admin/dashboard');
  });

  test('without auth, /finance/dashboard is not accessible', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    await page.goto('/finance/dashboard', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => new URL(page.url()).pathname).not.toBe('/finance/dashboard');
  });

  test.describe('real session invalidation', () => {
    // skip-ledger: auth-S1
    test.skip(!authRequirements.default.available, authRequirements.default.notVerified);

    test('removing persisted browser state prevents session rehydration', async ({ authedPage }) => {
      await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(authedPage, '/profile', /my profile/i);

      await authedPage.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
      await authedPage.context().clearCookies();
      await authedPage.reload({ waitUntil: 'domcontentloaded' });
      await authedPage.goto('/profile', { waitUntil: 'domcontentloaded' });

      await expect.poll(() => new URL(authedPage.url()).pathname).not.toBe('/profile');
    });
  });
});
