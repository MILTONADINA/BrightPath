import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';

test.describe('Offline Mode', () => {
  test('should display the offline page when the network is disconnected', async ({ page, context }) => {
    // Go to the home page while online
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000}).catch(() => {});

    // Check for welcome/auth page (flexible)
    const heading = page.locator('h1, h2').first();
    await expect(heading).toBeVisible({ timeout: 10000});

    // Go offline
    await context.setOffline(true);

    // Wait a moment for offline state to register
    await page.waitForTimeout(1000);

    // Try to navigate to a new page (which should trigger offline page)
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' }).catch(() => {
      // If navigation fails due to offline, try reloading current page
      return page.reload({ waitUntil: 'domcontentloaded' });
    });

    // Check that the offline page is displayed (flexible matching)
    const offlineHeading = page.locator('h1, h2').filter({ hasText: /offline|no connection|disconnected/i });
    const offlineText = page.locator('p, div').filter({ hasText: /lost.*connection|no.*internet|you.*offline/i });

    const hasOfflineHeading = await offlineHeading.isVisible({ timeout: 10000}).catch(() => false);
    const hasOfflineText = await offlineText.isVisible({ timeout: 10000}).catch(() => false);

    expect(hasOfflineHeading || hasOfflineText).toBeTruthy();

    // Go back online
    await context.setOffline(false);
  });
});
