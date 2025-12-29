import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Activities Management E2E Tests
 * 
 * Verifies Activities workflows:
 * - View Activities Dashboard
 * - Create Activity Dialog
 * - View Participants (when activities exist)
 */

test.describe('Activities Management', () => {
    test.beforeEach(async ({ page }) => {
        await authenticateUser(page, TEST_USERS.admin);
    });

    test('should view activities dashboard', async ({ page }) => {
        await page.goto('/admin/activities', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: /extra-curricular activities/i
        });
        
        // Strict check - must have heading
        await expect(page.getByRole('heading', { name: /extra-curricular activities/i })).toBeVisible({ timeout: 15000 });
        
        // Strict checks - must have stats
        await expect(page.getByText('Total Activities')).toBeVisible({ timeout: 10000 });
        await expect(page.getByRole('heading', { name: 'Sports' })).toBeVisible({ timeout: 10000 });
        await expect(page.getByRole('heading', { name: 'Clubs' })).toBeVisible({ timeout: 10000 });
    });

    test('should open create activity dialog', async ({ page }) => {
        await page.goto('/admin/activities', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: /extra-curricular activities/i
        });
        
        // Strict check - must have heading
        await expect(page.getByRole('heading', { name: /extra-curricular activities/i })).toBeVisible({ timeout: 15000 });
        
        // Strict check - Create button must be visible
        const createButton = page.getByRole('button', { name: /create activity/i }).first();
        await expect(createButton).toBeVisible({ timeout: 10000 });
        await expect(createButton).toBeEnabled();
        
        // Click create button
        await createButton.click();
        
        // Strict check - dialog must open
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
    });

    test('should view participants when activities exist', async ({ page }) => {
        await page.goto('/admin/activities', { waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, {
            heading: /extra-curricular activities/i
        });
        
        // Must have either activities table or empty state - strict check
        const activityTable = page.locator('table tbody tr');
        const emptyState = page.getByText(/no activities created yet/i);
        
        const activityCount = await activityTable.count();
        const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
        
        if (activityCount > 0) {
            // Strict check - must have participant button
            const participantButton = activityTable.first().getByRole('button').filter({ has: page.locator('svg') }).first();
            await expect(participantButton).toBeVisible({ timeout: 5000 });
            
            // Click participant button
            await participantButton.click();
            
            // Strict check - must show participants panel
            await expect(page.getByText(/Participants:/)).toBeVisible({ timeout: 10000 });
        } else {
            // Must show empty state
            await expect(emptyState).toBeVisible({ timeout: 5000 });
        }
    });
});
