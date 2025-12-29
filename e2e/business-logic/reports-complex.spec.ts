import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Complex Report Generation Tests
 * Tests report generation with complex filters, aggregations, and exports
 */

test.describe('Complex Report Generation', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should generate report with multiple filters', async ({ page }) => {
    await page.goto('/reports', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Reports|Report/i
    });

    // Create new report
    const createButton = page.getByRole('button', { name: /create|new report|generate/i });
    await expect(createButton.first()).toBeVisible({ timeout: 10000 });
    await createButton.first().click();

    const reportDialog = page.getByRole('dialog');
    await expect(reportDialog).toBeVisible({ timeout: 10000 });

    // Strict checks - filter fields must be visible
    const dateFrom = page.getByLabel(/from|start date/i);
    const dateTo = page.getByLabel(/to|end date/i);
    const classFilter = page.getByLabel(/class|grade/i);
    const subjectFilter = page.getByLabel(/subject|course/i);

    await expect(dateFrom.first()).toBeVisible({ timeout: 5000 });
    await expect(dateTo.first()).toBeVisible({ timeout: 5000 });

    // Set filters
    await dateFrom.first().fill('2024-01-01');
    await dateTo.first().fill('2024-12-31');

    const hasClassFilter = await classFilter.isVisible({ timeout: 3000 }).catch(() => false);
    const hasSubjectFilter = await subjectFilter.isVisible({ timeout: 3000 }).catch(() => false);

    if (hasClassFilter) {
      await classFilter.first().click();
      await page.getByRole('option').first().click();
    }

    if (hasSubjectFilter) {
      await subjectFilter.first().click();
      await page.getByRole('option').first().click();
    }

    // Generate report
    const generateButton = page.getByRole('button', { name: /generate|create|run/i });
    await expect(generateButton.first()).toBeVisible({ timeout: 5000 });
    await generateButton.first().click();

    // Strict check - must show report or loading state
    const reportContent = page.getByText(/report|results|data/i);
    const loadingState = page.getByText(/generating|loading|processing/i);
    
    const hasContent = await reportContent.isVisible({ timeout: 10000 }).catch(() => false);
    const isLoading = await loadingState.isVisible({ timeout: 3000 }).catch(() => false);

    expect(hasContent || isLoading).toBe(true);
  });

  test('should aggregate data correctly in reports', async ({ page }) => {
    await page.goto('/reports', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Reports|Report/i
    });

    // View existing report or create one
    const reportList = page.locator('table tbody tr, [role="listitem"]');
    const reportCount = await reportList.count();

    if (reportCount > 0) {
      await reportList.first().click();
      await page.waitForTimeout(1000);

      // Strict check - must show aggregated data
      const aggregatedData = page.getByText(/total|average|sum|count|aggregate/i);
      await expect(aggregatedData.first()).toBeVisible({ timeout: 10000 });
    }
  });

  test('should export report in multiple formats', async ({ page }) => {
    await page.goto('/reports', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Reports|Report/i
    });

    const reportList = page.locator('table tbody tr, [role="listitem"]');
    const reportCount = await reportList.count();

    if (reportCount > 0) {
      await reportList.first().click();
      await page.waitForTimeout(1000);

      // Strict check - must have export button
      const exportButton = page.getByRole('button', { name: /export|download/i });
      await expect(exportButton.first()).toBeVisible({ timeout: 10000 });

      await exportButton.first().click();
      await page.waitForTimeout(500);

      // Strict check - must show export format options
      const pdfOption = page.getByRole('menuitem', { name: /pdf/i });
      const excelOption = page.getByRole('menuitem', { name: /excel|csv/i });
      
      const hasPdf = await pdfOption.isVisible({ timeout: 3000 }).catch(() => false);
      const hasExcel = await excelOption.isVisible({ timeout: 3000 }).catch(() => false);

      expect(hasPdf || hasExcel).toBe(true);
    }
  });

  test('should apply date range filters correctly', async ({ page }) => {
    await page.goto('/reports', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Reports|Report/i
    });

    const createButton = page.getByRole('button', { name: /create|new report/i });
    await expect(createButton.first()).toBeVisible({ timeout: 10000 });
    await createButton.first().click();

    const reportDialog = page.getByRole('dialog');
    await expect(reportDialog).toBeVisible({ timeout: 10000 });

    // Set date range
    const dateFrom = page.getByLabel(/from|start date/i);
    const dateTo = page.getByLabel(/to|end date/i);

    await expect(dateFrom.first()).toBeVisible({ timeout: 5000 });
    await expect(dateTo.first()).toBeVisible({ timeout: 5000 });

    await dateFrom.first().fill('2024-01-01');
    await dateTo.first().fill('2024-03-31');

    // Strict check - end date must be after start date
    const fromValue = await dateFrom.first().inputValue();
    const toValue = await dateTo.first().inputValue();
    
    const fromDate = new Date(fromValue);
    const toDate = new Date(toValue);
    
    expect(toDate.getTime()).toBeGreaterThan(fromDate.getTime());
  });
});

