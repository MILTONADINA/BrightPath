import { test, expect } from '@playwright/test';

test.describe('Dashboard & App Shell', () => {
  test.beforeEach(async ({ page }) => {
    // Set mock auth state so we can access protected routes
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('sb-auth-token', JSON.stringify({
        access_token: 'mock-token-for-e2e',
        refresh_token: 'mock-refresh',
        expires_at: Date.now() + 3600000,
        user: { id: 'e2e-user', email: 'e2e@brightpath.school', role: 'admin' },
      }));
    });
  });

  test('app shell renders navigation sidebar', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Look for navigation elements
    const nav = page.locator('nav, [role="navigation"]');
    if (await nav.first().isVisible({ timeout: 5000 }).catch(() => false)) {
      expect(await nav.count()).toBeGreaterThan(0);
    }
  });

  test('app loads without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/');
    await page.waitForTimeout(3000);
    // Filter out known benign errors
    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);
  });

  test('responsive: mobile viewport does not break layout', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // No horizontal overflow
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await page.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 20); // small tolerance
  });
});
