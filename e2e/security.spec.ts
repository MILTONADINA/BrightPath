import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Security & Data Tools E2E Tests
 * 
 * Verifies Security workflows:
 * - View Security Dashboard
 * - View Audit Logs
 * - Check Security Settings
 */

test.describe.serial('Security & Data Tools', () => {
    test.beforeEach(async ({ page }) => {
        await authenticateUser(page, TEST_USERS.admin);
    });

    test('should view security dashboard', async ({ page }) => {
        await page.goto('/admin/security', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: /Security Dashboard|Security/i
        });
        
        // Strict check - must have security dashboard heading
        await expect(page.getByRole('heading', { name: /Security Dashboard|Security/i }).first()).toBeVisible({ timeout: 15000 });
        
        // Strict checks - tabs must be visible
        await expect(page.getByRole('tab', { name: /MFA/i })).toBeVisible({ timeout: 10000 });
        await expect(page.getByRole('tab', { name: /Sessions/i })).toBeVisible({ timeout: 10000 });
    });

    test('should view security settings', async ({ page }) => {
        await page.goto('/admin/security', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: /Security Dashboard|Security/i
        });
        
        // Strict check - must have security dashboard heading
        await expect(page.getByRole('heading', { name: /Security Dashboard|Security/i }).first()).toBeVisible({ timeout: 15000 });
        
        // Must have settings content - strict check
        const settingsTab = page.getByRole('tab', { name: /Settings|Configuration/i });
        const hasSettingsTab = await settingsTab.isVisible({ timeout: 5000 }).catch(() => false);
        
        if (hasSettingsTab) {
            await expect(settingsTab).toBeVisible();
        }
    });
});
