import { test, expect, devices } from '@playwright/test';

test.describe('Mobile Navigation', () => {
  test.use({ ...devices['Pixel 5'] });

  test('should display the bottom navigation bar on mobile', async ({ page }) => {
    await page.goto('/');

    // The bottom nav should be visible
    const bottomNav = page.locator('nav[aria-label="Bottom Navigation"]');
    await expect(bottomNav).toBeVisible();

    // It should contain the expected links
    await expect(bottomNav.locator('a[href="/dashboard"]')).toBeVisible();
    await expect(bottomNav.locator('a[href="/messages"]')).toBeVisible();
    await expect(bottomNav.locator('a[href="/notifications"]')).toBeVisible();
    await expect(bottomNav.locator('a[href="/profile"]')).toBeVisible();
  });
});
