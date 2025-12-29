import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Debug Capabilities Hard Load', () => {
  test('should log capabilities on hard load of /monitoring', async ({ page }) => {
    page.on('console', msg => {
        console.log(`[BROWSER]: ${msg.text()}`);
    });

    console.log('--- START HARD LOAD TEST ---');

    // Strict check - authenticate must succeed
    await authenticateUser(page, TEST_USERS.admin);
    console.log('--- AUTHENTICATED ---');
    
    // Strict check - must NOT be on auth page
    const authUrl = page.url();
    if (authUrl.includes('/auth')) {
      throw new Error(`Authentication failed - still on auth page: ${authUrl}`);
    }

    // Force hard navigation
    console.log('--- NAVIGATING TO /monitoring (Hard) ---');
    await page.goto('/monitoring', { waitUntil: 'load' });
    await waitForDataLoad(page, {
      heading: /System Monitoring|Monitoring/i
    });
    
    // Strict check - must be on monitoring route
    const currentUrl = page.url();
    if (!currentUrl.includes('/monitoring')) {
      throw new Error(`Hard load failed - expected /monitoring but got: ${currentUrl}`);
    }
    
    // Strict check - heading must be visible
    await expect(page.getByRole('heading', { name: /System Monitoring|Monitoring/i }).first()).toBeVisible({ timeout: 30000 });
    
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'debug_hard_load.png' });

    console.log('--- END HARD LOAD TEST ---');
  });
});
