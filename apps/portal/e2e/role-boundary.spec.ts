import { test, expect } from '@playwright/test';

/**
 * Role Boundary E2E Tests
 *
 * Verifies that unauthenticated users cannot access role-specific routes.
 * Without real Supabase auth, mock localStorage tokens are not sufficient
 * to authenticate — so all protected routes redirect to `/` (landing page).
 * These tests confirm the route guard works for each role-specific route.
 */
test.describe('Role Boundary Enforcement', () => {
  test.beforeEach(async ({ page }) => {
    // Ensure clean unauthenticated state
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();
  });

  test('unauthenticated user cannot access /finance/dashboard', async ({ page }) => {
    await page.goto('/finance/dashboard');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const isRedirectedAway = !finalUrl.includes('/finance/dashboard');

    expect(
      isRedirectedAway,
      `Unauthenticated user was able to access /finance/dashboard without restriction (URL: ${finalUrl}).`,
    ).toBe(true);
  });

  test('unauthenticated user cannot access /admin/dashboard', async ({ page }) => {
    await page.goto('/admin/dashboard');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const isRedirectedAway = !finalUrl.includes('/admin/dashboard');

    expect(
      isRedirectedAway,
      `Unauthenticated user was able to access /admin/dashboard without restriction (URL: ${finalUrl}).`,
    ).toBe(true);
  });

  test('unauthenticated user cannot access /staff', async ({ page }) => {
    await page.goto('/staff');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    // Must not remain on /staff (but allow /staff being part of redirect URL query params)
    const pathname = new URL(finalUrl).pathname;
    const isRedirectedAway = pathname !== '/staff' && pathname !== '/staff/';

    expect(
      isRedirectedAway,
      `Unauthenticated user was able to access /staff without restriction (URL: ${finalUrl}).`,
    ).toBe(true);
  });

  test('unauthenticated user cannot access /reports', async ({ page }) => {
    await page.goto('/reports');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const isRedirectedAway = !finalUrl.includes('/reports');

    expect(
      isRedirectedAway,
      `Unauthenticated user was able to access /reports without restriction (URL: ${finalUrl}).`,
    ).toBe(true);
  });

  test('unauthenticated user cannot access /teacher/home', async ({ page }) => {
    await page.goto('/teacher/home');
    await page.waitForTimeout(2000);

    const finalUrl = page.url();
    const isRedirectedAway = !finalUrl.includes('/teacher/home');

    expect(
      isRedirectedAway,
      `Unauthenticated user was able to access /teacher/home without restriction (URL: ${finalUrl}).`,
    ).toBe(true);
  });
});
