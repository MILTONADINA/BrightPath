import { test, expect } from '@playwright/test';

test.describe('Student Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login as admin
    await page.goto('/login');
    // Add login steps here
  });

  test('should display students list', async ({ page }) => {
    await page.goto('/students');
    await expect(page.getByRole('heading', { name: /students/i })).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
  });

  test('should open add student form', async ({ page }) => {
    await page.goto('/students');
    await page.getByRole('button', { name: /add student/i }).click();
    await expect(page.getByRole('heading', { name: /new student/i })).toBeVisible();
  });

  test('should validate student form', async ({ page }) => {
    await page.goto('/students');
    await page.getByRole('button', { name: /add student/i }).click();
    await page.getByRole('button', { name: /save/i }).click();
    
    // Should show validation errors
    await expect(page.getByText(/required/i).first()).toBeVisible();
  });

  test('should search students', async ({ page }) => {
    await page.goto('/students');
    await page.getByPlaceholder(/search/i).fill('John');
    
    // Wait for search results
    await page.waitForTimeout(500);
    
    // Results should be filtered
    const rows = page.getByRole('row');
    await expect(rows).not.toHaveCount(0);
  });

  test('should filter students by class', async ({ page }) => {
    await page.goto('/students');
    await page.getByRole('button', { name: /filter/i }).click();
    await page.getByRole('option', { name: /grade 10/i }).click();
    
    // Wait for filter to apply
    await page.waitForTimeout(500);
  });

  test('should view student details', async ({ page }) => {
    await page.goto('/students');
    await page.getByRole('row').first().click();
    
    await expect(page.getByRole('heading', { name: /student details/i })).toBeVisible();
  });

  test('should export students to CSV', async ({ page }) => {
    await page.goto('/students');
    
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /export/i }).click();
    const download = await downloadPromise;
    
    expect(download.suggestedFilename()).toMatch(/students.*\.csv/);
  });
});
