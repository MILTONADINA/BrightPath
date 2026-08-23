import { test, expect } from './auth.fixture';

test.describe('Dashboard & App Shell', () => {
  test('app shell renders navigation sidebar', async ({ authedPage }) => {
    await authedPage.goto('/profile');
    await authedPage.waitForLoadState('networkidle');
    // Look for navigation elements
    const nav = authedPage.locator('nav, [role="navigation"]');
    await expect(nav.first()).toBeVisible({ timeout: 5000 });
  });

  test('app loads without crashing', async ({ authedPage }) => {
    const errors: string[] = [];
    authedPage.on('pageerror', (err) => errors.push(err.message));
    await authedPage.goto('/profile');
    await authedPage.waitForTimeout(3000);
    // Filter out known benign errors
    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);
  });

  test('responsive: mobile viewport does not break layout', async ({ authedPage }) => {
    await authedPage.setViewportSize({ width: 375, height: 812 });
    await authedPage.goto('/profile');
    await authedPage.waitForLoadState('networkidle');
    // No horizontal overflow
    const bodyWidth = await authedPage.evaluate(() => document.body.scrollWidth);
    const viewportWidth = await authedPage.evaluate(() => window.innerWidth);
    expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 20); // small tolerance
  });
});
