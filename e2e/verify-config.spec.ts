/**
 * Quick configuration verification test
 * Tests that the app can connect to Supabase
 */

import { test, expect } from '@playwright/test';

test.describe('Configuration Verification', () => {
  test('should load auth page and connect to Supabase', async ({ page }) => {
    // Navigate to auth page
    await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout: 10000});

    // Wait for page to be visible
    await page.waitForSelector('body', { state: 'visible', timeout: 10000});

    // Check that page loaded (not showing connection error)
    const body = page.locator('body');
    await expect(body).toBeVisible({ timeout: 10000});

    // Check for auth form (indicates page loaded successfully)
    const emailField = page.getByLabel(/email/i).or(page.getByPlaceholder(/email/i)).first();
    const hasEmailField = await emailField.isVisible({ timeout: 10000}).catch(() => false);

    // Check for connection errors
    const connectionError = page.locator('text=/failed to fetch|network error|connection failed/i');
    const hasConnectionError = await connectionError.isVisible({ timeout: 10000}).catch(() => false);

    if (hasConnectionError) {
      const errorText = await connectionError.first().textContent().catch(() => 'Unknown error');
      throw new Error(`Supabase connection failed: ${errorText}`);
    }

    // If we have the email field, connection is working
    expect(hasEmailField).toBe(true);
  });
});

