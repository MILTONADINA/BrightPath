import { test, expect } from '@playwright/test';

/**
 * Session Expiry E2E Tests
 *
 * Verifies that without valid Supabase auth, the app redirects users away
 * from protected routes. The app redirects to `/` (landing page) or `/auth`
 * depending on the route guard configuration.
 *
 * Note: Mock localStorage tokens do not authenticate with Supabase, so
 * clearing storage and navigating to a protected route always redirects.
 */
test.describe('Session Expiry & Token Invalidation', () => {
  test('clearing all storage and navigating to /admin/dashboard redirects away', async ({ page }) => {
    // Start fresh and clear everything
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    // Navigate to a protected route
    await page.goto('/admin/dashboard');
    await page.waitForTimeout(3000);

    const finalUrl = page.url();
    // Should NOT remain on /admin/dashboard — should be at / or /auth
    expect(
      finalUrl,
      `Expected redirect away from /admin/dashboard after clearing tokens, but ended up at: ${finalUrl}`,
    ).not.toContain('/admin/dashboard');
  });

  test('invalid token in localStorage does not grant access to protected route', async ({ page }) => {
    // Set an obviously invalid/expired token
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem(
        'sb-auth-token',
        JSON.stringify({
          access_token: 'totally-invalid-garbage-token',
          refresh_token: 'invalid-refresh',
          expires_at: Date.now() - 3600000, // 1 hour in the past
          user: { id: 'expired-user', email: 'expired@brightpath.school', role: 'admin' },
        }),
      );
    });

    // Navigate to a protected route
    await page.goto('/admin/dashboard');
    await page.waitForTimeout(3000);

    const finalUrl = page.url();

    // Should be redirected away — either to / or /auth
    const isRedirectedAway = !finalUrl.includes('/admin/dashboard');
    const isAtLandingOrAuth =
      finalUrl.endsWith('/')
      || finalUrl.endsWith(':8080/')
      || finalUrl.includes('/auth');
    const loginFormVisible = await page
      .locator('input[type="email"], input[name="email"]')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedAway || isAtLandingOrAuth || loginFormVisible,
      `Invalid token did not trigger redirect (URL: ${finalUrl}).`,
    ).toBe(true);
  });

  test('empty access_token does not grant access to protected route', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem(
        'sb-auth-token',
        JSON.stringify({
          access_token: '',
          refresh_token: 'mock-refresh',
          expires_at: Date.now() + 3600000,
          user: { id: 'partial-user', email: 'partial@brightpath.school', role: 'admin' },
        }),
      );
    });

    await page.goto('/finance/dashboard');
    await page.waitForTimeout(3000);

    const finalUrl = page.url();

    const isRedirectedAway = !finalUrl.includes('/finance/dashboard');
    const isAtLandingOrAuth =
      finalUrl.endsWith('/')
      || finalUrl.endsWith(':8080/')
      || finalUrl.includes('/auth');
    const loginFormVisible = await page
      .locator('input[type="email"], input[name="email"]')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedAway || isAtLandingOrAuth || loginFormVisible,
      `Empty access_token did not trigger redirect (URL: ${finalUrl}).`,
    ).toBe(true);
  });

  test('without auth, /finance/dashboard is not accessible', async ({ page }) => {
    // Clear everything
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    await page.goto('/finance/dashboard');
    await page.waitForTimeout(3000);

    const finalUrl = page.url();
    // Should not remain on /finance/dashboard
    expect(
      finalUrl,
      `Expected redirect away from /finance/dashboard, got: ${finalUrl}`,
    ).not.toContain('/finance/dashboard');
  });
});
