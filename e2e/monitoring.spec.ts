import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Monitoring Dashboard', () => {
  test('should access Monitoring Dashboard and view tabs', async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain('/auth');
    
    await page.goto('/monitoring', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /System Monitoring|Monitoring/i
    });
    
    // Strict check - must be on monitoring route
    await expect(page).toHaveURL(/\/monitoring/);
    
    // Strict check - must have System Monitoring heading
    await expect(page.getByRole('heading', { name: /System Monitoring|Monitoring/i }).first()).toBeVisible({ timeout: 30000 });
    
    // Strict check - dashboard root must be visible
    await expect(page.locator('[data-testid="monitoring-dashboard-root"]')).toBeVisible({ timeout: 30000 });
  });

  test('should display monitoring tabs', async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto('/monitoring', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /System Monitoring|Monitoring/i
    });
    
    // Strict check - must have tablist
    const tablist = page.locator('[role="tablist"]');
    await expect(tablist).toBeVisible({ timeout: 10000 });
    
    // Must have at least one tab - strict check
    const tabs = page.getByRole('tab');
    const tabCount = await tabs.count();
    expect(tabCount).toBeGreaterThan(0);
    
    // Verify first tab is visible
    await expect(tabs.first()).toBeVisible({ timeout: 5000 });
  });
});
