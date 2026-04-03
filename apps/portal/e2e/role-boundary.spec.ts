import { test, expect } from '@playwright/test';

/**
 * Role Boundary E2E Tests
 *
 * Verifies that users with limited roles cannot access routes reserved for
 * higher-privilege roles. Uses mock auth tokens in localStorage to simulate
 * different role contexts, then asserts the app redirects or denies access.
 */
test.describe('Role Boundary Enforcement', () => {
  /**
   * Helper: set a mock Supabase auth token with the given role in localStorage.
   */
  async function setMockAuthWithRole(page: import('@playwright/test').Page, role: string) {
    await page.goto('/');
    await page.evaluate((r) => {
      localStorage.setItem(
        'sb-auth-token',
        JSON.stringify({
          access_token: `mock-token-for-e2e-${r}`,
          refresh_token: 'mock-refresh',
          expires_at: Date.now() + 3600000,
          user: {
            id: `e2e-${r}-user`,
            email: `e2e-${r}@brightpath.school`,
            role: r,
            app_metadata: { role: r },
            user_metadata: { role: r },
          },
        }),
      );
    }, role);
  }

  test('teacher role cannot access /portal/finance/dashboard', async ({ page }) => {
    await setMockAuthWithRole(page, 'teacher');

    const response = await page.goto('/portal/finance/dashboard');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const statusCode = response?.status() ?? 0;

    // Acceptable outcomes:
    // 1. Redirect away from finance (to dashboard, auth, or access-denied)
    // 2. 403 status
    // 3. Access denied message visible on page
    const isRedirectedAway = !finalUrl.includes('/finance/dashboard');
    const isForbidden = statusCode === 403;

    const accessDeniedVisible = await page
      .locator('text=/access denied|unauthorized|forbidden|not authorized|permission/i')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedAway || isForbidden || accessDeniedVisible,
      `Teacher was able to access /portal/finance/dashboard without restriction ` +
      `(URL: ${finalUrl}, status: ${statusCode}).`,
    ).toBe(true);
  });

  test('teacher role cannot access /portal/settings/billing', async ({ page }) => {
    await setMockAuthWithRole(page, 'teacher');

    const response = await page.goto('/portal/settings/billing');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const statusCode = response?.status() ?? 0;

    const isRedirectedAway = !finalUrl.includes('/settings/billing');
    const isForbidden = statusCode === 403;

    const accessDeniedVisible = await page
      .locator('text=/access denied|unauthorized|forbidden|not authorized|permission/i')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedAway || isForbidden || accessDeniedVisible,
      `Teacher was able to access /portal/settings/billing without restriction ` +
      `(URL: ${finalUrl}, status: ${statusCode}).`,
    ).toBe(true);
  });

  test('parent role cannot access /portal/admin/dashboard', async ({ page }) => {
    await setMockAuthWithRole(page, 'parent');

    const response = await page.goto('/portal/admin/dashboard');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const statusCode = response?.status() ?? 0;

    const isRedirectedAway = !finalUrl.includes('/admin/dashboard');
    const isForbidden = statusCode === 403;

    const accessDeniedVisible = await page
      .locator('text=/access denied|unauthorized|forbidden|not authorized|permission/i')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedAway || isForbidden || accessDeniedVisible,
      `Parent was able to access /portal/admin/dashboard without restriction ` +
      `(URL: ${finalUrl}, status: ${statusCode}).`,
    ).toBe(true);
  });

  test('parent role cannot access /portal/staff', async ({ page }) => {
    await setMockAuthWithRole(page, 'parent');

    const response = await page.goto('/portal/staff');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const statusCode = response?.status() ?? 0;

    const isRedirectedAway = !finalUrl.includes('/portal/staff');
    const isForbidden = statusCode === 403;

    const accessDeniedVisible = await page
      .locator('text=/access denied|unauthorized|forbidden|not authorized|permission/i')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedAway || isForbidden || accessDeniedVisible,
      `Parent was able to access /portal/staff without restriction ` +
      `(URL: ${finalUrl}, status: ${statusCode}).`,
    ).toBe(true);
  });

  test('student role cannot access /portal/finance/dashboard', async ({ page }) => {
    await setMockAuthWithRole(page, 'student');

    const response = await page.goto('/portal/finance/dashboard');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const statusCode = response?.status() ?? 0;

    const isRedirectedAway = !finalUrl.includes('/finance/dashboard');
    const isForbidden = statusCode === 403;

    const accessDeniedVisible = await page
      .locator('text=/access denied|unauthorized|forbidden|not authorized|permission/i')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(
      isRedirectedAway || isForbidden || accessDeniedVisible,
      `Student was able to access /portal/finance/dashboard without restriction ` +
      `(URL: ${finalUrl}, status: ${statusCode}).`,
    ).toBe(true);
  });
});
