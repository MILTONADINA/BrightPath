import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Households / Family Management', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access Households page and view household management', async ({ page }) => {
    await page.goto('/households', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /household/i
    });

    // Strict check - must be on households route
    await expect(page).toHaveURL(/\/households/);
    
    // Must have either heading, create button, empty state, or table - strict check
    const heading = page.getByRole('heading', { name: /household/i });
    const createButton = page.getByRole('button', { name: /create|add|new/i });
    const emptyState = page.getByText(/no households/i);
    const hasTable = page.locator('table');
    
    const hasHeading = await heading.isVisible({ timeout: 30000 }).catch(() => false);
    const hasCreateButton = await createButton.isVisible({ timeout: 5000 }).catch(() => false);
    const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
    const hasTableVisible = await hasTable.isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be visible
    expect(hasHeading || hasCreateButton || hasEmptyState || hasTableVisible).toBe(true);
    
    if (hasHeading) {
      await expect(heading.first()).toBeVisible();
    } else if (hasCreateButton) {
      await expect(createButton.first()).toBeVisible();
    } else if (hasEmptyState) {
      await expect(emptyState.first()).toBeVisible();
    } else {
      await expect(hasTable.first()).toBeVisible();
    }
  });
});
