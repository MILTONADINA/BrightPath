import { test, expect } from '@playwright/test';

/**
 * Onboarding E2E Tests
 *
 * Covers tenant creation, admin invitation, and setup wizard journeys.
 * Without a seeded test DB, these are smoke-level: verifying public onboarding
 * routes render without crashing and that protected onboarding routes behave
 * correctly for unauthenticated users.
 */
test.describe('Onboarding Flow', () => {
  // E2E-ONBOARD-01: Tenant creation (school admin signup)
  test('school admin signup page renders tenant creation form', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/school-admin/signup');
    await page.waitForLoadState('networkidle');

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);

    // Signup page should render some form of input (email/name/school name)
    const anyInput = page.locator('input, [role="textbox"]');
    await expect(anyInput.first()).toBeVisible({ timeout: 15000 });
  });

  // E2E-ONBOARD-02: Admin invitation acceptance flow
  test('accept invitation page renders without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/accept-invitation');
    await page.waitForLoadState('networkidle');

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);

    // Page should either show form, error/info message, or redirect
    const finalUrl = page.url();
    const pageHasContent = (await page.textContent('body') ?? '').trim().length > 0;
    expect(pageHasContent, `accept-invitation should render content (URL: ${finalUrl})`).toBe(true);
  });

  // E2E-ONBOARD-03: Initial setup wizard — onboarding welcome screen is protected
  test('onboarding welcome route is protected and redirects unauthenticated users', async ({ page }) => {
    // Ensure clean unauthenticated state
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    await page.goto('/onboarding/welcome');
    await page.waitForTimeout(3000);

    const finalUrl = page.url();
    const pathname = new URL(finalUrl).pathname;

    // Unauthenticated users should be redirected away from /onboarding/welcome
    // (either to / or /auth) — the protected layout requires authentication
    const isRedirectedAway = pathname !== '/onboarding/welcome';
    const isAtPublicRoute =
      pathname === '/' ||
      pathname.startsWith('/auth') ||
      pathname.startsWith('/school-admin/signup');

    expect(
      isRedirectedAway || isAtPublicRoute,
      `Unauthenticated user was not redirected from /onboarding/welcome (URL: ${finalUrl})`,
    ).toBe(true);
  });
});
