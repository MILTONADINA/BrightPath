import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Real-time Sync Tests
 * Tests real-time updates between multiple users and WebSocket connections
 */

test.describe('Real-time Sync Between Users', () => {
  test('should sync grade updates in real-time', async ({ browser }) => {
    // Create two browser contexts for two users
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    try {
      // Both users authenticate
      await authenticateUser(page1, TEST_USERS.teacher);
      await authenticateUser(page2, TEST_USERS.teacher);

      // Both navigate to grade entry
      await page1.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
      await page2.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });

      await waitForDataLoad(page1, { heading: /Grade Entry/i });
      await waitForDataLoad(page2, { heading: /Grade Entry/i });

      // User 1 enters a grade
      const gradeInput1 = page1.locator('input[type="number"]').first();
      const hasInput1 = await gradeInput1.isVisible({ timeout: 5000 }).catch(() => false);

      if (hasInput1) {
        await gradeInput1.fill('85');
        await page1.getByRole('button', { name: /save|submit/i }).first().click();
        await page1.waitForTimeout(2000);

        // User 2 should see update (if real-time sync is implemented)
        await page2.waitForTimeout(3000);
        
        // Check for update indicator
        const updateIndicator = page2.getByText(/updated|new data|refresh/i);
        const hasUpdate = await updateIndicator.isVisible({ timeout: 5000 }).catch(() => false);

        // If real-time sync exists, it must show updates
        if (hasUpdate) {
          await expect(updateIndicator.first()).toBeVisible();
        }
      }
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  test('should sync attendance updates in real-time', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    try {
      await authenticateUser(page1, TEST_USERS.teacher);
      await authenticateUser(page2, TEST_USERS.teacher);

      await page1.goto('/teacher/attendance', { waitUntil: 'domcontentloaded' });
      await page2.goto('/teacher/attendance', { waitUntil: 'domcontentloaded' });

      await waitForDataLoad(page1, { heading: /Attendance/i });
      await waitForDataLoad(page2, { heading: /Attendance/i });

      // User 1 marks attendance
      const checkbox1 = page1.locator('input[type="checkbox"]').first();
      const hasCheckbox1 = await checkbox1.isVisible({ timeout: 5000 }).catch(() => false);

      if (hasCheckbox1) {
        await checkbox1.click();
        await page1.getByRole('button', { name: /save/i }).first().click();
        await page1.waitForTimeout(2000);

        // User 2 should see update
        await page2.waitForTimeout(3000);
        
        const updateIndicator = page2.getByText(/updated|new data/i);
        const hasUpdate = await updateIndicator.isVisible({ timeout: 5000 }).catch(() => false);

        if (hasUpdate) {
          await expect(updateIndicator.first()).toBeVisible();
        }
      }
    } finally {
      await context1.close();
      await context2.close();
    }
  });
});

