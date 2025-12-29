/**
 * Quick configuration verification test
 * Tests that the app can connect to Supabase
 */

import { test, expect } from '@playwright/test';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Configuration Verification', () => {
  test('should load auth page and connect to Supabase', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout: 10000});
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });

    // Strict check - body must be visible
    await expect(page.locator('body')).toBeVisible({ timeout: 10000});

    // Strict check - email field must be visible
    const emailField = page.getByLabel(/email/i).or(page.getByPlaceholder(/email/i)).first();
    await expect(emailField).toBeVisible({ timeout: 10000});

    // Strict check - must NOT have connection errors
    const connectionError = page.locator('text=/failed to fetch|network error|connection failed/i');
    const hasConnectionError = await connectionError.isVisible({ timeout: 5000}).catch(() => false);
    
    expect(hasConnectionError).toBe(false);
    
    if (hasConnectionError) {
      const errorText = await connectionError.first().textContent().catch(() => 'Unknown error');
      throw new Error(`Supabase connection failed: ${errorText}`);
    }
  });
});
