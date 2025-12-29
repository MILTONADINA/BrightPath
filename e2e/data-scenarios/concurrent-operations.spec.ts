import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Concurrent Operations Tests
 * Tests multiple users editing same data simultaneously
 */

test.describe('Concurrent Data Editing', () => {
  test('should handle concurrent student edits', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    try {
      await authenticateUser(page1, TEST_USERS.admin);
      await authenticateUser(page2, TEST_USERS.admin);

      // Both navigate to students
      await page1.goto('/students', { waitUntil: 'domcontentloaded' });
      await page2.goto('/students', { waitUntil: 'domcontentloaded' });

      await waitForDataLoad(page1, { heading: /Student Management|Students/i });
      await waitForDataLoad(page2, { heading: /Student Management|Students/i });

      // Both select same student
      const studentRow1 = page1.locator('table tbody tr').first();
      const studentRow2 = page2.locator('table tbody tr').first();
      
      const hasRow1 = await studentRow1.isVisible({ timeout: 5000 }).catch(() => false);
      const hasRow2 = await studentRow2.isVisible({ timeout: 5000 }).catch(() => false);

      if (hasRow1 && hasRow2) {
        await studentRow1.click();
        await page1.waitForTimeout(500);
        
        await studentRow2.click();
        await page2.waitForTimeout(500);

        // Both edit
        const editButton1 = page1.getByRole('button', { name: /edit/i });
        const editButton2 = page2.getByRole('button', { name: /edit/i });

        await editButton1.first().click();
        await page1.waitForTimeout(500);
        
        await editButton2.first().click();
        await page2.waitForTimeout(500);

        // User 1 saves first
        const nameInput1 = page1.getByLabel(/first name/i);
        await nameInput1.first().fill('Updated Name 1');
        await page1.getByRole('button', { name: /save/i }).first().click();
        await page1.waitForTimeout(1000);

        // User 2 tries to save
        const nameInput2 = page2.getByLabel(/first name/i);
        await nameInput2.first().fill('Updated Name 2');
        await page2.getByRole('button', { name: /save/i }).first().click();
        await page2.waitForTimeout(1000);

        // Strict check - must show conflict warning
        const conflictMessage = page2.getByText(/conflict|already modified|outdated|concurrent/i);
        await expect(conflictMessage.first()).toBeVisible({ timeout: 5000 });
      }
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  test('should handle concurrent grade entry', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    try {
      await authenticateUser(page1, TEST_USERS.teacher);
      await authenticateUser(page2, TEST_USERS.teacher);

      await page1.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
      await page2.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });

      await waitForDataLoad(page1, { heading: /Grade Entry/i });
      await waitForDataLoad(page2, { heading: /Grade Entry/i });

      // Both enter grade for same student
      const gradeInput1 = page1.locator('input[type="number"]').first();
      const gradeInput2 = page2.locator('input[type="number"]').first();
      
      const hasInput1 = await gradeInput1.isVisible({ timeout: 5000 }).catch(() => false);
      const hasInput2 = await gradeInput2.isVisible({ timeout: 5000 }).catch(() => false);

      if (hasInput1 && hasInput2) {
        await gradeInput1.fill('85');
        await gradeInput2.fill('90');

        // User 1 saves
        await page1.getByRole('button', { name: /save/i }).first().click();
        await page1.waitForTimeout(1000);

        // User 2 saves
        await page2.getByRole('button', { name: /save/i }).first().click();
        await page2.waitForTimeout(1000);

        // Strict check - must show conflict or success (last write wins)
        const conflictMessage = page2.getByText(/conflict|already exists/i);
        const successMessage = page2.getByText(/saved|success/i);
        
        const hasConflict = await conflictMessage.isVisible({ timeout: 5000 }).catch(() => false);
        const hasSuccess = await successMessage.isVisible({ timeout: 5000 }).catch(() => false);

        expect(hasConflict || hasSuccess).toBe(true);
      }
    } finally {
      await context1.close();
      await context2.close();
    }
  });
});

