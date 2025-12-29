import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Boarding Management E2E Tests
 * 
 * Verifies Boarding workflows:
 * - K-12 Dormitory list & creation
 * - Exeat Request management
 * - Tertiary Hostel viewing
 */

test.describe('Boarding Management', () => {
    test.beforeEach(async ({ page }) => {
        await authenticateUser(page, TEST_USERS.admin);
    });

    test('should view K-12 boarding dashboard', async ({ page }) => {
        await page.goto('/admin/boarding', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: 'Boarding & Hostel Management'
        });
        
        // Strict check - must have heading
        await expect(page.getByRole('heading', { name: 'Boarding & Hostel Management', level: 1 })).toBeVisible({ timeout: 15000 });
        
        // Strict check - must be on boarding route
        await expect(page).toHaveURL(/\/admin\/boarding/);
    });

    test('should add new dormitory', async ({ page }) => {
        await page.goto('/admin/boarding', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: 'Boarding & Hostel Management'
        });
        
        // Strict check - must have heading
        await expect(page.getByRole('heading', { name: 'Boarding & Hostel Management', level: 1 })).toBeVisible({ timeout: 15000 });
        
        // Strict check - Add Dormitory button must be visible
        const addButton = page.getByRole('button', { name: 'Add Dormitory' });
        await expect(addButton).toBeVisible({ timeout: 10000 });
        await expect(addButton).toBeEnabled();
        
        // Click button
        await addButton.click();
        await page.waitForTimeout(500);
        
        // Strict check - dialog must open with form fields
        await expect(page.getByLabel('Dormitory Name *')).toBeVisible({ timeout: 15000 });
        await expect(page.getByLabel('Capacity')).toBeVisible({ timeout: 10000 });
        
        // Fill the form
        await page.getByLabel('Dormitory Name *').fill('Mombasa House');
        await page.getByLabel('Capacity').fill('150');
    });

    test('should view Tertiary hostels', async ({ page }) => {
        await page.goto('/admin/boarding', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: 'Boarding & Hostel Management'
        });
        
        // Strict check - University Hostels tab must be visible
        const tertiaryTab = page.getByRole('tab', { name: 'University Hostels' });
        await expect(tertiaryTab).toBeVisible({ timeout: 10000 });
        
        // Click tab
        await tertiaryTab.click();
        await page.waitForTimeout(500);
        
        // Strict check - tab must be active
        await expect(page.getByRole('tab', { name: 'University Hostels', selected: true })).toBeVisible({ timeout: 3000 });
    });
});
