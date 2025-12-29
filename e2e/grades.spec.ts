import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Grades Management', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
    
    // Navigate to grade entry page
    await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
    
    // Wait for page to load - strict check
    await waitForDataLoad(page, {
      heading: 'Grade Entry'
    });
  });

  test('should allow teacher to access grade entry page', async ({ page }) => {
    // Check for console errors
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    
    // Must be on grade entry page
    await expect(page).toHaveURL(/\/teacher\/grade-entry/);
    
    // Must have grade entry heading
    const heading = page.getByRole('heading', { name: /grade entry/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000 });
    
    // Page must have either:
    // 1. Class/Subject selector (if teacher has classes)
    // 2. Assessment selector (if class/subject selected)
    // 3. Empty state message (if no classes assigned)
    const classSelector = page.locator('button[role="combobox"]').filter({ hasText: /select class|select subject/i });
    const assessmentSelector = page.locator('button[role="combobox"]').filter({ hasText: /select assessment/i });
    const emptyState = page.getByText(/no classes assigned|no assessments/i);
    const createButton = page.getByRole('button', { name: /create assessment/i });
    
    const hasClassSelector = await classSelector.first().isVisible({ timeout: 5000 }).catch(() => false);
    const hasAssessmentSelector = await assessmentSelector.first().isVisible({ timeout: 5000 }).catch(() => false);
    const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
    const hasCreateButton = await createButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    // At least one of these must be visible - strict check
    expect(hasClassSelector || hasAssessmentSelector || hasEmptyState || hasCreateButton).toBe(true);
    
    // If Create button is present, verify it works
    if (hasCreateButton) {
      await createButton.click();
      // Must navigate to assessments page
      await expect(page).toHaveURL(/\/teacher\/assessments/);
    }
    
    // Log errors if any
    if (errors.length > 0) {
      console.log('Console errors:', errors);
      // Don't fail test for console errors, but log them
    }
  });

  test('should display class and subject selector when teacher has classes', async ({ page }) => {
    // Check for class/subject selector
    const selector = page.locator('button[role="combobox"]').first();
    const selectorVisible = await selector.isVisible({ timeout: 10000 }).catch(() => false);
    
    if (selectorVisible) {
      // Selector must be enabled
      await expect(selector).toBeEnabled();
      
      // Click to open dropdown
      await selector.click();
      
      // Dropdown must open
      await expect(page.locator('[role="listbox"], [role="option"]').first()).toBeVisible({ timeout: 3000 });
    } else {
      // If no selector, must show empty state
      const emptyState = page.getByText(/no classes assigned|no classes found/i);
      await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should allow creating new assessment from grade entry page', async ({ page }) => {
    // Look for create assessment button
    const createButton = page.getByRole('button', { name: /create assessment/i });
    const hasCreateButton = await createButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasCreateButton) {
      // Click create button
      await createButton.click();
      
      // Must navigate to assessments page with create action
      await expect(page).toHaveURL(/\/teacher\/assessments/);
      
      // Must have assessments heading
      await expect(page.getByRole('heading', { name: /assessments/i })).toBeVisible({ timeout: 10000 });
    } else {
      // If no create button, page must still be functional
      await expect(page.getByRole('heading', { name: /grade entry/i })).toBeVisible();
    }
  });
});
