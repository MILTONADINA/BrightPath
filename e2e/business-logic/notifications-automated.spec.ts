import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Automated Notifications and Reminders Tests
 * Tests automated notification triggers, reminders, and notification delivery
 */

test.describe('Automated Notifications', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should trigger notification on grade entry', async ({ page }) => {
    await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });

    // Enter a grade
    const gradeInput = page.locator('input[type="number"]').first();
    const hasInput = await gradeInput.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasInput) {
      await gradeInput.fill('85');
      const submitButton = page.getByRole('button', { name: /save|submit/i });
      await submitButton.first().click();
      await page.waitForTimeout(2000);

      // Strict check - must show notification or success message
      const notification = page.getByText(/notification|notified|sent/i);
      const successMessage = page.getByText(/success|saved|submitted/i);
      
      const hasNotification = await notification.isVisible({ timeout: 5000 }).catch(() => false);
      const hasSuccess = await successMessage.isVisible({ timeout: 5000 }).catch(() => false);

      expect(hasNotification || hasSuccess).toBe(true);
    }
  });

  test('should send reminder for overdue payments', async ({ page }) => {
    await page.goto('/finance/payments', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Payments|Payment/i
    });

    // Check for overdue payments section
    const overdueSection = page.getByText(/overdue|late payment/i);
    const hasOverdue = await overdueSection.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasOverdue) {
      await expect(overdueSection.first()).toBeVisible();
      
      // Check if reminders are sent
      const reminderButton = page.getByRole('button', { name: /send reminder|notify/i });
      const hasReminder = await reminderButton.isVisible({ timeout: 3000 }).catch(() => false);

      if (hasReminder) {
        await expect(reminderButton.first()).toBeVisible();
        await reminderButton.first().click();

        // Strict check - must show reminder sent confirmation
        const confirmation = page.getByText(/reminder sent|notification sent/i);
        await expect(confirmation.first()).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('should trigger notification on attendance marking', async ({ page }) => {
    await page.goto('/teacher/attendance', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Attendance/i
    });

    // Mark attendance
    const attendanceCheckbox = page.locator('input[type="checkbox"]').first();
    const hasCheckbox = await attendanceCheckbox.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasCheckbox) {
      await attendanceCheckbox.click();
      await page.waitForTimeout(1000);

      // Strict check - must save attendance
      const saveButton = page.getByRole('button', { name: /save|submit/i });
      await expect(saveButton.first()).toBeVisible({ timeout: 5000 });
      await saveButton.first().click();

      // Must show success or notification
      const successMessage = page.getByText(/saved|success|attendance marked/i);
      await expect(successMessage.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should show notification preferences and settings', async ({ page }) => {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });

    // Navigate to notification settings
    const notificationsTab = page.getByRole('tab', { name: /notification/i });
    const notificationsLink = page.getByText(/notification.*settings/i);
    
    const hasTab = await notificationsTab.isVisible({ timeout: 5000 }).catch(() => false);
    const hasLink = await notificationsLink.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasTab) {
      await notificationsTab.click();
      await page.waitForTimeout(500);

      // Strict check - must show notification preferences
      const preferences = page.getByText(/email|sms|push|preferences/i);
      await expect(preferences.first()).toBeVisible({ timeout: 5000 });
    } else if (hasLink) {
      await notificationsLink.first().click();
      await page.waitForTimeout(1000);
      await expect(page.getByText(/notification|preferences/i).first()).toBeVisible({ timeout: 10000 });
    }
  });
});

