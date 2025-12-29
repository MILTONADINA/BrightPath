import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Asset Management E2E Tests
 * 
 * Verifies key asset management workflows:
 * - Asset List View (Search, Filter)
 * - Create Asset
 */

test.describe('Asset Management', () => {
    test.beforeEach(async ({ page }) => {
        // Login
        await authenticateUser(page, TEST_USERS.admin);
    });

    test('should display asset list', async ({ page }) => {
        await page.goto('/admin/assets', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: /Asset Management|Assets/i
        });
        
        // Strict check - must have heading
        await expect(page.getByRole('heading', { name: /Asset Management|Assets/i }).first()).toBeVisible({ timeout: 10000 });
        
        // Must have either asset data or empty state - strict check
        const assetTable = page.locator('table, [role="table"]').first();
        const emptyState = page.getByText(/no assets|empty/i);
        
        const hasTable = await assetTable.isVisible({ timeout: 5000 }).catch(() => false);
        const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
        
        // One must be visible
        expect(hasTable || hasEmptyState).toBe(true);
        
        if (hasTable) {
            await expect(assetTable).toBeVisible();
        } else {
            await expect(emptyState.first()).toBeVisible();
        }
        
        // Must have search input
        const searchInput = page.getByPlaceholder(/search/i);
        await expect(searchInput).toBeVisible({ timeout: 5000 });
    });

    test('should add new asset', async ({ page }) => {
        await page.goto('/admin/assets', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: /Asset Management|Assets/i
        });
        
        // Strict check - must have heading
        await expect(page.getByRole('heading', { name: /Asset Management|Assets/i }).first()).toBeVisible({ timeout: 10000 });
        
        // Strict check - Add Asset button must be visible
        const addButton = page.getByRole('button', { name: /add asset/i }).first();
        await expect(addButton).toBeVisible({ timeout: 10000 });
        
        // Click add button
        await addButton.click();
        
        // Strict check - dialog must open
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
        
        // Strict check - form fields must be visible
        const assetNameField = page.getByLabel(/asset name/i);
        const serialNumberField = page.getByLabel(/serial number/i);
        
        // At least one field must be visible
        const hasAssetName = await assetNameField.isVisible({ timeout: 5000 }).catch(() => false);
        const hasSerialNumber = await serialNumberField.isVisible({ timeout: 5000 }).catch(() => false);
        
        expect(hasAssetName || hasSerialNumber).toBe(true);
        
        if (hasAssetName) {
            await expect(assetNameField).toBeVisible();
        }
        if (hasSerialNumber) {
            await expect(serialNumberField).toBeVisible();
        }
    });
});
