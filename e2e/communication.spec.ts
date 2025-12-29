import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Communication Hub', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access Communication Hub page and view tabs', async ({ page }) => {
    await page.goto('/communication/hub', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Communication Hub'
    });

    // Strict check - must be on communication route
    await expect(page).toHaveURL(/\/communication/);
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: 'Communication Hub' })).toBeVisible({ timeout: 15000 });
    
    // Strict check - must have description
    await expect(page.getByText('Manage messaging templates and approval workflows')).toBeVisible({ timeout: 10000 });
    
    // Strict checks - must have stat cards
    await expect(page.locator('.card', { hasText: 'Active Templates' }).first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.card', { hasText: 'Pending Approvals' }).first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.card', { hasText: 'Messages Sent' }).first()).toBeVisible({ timeout: 10000 });
    
    // Strict checks - must have tabs
    await expect(page.getByRole('tab', { name: /Templates/i })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('tab', { name: /Approvals/i })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('tab', { name: /Create Template/i })).toBeVisible({ timeout: 10000 });
  });
});
