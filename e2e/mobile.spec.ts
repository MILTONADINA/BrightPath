import { test, expect, devices } from '@playwright/test';

// Mobile device configuration must be at top level
test.use({ ...devices['Pixel 5'] });

test.describe('Mobile Navigation', () => {

  test('should display the bottom navigation bar on mobile', async ({ page }) => {
    await page.goto('/');

    // The bottom nav should be visible
    const bottomNav = page.locator('nav[aria-label="Mobile bottom navigation"]');
    await expect(bottomNav).toBeVisible();

    // It should contain the expected links
    await expect(bottomNav.locator('a[href="/dashboard"]')).toBeVisible();
    await expect(bottomNav.locator('a[href="/messages"]')).toBeVisible();
    await expect(bottomNav.locator('a[href="/notifications"]')).toBeVisible();
    await expect(bottomNav.locator('a[href="/profile"]')).toBeVisible();
  });
});
