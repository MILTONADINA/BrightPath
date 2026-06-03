import { test, expect } from '@playwright/test';

test.describe('Offline Capabilities', () => {
  test('should load app when offline', async ({ page, context }) => {
    // 1. Initial Load (Online)
    // We need to visit the app once to install the Service Worker
    await page.goto('/');

    // Wait for Service Worker to register and activate
    await page.evaluate(async () => {
      // Wait for service worker to be ready
      const registration = await navigator.serviceWorker.ready;
      // Force update to ensure we have the latest
      await registration.update();
    });
    
    // Give it a moment to activate
    await page.waitForTimeout(1000);

    // Verify online state first
    await expect(page.locator('body')).toBeVisible();

    // 2. Go Offline
    await context.setOffline(true);

    // 3. Reload page
    await page.reload();

    // 4. Verify App Shell still loads
    // Check for a core element like the sidebar or header which should be cached
    await expect(page.locator('body')).toBeVisible();
    
    // Optionally check if a specific "You are offline" indicator appears if we implemented one
    // or just that the main layout is visible.
    // For now, just verifying the page doesn't crash (standard browser "No Internet" page would fail this locator check)
    const title = await page.title();
    expect(title).toContain('SchoolHub'); 
  });
});
