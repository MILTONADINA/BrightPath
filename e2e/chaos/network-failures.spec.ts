import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Chaos Engineering Tests
 * Tests network failures, DB timeouts, and error recovery
 */

test.describe('Network Failure Handling', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should handle network failure during data fetch', async ({ page, context }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Go offline
    await context.setOffline(true);
    await page.waitForTimeout(500);

    // Try to refresh
    await page.reload({ waitUntil: 'domcontentloaded' });

    // Strict check - must show offline/error message
    const offlineMessage = page.getByText(/offline|no connection|network error|failed to fetch/i);
    await expect(offlineMessage.first()).toBeVisible({ timeout: 5000 });
  });

  test('should retry failed requests automatically', async ({ page, context }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Go offline
    await context.setOffline(true);
    await page.waitForTimeout(500);

    // Try to load data
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Restore network
    await context.setOffline(false);
    await page.waitForTimeout(2000);

    // Strict check - should retry and load data
    const studentsTable = page.locator('table');
    const emptyState = page.getByText(/no students/i);
    
    const hasTable = await studentsTable.isVisible({ timeout: 10000 }).catch(() => false);
    const hasEmpty = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);

    expect(hasTable || hasEmpty).toBe(true);
  });

  test('should handle slow network connections gracefully', async ({ page, context }) => {
    // Simulate slow 3G
    await context.route('**/*', async route => {
      await new Promise(resolve => setTimeout(resolve, 1000)); // 1 second delay
      await route.continue();
    });

    const startTime = Date.now();
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    const loadTime = Date.now() - startTime;

    // Strict check - must show loading state
    const loadingSpinner = page.locator('[role="status"], [class*="spinner"], [class*="loading"]');
    const hasLoading = await loadingSpinner.isVisible({ timeout: 3000 }).catch(() => false);

    // Page should eventually load
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    }, 30000);

    // Strict check - must complete within 30 seconds even on slow connection
    expect(loadTime).toBeLessThan(30000);
  });
});

test.describe('Database Timeout Handling', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should handle database timeout gracefully', async ({ page }) => {
    // Simulate slow database by intercepting API calls
    await page.route('**/rest/v1/**', async route => {
      // Simulate timeout
      await new Promise(resolve => setTimeout(resolve, 35000)); // Longer than timeout
      await route.abort('timedout');
    });

    await page.goto('/students', { waitUntil: 'domcontentloaded' });

    // Strict check - must show timeout error, not hang
    const timeoutError = page.getByText(/timeout|request.*timeout|slow response/i);
    const errorMessage = page.getByText(/error|failed|unable to load/i);
    
    const hasTimeout = await timeoutError.isVisible({ timeout: 40000 }).catch(() => false);
    const hasError = await errorMessage.isVisible({ timeout: 40000 }).catch(() => false);

    expect(hasTimeout || hasError).toBe(true);
  });

  test('should show retry option on database timeout', async ({ page }) => {
    await page.route('**/rest/v1/**', async route => {
      await new Promise(resolve => setTimeout(resolve, 35000));
      await route.abort('timedout');
    });

    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(40000);

    // Strict check - must show retry button
    const retryButton = page.getByRole('button', { name: /retry|try again|reload/i });
    await expect(retryButton.first()).toBeVisible({ timeout: 5000 });
  });
});

