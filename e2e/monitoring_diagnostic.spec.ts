import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Diagnostic test to understand why /monitoring navigation fails
 */
test.describe('Monitoring Route Diagnostic', () => {
  test('diagnose monitoring navigation', async ({ page }) => {
    // 1. Authenticate as admin
    await authenticateUser(page, TEST_USERS.admin);
    
    // Strict check - must NOT be on auth page
    const authUrl = page.url();
    expect(authUrl).not.toContain('/auth');

    // 2. Wait for complete load
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // 3. Navigate to /monitoring
    const response = await page.goto('/monitoring', { waitUntil: 'domcontentloaded' });
    
    // Strict check - response must be OK
    expect(response?.status()).toBe(200);

    // 4. Wait for page to load
    await waitForDataLoad(page, {
      heading: /System Monitoring|Monitoring/i
    });
    
    // 5. Check final URL
    const finalUrl = page.url();
    
    // Strict check - must be on monitoring route
    expect(finalUrl).toContain('/monitoring');
    
    // Strict check - must have monitoring heading
    await expect(page.getByRole('heading', { name: /System Monitoring|Monitoring/i }).first()).toBeVisible({ timeout: 30000 });
  });
});
