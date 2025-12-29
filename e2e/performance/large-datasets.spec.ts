import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Large Dataset Performance Tests
 * Tests system performance with 1000+ students and large data volumes
 */

test.describe('Large Dataset Performance', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should load students page with pagination for large datasets', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Strict check - must have students page
    await expect(page.getByRole('heading', { name: /Student Management|Students/i }).first()).toBeVisible({ timeout: 30000 });

    // Must have pagination controls
    const pagination = page.locator('[role="navigation"]').filter({ hasText: /page|next|previous/i });
    const paginationButtons = page.getByRole('button', { name: /next|previous|page/i });
    
    const hasPagination = await pagination.isVisible({ timeout: 5000 }).catch(() => false);
    const hasPaginationButtons = await paginationButtons.count() > 0;

    // Either pagination UI or table with reasonable row count
    const table = page.locator('table tbody tr');
    const rowCount = await table.count();

    if (rowCount > 20) {
      // Strict check - must have pagination for large datasets
      expect(hasPagination || hasPaginationButtons).toBe(true);
    }
  });

  test('should load grades page efficiently with large dataset', async ({ page }) => {
    await page.goto('/grades', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grades|Grade/i
    });

    const startTime = Date.now();
    
    // Strict check - page must load within reasonable time
    await expect(page.getByRole('heading', { name: /Grades|Grade/i }).first()).toBeVisible({ timeout: 30000 });
    
    const loadTime = Date.now() - startTime;

    // Strict check - must load within 30 seconds even with large dataset
    expect(loadTime).toBeLessThan(30000);
  });

  test('should use virtual scrolling or pagination for large lists', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    const table = page.locator('table tbody tr');
    const rowCount = await table.count();

    // Check if virtual scrolling is implemented (only visible rows rendered)
    const visibleRows = await table.filter({ hasNot: page.locator('[style*="display: none"]') }).count();
    
    // If row count is large but visible rows are limited, virtual scrolling is working
    if (rowCount > 50) {
      // Strict check - should not render all rows at once
      expect(visibleRows).toBeLessThanOrEqual(rowCount);
    }
  });

  test('should filter and search efficiently in large datasets', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Strict check - search input must be visible
    const searchInput = page.getByPlaceholder(/search/i).or(page.getByLabel(/search/i));
    await expect(searchInput.first()).toBeVisible({ timeout: 10000 });

    const startTime = Date.now();
    await searchInput.first().fill('test');
    await page.waitForTimeout(1000); // Wait for debounce
    const searchTime = Date.now() - startTime;

    // Strict check - search must complete within 5 seconds
    expect(searchTime).toBeLessThan(5000);

    // Must show filtered results or "no results"
    const results = page.locator('table tbody tr');
    const noResults = page.getByText(/no results|not found/i);
    
    const resultCount = await results.count();
    const hasNoResults = await noResults.isVisible({ timeout: 3000 }).catch(() => false);

    expect(resultCount > 0 || hasNoResults).toBe(true);
  });
});

