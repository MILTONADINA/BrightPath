import { test, expect } from '@playwright/test';

/**
 * Session Expiry E2E Tests
 *
 * Verifies that when auth tokens are cleared or expired, the app correctly
 * redirects users to the authentication page instead of showing broken
 * protected content.
 */
test.describe('Session Expiry & Token Invalidation', () => {
  test('clearing auth tokens and navigating to protected route redirects to /auth', async ({ page }) => {
    // First, set a mock auth token (simulating a previously logged-in user)
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem(
        'sb-auth-token',
        JSON.stringify({
          access_token: 'mock-token-for-session-test',
          refresh_token: 'mock-refresh',
          expires_at: Date.now() + 3600000,
          user: { id: 'session-test-user', email: 'session@brightpath.school', role: 'admin' },
        }),
      );
    });

    // Now clear all auth state (simulating session expiry / logout)
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    // Navigate to a protected route
    await page.goto('/portal/dashboard');
    await page.waitForURL(/auth|login|signin/, { timeout: 10000 });

    const finalUrl = page.url();
    expect(
      finalUrl,
      `Expected redirect to auth page after clearing tokens, but ended up at: ${finalUrl}`,
    ).toMatch(/auth|login|signin/);
  });

  test('expired token in localStorage triggers redirect on protected route', async ({ page }) => {
    // Set a token that is already expired
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem(
        'sb-auth-token',
        JSON.stringify({
          access_token: 'expired-mock-token',
          refresh_token: 'expired-mock-refresh',
          expires_at: Date.now() - 3600000, // 1 hour in the past
          user: { id: 'expired-user', email: 'expired@brightpath.school', role: 'admin' },
        }),
      );
    });

    // Navigate to a protected route
    const response = await page.goto('/portal/dashboard');
    await page.waitForTimeout(3000);

    const finalUrl = page.url();
    const statusCode = response?.status() ?? 0;

    // Acceptable: redirect to auth, 401/403 status, or the app detects the
    // expired token and shows login UI
    const isRedirectedToAuth =
      finalUrl.includes('/auth') || finalUrl.includes('/login');
    const isBlockedByStatus = [401, 403].includes(statusCode);
    const loginFormVisible = await page
      .locator('input[type="email"], input[name="email"]')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedToAuth || isBlockedByStatus || loginFormVisible,
      `Expired token did not trigger auth redirect (URL: ${finalUrl}, status: ${statusCode}).`,
    ).toBe(true);
  });

  test('removing only access_token key triggers redirect', async ({ page }) => {
    // Set a valid-looking token, then surgically remove just the access_token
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

    const response = await page.goto('/portal/dashboard');
    await page.waitForTimeout(3000);

    const finalUrl = page.url();
    const statusCode = response?.status() ?? 0;

    const isRedirectedToAuth =
      finalUrl.includes('/auth') || finalUrl.includes('/login');
    const isBlockedByStatus = [401, 403].includes(statusCode);
    const loginFormVisible = await page
      .locator('input[type="email"], input[name="email"]')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedToAuth || isBlockedByStatus || loginFormVisible,
      `Empty access_token did not trigger auth redirect (URL: ${finalUrl}, status: ${statusCode}).`,
    ).toBe(true);
  });

  test('after token removal, /portal/students is not accessible', async ({ page }) => {
    // Clear everything
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    await page.goto('/portal/students');
    await page.waitForURL(/auth|login|signin/, { timeout: 10000 });

    const finalUrl = page.url();
    expect(
      finalUrl,
      `Expected redirect to auth page for /portal/students, got: ${finalUrl}`,
    ).toMatch(/auth|login|signin/);
  });
});
