import { test, expect } from '@playwright/test';

test.describe('Offline Mode', () => {
  test('should display the offline page when the network is disconnected', async ({ page, context }) => {
    // Go to the home page while online
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('Welcome');

    // Go offline
    await context.setOffline(true);

    // Reload the page
    await page.reload();

    // Check that the offline page is displayed
    await expect(page.locator('h1')).toContainText("You're Offline");
    await expect(page.locator('p')).toContainText("It looks like you've lost your connection.");

    // Go back online
    await context.setOffline(false);
  });
});
