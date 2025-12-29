import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Academic Structure Step - Core Functionality', () => {
  test.beforeEach(async ({ page }) => {
    // Authenticate admin user
    await authenticateUser(page, TEST_USERS.admin);
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    
    // Navigate to academic structure page (either onboarding or settings)
    await page.goto('/admin/academic-structure', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Academic Structure'
    });
  });

  test('should display academic structure page with heading', async ({ page }) => {
    // Strict check - must have academic structure heading
    await expect(page.getByRole('heading', { name: 'Academic Structure', exact: true })).toBeVisible({ timeout: 30000 });
  });

  test('should display all academic structure tabs', async ({ page }) => {
    // Strict check - must have tablist
    const tablist = page.locator('[role="tablist"]');
    await expect(tablist).toBeVisible({ timeout: 10000 });
    
    // Strict checks - all tabs must be visible
    await expect(page.getByRole('tab', { name: /academic years|years/i })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('tab', { name: /^terms$/i })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('tab', { name: /^programs/i })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('tab', { name: /^classes/i })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('tab', { name: /^courses/i })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('tab', { name: /^subjects/i })).toBeVisible({ timeout: 5000 });
  });

  test('should allow creating academic year', async ({ page }) => {
    // Click Academic Years tab (should be default)
    const yearsTab = page.getByRole('tab', { name: /academic years|years/i });
    await expect(yearsTab).toBeVisible({ timeout: 10000 });
    await yearsTab.click();
    await page.waitForTimeout(500);
    
    // Strict check - create button must be visible
    const createButton = page.getByRole('button', { name: /create|add|new/i }).first();
    await expect(createButton).toBeVisible({ timeout: 10000 });
    
    // Click create button
    await createButton.click();
    await page.waitForTimeout(500);
    
    // Strict check - form dialog must open
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 3000 });
    
    // Strict check - form fields must be visible
    const nameInput = page.getByLabel(/year name|name/i).or(page.locator('input[name*="name"]')).first();
    await expect(nameInput).toBeVisible({ timeout: 3000 });
  });

  test('should navigate between tabs', async ({ page }) => {
    // Click Terms tab
    const termsTab = page.getByRole('tab', { name: /^terms$/i });
    await expect(termsTab).toBeVisible({ timeout: 10000 });
    await termsTab.click();
    await page.waitForTimeout(500);
    
    // Strict check - tab must be active
    await expect(termsTab).toHaveAttribute('aria-selected', 'true', { timeout: 3000 });
    
    // Click Programs tab
    const programsTab = page.getByRole('tab', { name: /^programs/i });
    await expect(programsTab).toBeVisible({ timeout: 10000 });
    await programsTab.click();
    await page.waitForTimeout(500);
    
    // Strict check - programs tab must be active
    await expect(programsTab).toHaveAttribute('aria-selected', 'true', { timeout: 3000 });
    
    // Click Classes tab
    const classesTab = page.getByRole('tab', { name: /^classes/i });
    await expect(classesTab).toBeVisible({ timeout: 10000 });
    await classesTab.click();
    await page.waitForTimeout(500);
    
    // Strict check - classes tab must be active
    await expect(classesTab).toHaveAttribute('aria-selected', 'true', { timeout: 3000 });
    
    // Click Courses tab
    const coursesTab = page.getByRole('tab', { name: /^courses/i });
    await expect(coursesTab).toBeVisible({ timeout: 10000 });
    await coursesTab.click();
    await page.waitForTimeout(500);
    
    // Strict check - courses tab must be active
    await expect(coursesTab).toHaveAttribute('aria-selected', 'true', { timeout: 3000 });
  });

  test('should allow creating terms/semesters', async ({ page }) => {
    // Click Terms tab
    const termsTab = page.getByRole('tab', { name: /^terms$/i });
    await expect(termsTab).toBeVisible({ timeout: 10000 });
    await termsTab.click();
    await page.waitForTimeout(1000);
    
    // Strict check - create button must be visible
    const createButton = page.getByRole('button', { name: /create|add|new/i }).first();
    await expect(createButton).toBeVisible({ timeout: 10000 });
    
    // Click create button
    await createButton.click();
    await page.waitForTimeout(1000);
    
    // Strict check - form must open
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 3000 });
    
    // Strict check - term name input must be visible
    const termNameInput = page.getByLabel(/term name|name/i).or(page.locator('input[name*="name"]')).first();
    await expect(termNameInput).toBeVisible({ timeout: 3000 });
  });

  test('should allow defining programs', async ({ page }) => {
    // Click Programs tab
    const programsTab = page.getByRole('tab', { name: /^programs/i });
    await expect(programsTab).toBeVisible({ timeout: 10000 });
    await programsTab.click();
    await page.waitForTimeout(1000);
    
    // Strict check - create button must be visible
    const createButton = page.getByRole('button', { name: /create|add|new/i }).first();
    await expect(createButton).toBeVisible({ timeout: 10000 });
    
    // Click create button
    await createButton.click();
    await page.waitForTimeout(1000);
    
    // Strict check - form must open
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 3000 });
    
    // Strict check - program name input must be visible
    const programNameInput = page.getByLabel(/program name|name/i).or(page.locator('input[name*="name"]')).first();
    await expect(programNameInput).toBeVisible({ timeout: 3000 });
  });

  test('should allow creating classes/sections', async ({ page }) => {
    // Click Classes tab
    const classesTab = page.getByRole('tab', { name: /^classes/i });
    await expect(classesTab).toBeVisible({ timeout: 10000 });
    await classesTab.click();
    await page.waitForTimeout(1000);
    
    // Strict check - create button must be visible
    const createButton = page.getByRole('button', { name: /create|add|new/i }).first();
    await expect(createButton).toBeVisible({ timeout: 10000 });
    
    // Click create button
    await createButton.click();
    await page.waitForTimeout(1000);
    
    // Strict check - form must open
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 3000 });
    
    // Strict check - class name input must be visible
    const classNameInput = page.getByLabel(/class name|name/i).or(page.locator('input[name*="name"]')).first();
    await expect(classNameInput).toBeVisible({ timeout: 3000 });
  });

  test('should allow adding courses/subjects', async ({ page }) => {
    // Click Courses tab
    const coursesTab = page.getByRole('tab', { name: /^courses/i });
    await expect(coursesTab).toBeVisible({ timeout: 10000 });
    await coursesTab.click();
    await page.waitForTimeout(1000);
    
    // Strict check - create button must be visible
    const createButton = page.getByRole('button', { name: /create|add|new/i }).first();
    await expect(createButton).toBeVisible({ timeout: 10000 });
    
    // Click create button
    await createButton.click();
    await page.waitForTimeout(1000);
    
    // Strict check - form must open
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 3000 });
    
    // Strict check - course name input must be visible
    const courseNameInput = page.getByLabel(/course name|subject name|name/i).or(page.locator('input[name*="name"]')).first();
    await expect(courseNameInput).toBeVisible({ timeout: 3000 });
  });

  test('should show existing data if already configured', async ({ page }) => {
    // Click Academic Years tab
    const yearsTab = page.getByRole('tab', { name: /academic years|years/i });
    await expect(yearsTab).toBeVisible({ timeout: 10000 });
    await yearsTab.click();
    await page.waitForTimeout(1000);
    
    // Must have either table with data or empty state - strict check
    const dataTable = page.locator('table').or(page.locator('[role="grid"]')).first();
    const emptyState = page.getByText(/no academic years|no data/i);
    
    const hasTable = await dataTable.isVisible({ timeout: 5000 }).catch(() => false);
    const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be visible
    expect(hasTable || hasEmptyState).toBe(true);
    
    if (hasTable) {
      await expect(dataTable).toBeVisible();
    } else {
      await expect(emptyState).toBeVisible();
    }
  });

  test('should be responsive on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Navigate to academic structure
    await page.goto('/admin/academic-structure', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Academic Structure'
    });
    
    // Strict check - heading must be visible on mobile
    await expect(page.getByRole('heading', { name: 'Academic Structure', exact: true })).toBeVisible({ timeout: 10000 });
    
    // Strict check - tabs must be visible (may be scrollable)
    const tablist = page.locator('[role="tablist"]');
    await expect(tablist).toBeVisible({ timeout: 5000 });
    
    // At least one tab must be visible
    const firstTab = page.getByRole('tab').first();
    await expect(firstTab).toBeVisible({ timeout: 5000 });
  });
});
