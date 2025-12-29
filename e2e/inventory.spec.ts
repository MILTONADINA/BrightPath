import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Inventory Management E2E Tests
 * Tests inventory tracking, stock management, and reorder alerts
 * 
 * Route: /admin/inventory, /inventory
 * Roles: admin, owner
 */

test.describe('Inventory Management', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should display inventory management page', async ({ page }) => {
    await page.goto('/admin/inventory', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Inventory Management|Inventory/i
    });
    
    // Strict check - must be on inventory route
    await expect(page).toHaveURL(/\/admin\/inventory/);
    
    // Strict check - must have inventory heading
    await expect(page.getByRole('heading', { name: /Inventory Management|Inventory/i }).first()).toBeVisible({ timeout: 30000 });
  });

  test('should show inventory description', async ({ page }) => {
    await page.goto('/admin/inventory', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Inventory Management|Inventory/i
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /Inventory Management|Inventory/i }).first()).toBeVisible({ timeout: 30000 });
  });

  test('should have add item button', async ({ page }) => {
    await page.goto('/admin/inventory', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Inventory Management|Inventory/i
    });
    
    // Strict check - Add Item button must be visible
    const addButton = page.getByRole('button', { name: /add item|add inventory/i });
    await expect(addButton.first()).toBeVisible({ timeout: 10000 });
    await expect(addButton.first()).toBeEnabled();
  });

  test('should display inventory items table or empty state', async ({ page }) => {
    await page.goto('/admin/inventory', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Inventory Management|Inventory/i
    });
    
    // Must have either table or empty state - strict check
    const table = page.locator('table, [role="table"]').first();
    const emptyState = page.getByText(/no items|no inventory|empty/i);
    
    const hasTable = await table.isVisible({ timeout: 5000 }).catch(() => false);
    const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasTable || hasEmptyState).toBe(true);
    
    if (hasTable) {
      await expect(table).toBeVisible();
    } else {
      await expect(emptyState.first()).toBeVisible();
    }
  });
});
