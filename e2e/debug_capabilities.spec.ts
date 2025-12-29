import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';
import * as fs from 'fs';

test.describe('Debug Capabilities', () => {
  test('should log capabilities and access for admin', async ({ page }) => {
    // Capture Console Logs
    page.on('console', msg => {
      const text = msg.text();
      if (text.includes('RBACRoute') || text.includes('MonitoringDashboard') || text.includes('AuthContext')) {
        console.log(`[BROWSER]: ${text}`);
      }
    });

    console.log('--- START DEBUG TEST ---');

    // Strict check - authenticate must succeed
    await authenticateUser(page, TEST_USERS.admin);
    console.log('--- AUTHENTICATED ---');
    
    // Strict check - must NOT be on auth page
    const authUrl = page.url();
    if (authUrl.includes('/auth')) {
      throw new Error(`Authentication failed - still on auth page: ${authUrl}`);
    }

    // Navigate to Monitoring
    console.log('--- NAVIGATING TO /monitoring ---');
    await page.goto('/monitoring', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /System Monitoring|Monitoring/i
    });
    
    console.log(`[TEST DEBUG] Current URL: ${page.url()}`);
    
    // Strict check - must be on monitoring route
    const currentUrl = page.url();
    if (!currentUrl.includes('/monitoring')) {
      throw new Error(`Navigation failed - expected /monitoring but got: ${currentUrl}`);
    }
    
    const content = await page.content();
    console.log(`[TEST DEBUG] Page Content Length: ${content.length}`);
    
    // Strict check - must have "System Monitoring" text
    if (!content.includes("System Monitoring")) {
      console.log("[TEST DEBUG] FAILURE: 'System Monitoring' text MISSING");
      fs.writeFileSync('monitoring_fail_public.html', content);
      throw new Error("System Monitoring heading not found on page");
    } else {
      console.log("[TEST DEBUG] SUCCESS: Found 'System Monitoring' text");
    }
    
    // Strict check - heading must be visible
    await expect(page.getByRole('heading', { name: /System Monitoring|Monitoring/i }).first()).toBeVisible({ timeout: 30000 });
    
    await page.waitForTimeout(5000);
    await page.screenshot({ path: 'debug_capabilities.png' });

    console.log('--- END DEBUG TEST ---');
  });
});
