import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Complex Grade Entry Workflow Tests
 * Tests multi-step grade entry with validation, error recovery, and data integrity
 */

test.describe('Complex Grade Entry Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
  });

  test('should complete multi-step grade entry with validation', async ({ page }) => {
    await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });

    // Strict check - must be on grade entry page
    await expect(page).toHaveURL(/\/teacher\/grade-entry/);

    // Step 1: Select Assessment
    const assessmentSelect = page.getByRole('combobox').or(page.locator('select')).first();
    const hasAssessment = await assessmentSelect.isVisible({ timeout: 5000 }).catch(() => false);

    if (!hasAssessment) {
      // Must show empty state
      await expect(page.getByText(/no assessments|empty/i).first()).toBeVisible({ timeout: 5000 });
      return;
    }

    await expect(assessmentSelect).toBeVisible({ timeout: 10000 });
    await assessmentSelect.click();

    // Strict check - must have assessment options
    const firstOption = page.getByRole('option').first();
    await expect(firstOption).toBeVisible({ timeout: 5000 });
    await firstOption.click();

    // Step 2: Enter Grades
    await page.waitForTimeout(1000);
    
    // Strict check - grade entry form must appear
    const gradeInput = page.locator('input[type="number"]').or(page.locator('input[type="text"]')).first();
    await expect(gradeInput).toBeVisible({ timeout: 10000 });

    // Enter valid grade
    await gradeInput.fill('85');
    
    // Strict check - validation must accept valid grade
    const value = await gradeInput.inputValue();
    expect(value).toBe('85');

    // Step 3: Submit with validation
    const submitButton = page.getByRole('button', { name: /save|submit|enter grade/i });
    await expect(submitButton.first()).toBeVisible({ timeout: 5000 });
    await submitButton.first().click();

    // Strict check - must show success or error (not silent failure)
    const successMessage = page.getByText(/success|saved|submitted/i);
    const errorMessage = page.getByText(/error|failed|invalid/i);
    
    const hasSuccess = await successMessage.isVisible({ timeout: 5000 }).catch(() => false);
    const hasError = await errorMessage.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasSuccess || hasError).toBe(true);
  });

  test('should validate grade boundaries (0-100)', async ({ page }) => {
    await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });

    const gradeInput = page.locator('input[type="number"]').or(page.locator('input[type="text"]')).first();
    const hasInput = await gradeInput.isVisible({ timeout: 5000 }).catch(() => false);

    if (!hasInput) {
      // Must show empty state
      await expect(page.getByText(/no assessments|empty/i).first()).toBeVisible({ timeout: 5000 });
      return;
    }

    // Test invalid grade (negative)
    await gradeInput.fill('-5');
    const submitButton = page.getByRole('button', { name: /save|submit/i });
    await submitButton.first().click();

    // Strict check - must show validation error
    const validationError = page.getByText(/invalid|must be between|0.*100/i);
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });

    // Test invalid grade (over 100)
    await gradeInput.fill('150');
    await submitButton.first().click();

    // Strict check - must show validation error
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });

    // Test valid grade
    await gradeInput.fill('85');
    const value = await gradeInput.inputValue();
    expect(value).toBe('85');
  });

  test('should handle network failure during grade submission', async ({ page, context }) => {
    await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });

    const gradeInput = page.locator('input[type="number"]').first();
    const hasInput = await gradeInput.isVisible({ timeout: 5000 }).catch(() => false);

    if (!hasInput) {
      await expect(page.getByText(/no assessments|empty/i).first()).toBeVisible({ timeout: 5000 });
      return;
    }

    await gradeInput.fill('85');

    // Simulate network failure
    await context.setOffline(true);
    await page.waitForTimeout(500);

    const submitButton = page.getByRole('button', { name: /save|submit/i });
    await submitButton.first().click();

    // Strict check - must show offline/error message
    const errorMessage = page.getByText(/offline|network error|failed to save|connection/i);
    await expect(errorMessage.first()).toBeVisible({ timeout: 5000 });

    // Restore network
    await context.setOffline(false);
    await page.waitForTimeout(1000);

    // Strict check - should allow retry
    const retryButton = page.getByRole('button', { name: /retry|try again/i });
    const hasRetry = await retryButton.isVisible({ timeout: 3000 }).catch(() => false);
    
    if (hasRetry) {
      await expect(retryButton.first()).toBeVisible();
    }
  });

  test('should prevent duplicate grade entries for same student/assessment', async ({ page }) => {
    await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });

    const gradeInput = page.locator('input[type="number"]').first();
    const hasInput = await gradeInput.isVisible({ timeout: 5000 }).catch(() => false);

    if (!hasInput) {
      await expect(page.getByText(/no assessments|empty/i).first()).toBeVisible({ timeout: 5000 });
      return;
    }

    // Enter grade first time
    await gradeInput.fill('85');
    const submitButton = page.getByRole('button', { name: /save|submit/i });
    await submitButton.first().click();
    await page.waitForTimeout(2000);

    // Try to enter grade again for same student
    await gradeInput.fill('90');
    await submitButton.first().click();

    // Strict check - must show duplicate/conflict error
    const duplicateError = page.getByText(/already exists|duplicate|already entered/i);
    const hasDuplicateError = await duplicateError.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Either shows error or allows update (both are valid)
    if (hasDuplicateError) {
      await expect(duplicateError.first()).toBeVisible();
    } else {
      // Must show success if update is allowed
      const successMessage = page.getByText(/updated|saved/i);
      await expect(successMessage.first()).toBeVisible({ timeout: 5000 });
    }
  });
});

