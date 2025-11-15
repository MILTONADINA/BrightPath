import { test, expect } from '@playwright/test';

test.describe('Offline Mode', () => {
  test('should display the offline page when the network is disconnected', async ({ page, context }) => {
    // Go to the home page while online
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    
    // Check for welcome/auth page (flexible)
    const heading = page.locator('h1, h2').first();
    await expect(heading).toBeVisible({ timeout: 10000 });

    // Go offline
    await context.setOffline(true);

    // Reload the page
    await page.reload({ waitUntil: 'domcontentloaded' });

    // Check that the offline page is displayed (flexible matching)
    const offlineHeading = page.locator('h1, h2').filter({ hasText: /offline|no connection|disconnected/i });
    const offlineText = page.locator('p, div').filter({ hasText: /lost.*connection|no.*internet|you.*offline/i });
    
    const hasOfflineHeading = await offlineHeading.isVisible({ timeout: 5000 }).catch(() => false);
    const hasOfflineText = await offlineText.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasOfflineHeading || hasOfflineText).toBeTruthy();

    // Go back online
    await context.setOffline(false);
  });
});
