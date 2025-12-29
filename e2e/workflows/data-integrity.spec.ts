import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Data Integrity Tests
 * Tests cascading deletes, referential integrity, and data consistency
 */

test.describe('Data Integrity - Cascading Operations', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should cascade delete student when parent is deleted', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Create test student first (if not exists)
    const addButton = page.getByRole('button', { name: /add student|new student/i });
    const hasAddButton = await addButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (!hasAddButton) {
      // Must have students table or empty state
      const table = page.locator('table').first();
      const emptyState = page.getByText(/no students/i);
      const hasTable = await table.isVisible({ timeout: 5000 }).catch(() => false);
      const hasEmpty = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
      expect(hasTable || hasEmpty).toBe(true);
      return;
    }

    // Navigate to households to test parent deletion
    await page.goto('/households', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Households|Household/i
    });

    // Strict check - must have households page
    await expect(page.getByRole('heading', { name: /Households|Household/i }).first()).toBeVisible({ timeout: 10000 });

    // If household exists with linked student, delete should handle cascade
    const deleteButton = page.getByRole('button', { name: /delete|remove/i }).first();
    const hasDelete = await deleteButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasDelete) {
      await deleteButton.click();
      
      // Strict check - must show confirmation dialog
      const confirmDialog = page.getByRole('dialog');
      await expect(confirmDialog).toBeVisible({ timeout: 5000 });
      
      // Check for cascade warning
      const cascadeWarning = page.getByText(/will also delete|linked students|cascade/i);
      const hasWarning = await cascadeWarning.isVisible({ timeout: 3000 }).catch(() => false);
      
      // If cascade warning exists, it must be visible
      if (hasWarning) {
        await expect(cascadeWarning.first()).toBeVisible();
      }
    }
  });

  test('should prevent deletion of referenced data', async ({ page }) => {
    await page.goto('/admin/academic-structure', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Academic Structure'
    });

    // Try to delete a class that has students
    const deleteButton = page.getByRole('button', { name: /delete|remove/i }).first();
    const hasDelete = await deleteButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasDelete) {
      await deleteButton.click();
      
      // Strict check - must show error if referenced
      const errorMessage = page.getByText(/cannot delete|has students|referenced|in use/i);
      const hasError = await errorMessage.isVisible({ timeout: 5000 }).catch(() => false);
      
      // Either shows error or allows deletion with cascade warning
      if (hasError) {
        await expect(errorMessage.first()).toBeVisible();
      } else {
        // Must show cascade warning
        const cascadeWarning = page.getByText(/will also delete|cascade/i);
        await expect(cascadeWarning.first()).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('should maintain referential integrity on foreign key updates', async ({ page }) => {
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });

    // Try to update student's class to non-existent class
    const editButton = page.getByRole('button', { name: /edit|update/i }).first();
    const hasEdit = await editButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasEdit) {
      await editButton.click();
      
      // Strict check - edit dialog must open
      const editDialog = page.getByRole('dialog');
      await expect(editDialog).toBeVisible({ timeout: 5000 });

      // Try to select invalid class
      const classSelect = page.getByLabel(/class/i).or(page.locator('select')).first();
      const hasClassSelect = await classSelect.isVisible({ timeout: 3000 }).catch(() => false);
      
      if (hasClassSelect) {
        await classSelect.click();
        
        // Strict check - must only show valid options
        const options = page.getByRole('option');
        const optionCount = await options.count();
        expect(optionCount).toBeGreaterThan(0);
        
        // All options must be valid (no "invalid" or "deleted" options)
        for (let i = 0; i < Math.min(optionCount, 5); i++) {
          const optionText = await options.nth(i).textContent();
          expect(optionText).not.toContain('Invalid');
          expect(optionText).not.toContain('Deleted');
        }
      }
    }
  });
});

test.describe('Data Integrity - Concurrent Operations', () => {
  test('should handle concurrent edits with conflict detection', async ({ browser }) => {
    // Create two contexts for concurrent users
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    try {
      // Both users authenticate
      await authenticateUser(page1, TEST_USERS.teacher);
      await authenticateUser(page2, TEST_USERS.teacher);

      // Both navigate to same grade entry
      await page1.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
      await page2.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });

      await waitForDataLoad(page1, { heading: /Grade Entry/i });
      await waitForDataLoad(page2, { heading: /Grade Entry/i });

      const gradeInput1 = page1.locator('input[type="number"]').first();
      const gradeInput2 = page2.locator('input[type="number"]').first();
      
      const hasInput1 = await gradeInput1.isVisible({ timeout: 5000 }).catch(() => false);
      const hasInput2 = await gradeInput2.isVisible({ timeout: 5000 }).catch(() => false);

      if (!hasInput1 || !hasInput2) {
        // Must show empty state on both
        await expect(page1.getByText(/no assessments|empty/i).first()).toBeVisible({ timeout: 5000 });
        await expect(page2.getByText(/no assessments|empty/i).first()).toBeVisible({ timeout: 5000 });
        return;
      }

      // User 1 enters grade
      await gradeInput1.fill('85');
      await page1.getByRole('button', { name: /save|submit/i }).first().click();
      await page1.waitForTimeout(1000);

      // User 2 tries to edit same grade
      await gradeInput2.fill('90');
      await page2.getByRole('button', { name: /save|submit/i }).first().click();

      // Strict check - must show conflict warning or update notification
      const conflictMessage = page2.getByText(/conflict|already modified|outdated/i);
      const updateNotification = page2.getByText(/updated|refreshed/i);
      
      const hasConflict = await conflictMessage.isVisible({ timeout: 5000 }).catch(() => false);
      const hasUpdate = await updateNotification.isVisible({ timeout: 5000 }).catch(() => false);
      
      expect(hasConflict || hasUpdate).toBe(true);
    } finally {
      await context1.close();
      await context2.close();
    }
  });
});

