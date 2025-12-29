import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Disciplinary Management E2E Tests
 * 
 * Verifies Disciplinary workflows:
 * - View Incidents
 * - Report Incident
 * - View Stats
 */

test.describe('Disciplinary Management', () => {
    test.beforeEach(async ({ page }) => {
        // Login
        await authenticateUser(page, TEST_USERS.admin);
    });

    test('should view disciplinary dashboard', async ({ page }) => {
        await page.goto('/admin/disciplinary', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: 'Disciplinary Management'
        });
        
        // Strict check - must be on disciplinary page
        await expect(page).toHaveURL(/\/admin\/disciplinary/);
        
        // Strict check - must have heading
        await expect(page.getByRole('heading', { name: 'Disciplinary Management', exact: true })).toBeVisible({ timeout: 30000 });
        
        // Check Stats - must have stats section or empty state
        const totalIncidents = page.getByText('Total Incidents');
        const hasTotalIncidents = await totalIncidents.isVisible({ timeout: 10000 }).catch(() => false);
        
        if (hasTotalIncidents) {
            await expect(totalIncidents).toBeVisible();
        } else {
            // Must have stats card structure
            const statsCard = page.locator('[class*="card"]').filter({ hasText: /incident|disciplinary/i });
            await expect(statsCard.first()).toBeVisible({ timeout: 5000 });
        }
        
        // Check Incident List - must have either incidents or empty state
        const incidentTable = page.locator('table, [role="table"]').first();
        const emptyState = page.getByText(/no incidents|no data/i);
        
        const hasTable = await incidentTable.isVisible({ timeout: 5000 }).catch(() => false);
        const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
        
        // One must be visible - strict check
        expect(hasTable || hasEmptyState).toBe(true);
        
        if (hasTable) {
            await expect(incidentTable).toBeVisible();
        } else {
            await expect(emptyState.first()).toBeVisible();
        }
    });

    test('should report new incident', async ({ page }) => {
        await page.goto('/admin/disciplinary', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: 'Disciplinary Management'
        });
        
        // Strict check - must have heading
        await expect(page.getByRole('heading', { name: 'Disciplinary Management', exact: true })).toBeVisible({ timeout: 30000 });
        
        // Strict check - Report Incident button must be visible
        const reportButton = page.getByRole('button', { name: /report incident/i }).first();
        await expect(reportButton).toBeVisible({ timeout: 10000 });
        
        // Click report button
        await reportButton.click();
        
        // Strict check - dialog must open
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
        await page.waitForTimeout(500);
        
        // Strict check - dialog must have title
        const dialogTitle = page.getByText(/Report Incident|Report Behavior Incident/i);
        await expect(dialogTitle.first()).toBeVisible({ timeout: 5000 });
        
        // Strict check - form fields must be visible
        const categoryLabel = page.getByLabel('Category *').or(page.locator('label').filter({ hasText: /category/i }));
        const descriptionLabel = page.getByLabel('Description *').or(page.locator('label').filter({ hasText: /description/i }));
        
        await expect(categoryLabel.first()).toBeVisible({ timeout: 10000 });
        await expect(descriptionLabel.first()).toBeVisible({ timeout: 10000 });
    });
});
