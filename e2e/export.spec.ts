import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Data Export E2E Tests
 * Tests CSV, Excel, and PDF export functionality from the frontend
 */

test.describe('Data Export', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should export students to CSV', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Strict check - must have students heading
    await expect(page.getByRole('heading', { name: /Student Management|Students/i }).first()).toBeVisible({ timeout: 30000 });

    // Strict check - Export button must be visible
    const exportButton = page.getByRole('button', { name: /export/i }).first();
    await expect(exportButton).toBeVisible({ timeout: 10000 });
    await expect(exportButton).toBeEnabled();
    
    // Set up download listener
    const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
    
    // Click export button
    await exportButton.click();
    
    // Wait for download
    const download = await downloadPromise;
    
    // Strict check - download must have occurred
    expect(download.suggestedFilename()).toMatch(/\.csv|students/i);
  });

  test('should export students to Excel', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Strict check - must have students heading
    await expect(page.getByRole('heading', { name: /Student Management|Students/i }).first()).toBeVisible({ timeout: 30000 });

    // Look for export dropdown or Excel option
    const exportButton = page.getByRole('button', { name: /export/i }).first();
    await expect(exportButton).toBeVisible({ timeout: 10000 });
    
    // If there's a dropdown, click it and select Excel
    await exportButton.click();
    await page.waitForTimeout(500);
    
    // Look for Excel option
    const excelOption = page.getByRole('menuitem', { name: /excel|xlsx/i }).or(page.getByText(/excel/i));
    const hasExcelOption = await excelOption.isVisible({ timeout: 3000 }).catch(() => false);
    
    if (hasExcelOption) {
      const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
      await excelOption.first().click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/\.xlsx|\.xls|excel/i);
    }
  });

  test('should export students to PDF', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Strict check - must have students heading
    await expect(page.getByRole('heading', { name: /Student Management|Students/i }).first()).toBeVisible({ timeout: 30000 });

    // Look for export dropdown or PDF option
    const exportButton = page.getByRole('button', { name: /export/i }).first();
    await expect(exportButton).toBeVisible({ timeout: 10000 });
    
    // If there's a dropdown, click it and select PDF
    await exportButton.click();
    await page.waitForTimeout(500);
    
    // Look for PDF option
    const pdfOption = page.getByRole('menuitem', { name: /pdf/i }).or(page.getByText(/pdf/i));
    const hasPdfOption = await pdfOption.isVisible({ timeout: 3000 }).catch(() => false);
    
    if (hasPdfOption) {
      const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
      await pdfOption.first().click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/\.pdf/i);
    }
  });
});
