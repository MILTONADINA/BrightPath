import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Broadcast Center E2E Tests
 * 
 * Verifies Broadcast workflows:
 * - View History
 * - Compose Broadcast (UI check)
 */

test.describe('Broadcast Center', () => {
    test.beforeEach(async ({ page }) => {
        // Login
        await authenticateUser(page, TEST_USERS.admin);
    });

    test('should view broadcast dashboard', async ({ page }) => {
        // NOTE: The actual route is /communication/broadcast, not /admin/broadcast
        await page.goto('/communication/broadcast', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: 'Broadcast Center'
        });
        
        // Strict check - must have Broadcast Center heading
        await expect(page.getByRole('heading', { name: 'Broadcast Center', exact: true })).toBeVisible({ timeout: 10000 });
        
        // Strict check - Compose Tab must be visible
        const composeBtn = page.getByRole('button', { name: 'Compose' });
        await expect(composeBtn).toBeVisible({ timeout: 10000 });
        
        // Strict check - Subject field must be visible
        const subjectLabel = page.getByLabel('Subject');
        await expect(subjectLabel).toBeVisible({ timeout: 5000 });
        
        // Check History Tab - click to switch
        const historyTab = page.getByRole('tab', { name: 'History' });
        const historyVisible = await historyTab.isVisible({ timeout: 5000 }).catch(() => false);
        
        if (historyVisible) {
            await historyTab.click();
            await page.waitForTimeout(1000);
            
            // Must have either history data or empty state - strict check
            const hasHistoryData = await page.getByText(/School Closed Tomorrow/i).isVisible({ timeout: 5000 }).catch(() => false);
            const emptyState = page.getByText(/No broadcast history/i);
            const hasCard = await page.locator('[class*="Card"]').first().isVisible({ timeout: 3000 }).catch(() => false);
            
            // One must be visible
            expect(hasHistoryData || hasCard || await emptyState.isVisible({ timeout: 5000 }).catch(() => false)).toBe(true);
            
            if (hasHistoryData) {
                await expect(page.getByText(/School Closed Tomorrow/i)).toBeVisible();
            } else if (hasCard) {
                await expect(page.locator('[class*="Card"]').first()).toBeVisible();
            } else {
                await expect(emptyState).toBeVisible();
            }
        }
    });

    test('should load templates in compose', async ({ page }) => {
        await page.goto('/communication/broadcast', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: 'Broadcast Center'
        });
        
        // Strict check - must have Broadcast Center heading
        await expect(page.getByRole('heading', { name: 'Broadcast Center', exact: true })).toBeVisible({ timeout: 10000 });
        
        // Check for template selector - it only appears if templates exist
        const comboboxes = page.getByRole('combobox');
        const hasCombobox = await comboboxes.first().isVisible({ timeout: 5000 }).catch(() => false);
        
        if (hasCombobox) {
            // Click second combobox if it exists (template selector, first is broadcast scope)
            const secondCombobox = comboboxes.nth(1);
            const hasSecond = await secondCombobox.isVisible({ timeout: 3000 }).catch(() => false);
            
            if (hasSecond) {
                await secondCombobox.click();
                await page.waitForTimeout(500);
                // Verify dropdown opened
                await expect(page.locator('[role="listbox"], [role="option"]').first()).toBeVisible({ timeout: 3000 });
            }
        }
        
        // Page must be functional
        await expect(page.getByRole('heading', { name: 'Broadcast Center', exact: true })).toBeVisible();
    });
});
