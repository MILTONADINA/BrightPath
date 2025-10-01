import { test, expect } from '@playwright/test';

test.describe('Navigation', () => {
  test('should navigate to different pages from sidebar', async ({ page }) => {
    await page.goto('/');

    // Check that sidebar exists
    await expect(page.locator('aside')).toBeVisible();

    // Navigate to Students page
    await page.getByRole('link', { name: /students/i }).click();
    await expect(page).toHaveURL(/.*students/);

    // Navigate to Grades page
    await page.getByRole('link', { name: /grades/i }).click();
    await expect(page).toHaveURL(/.*grades/);

    // Navigate to Attendance page
    await page.getByRole('link', { name: /attendance/i }).click();
    await expect(page).toHaveURL(/.*attendance/);
  });

  test('should handle mobile navigation', async ({ page, isMobile }) => {
    if (!isMobile) {
      test.skip();
      return;
    }

    await page.goto('/');

    // Mobile menu should be closed initially
    await expect(page.locator('nav[role="navigation"]')).not.toBeVisible();

    // Open mobile menu
    await page.getByRole('button', { name: /menu/i }).click();
    await expect(page.locator('nav[role="navigation"]')).toBeVisible();
  });
});
