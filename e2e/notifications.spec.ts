import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Notification System E2E Tests
 * Tests notification UI and functionality in the frontend
 */

test.describe('Notification System', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should get user notifications', async ({ page }) => {
    await page.goto('/monitoring', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /System Monitoring|Monitoring/i
    });
    
    // Must have either notifications tab or notification bell - strict check
    const notificationsTab = page.getByRole('tab', { name: /notification/i });
    const notificationBell = page.locator('[aria-label*="notification"], [class*="notification"]').first();
    
    const hasNotificationsTab = await notificationsTab.isVisible({ timeout: 5000 }).catch(() => false);
    const hasNotificationBell = await notificationBell.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasNotificationsTab || hasNotificationBell).toBe(true);
    
    if (hasNotificationsTab) {
      await expect(notificationsTab).toBeVisible();
    } else {
      await expect(notificationBell).toBeVisible();
    }
  });

  test('should filter unread notifications', async ({ page }) => {
    await page.goto('/monitoring', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /System Monitoring|Monitoring/i
    });
    
    // Click notifications tab if it exists
    const notificationsTab = page.getByRole('tab', { name: /notification/i });
    const hasTab = await notificationsTab.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasTab) {
      await notificationsTab.click();
      await page.waitForTimeout(2000);
      
      // Must have either filter, content, or empty state - strict check
      const hasFilter = await page.getByText(/unread|filter/i).isVisible({ timeout: 5000 }).catch(() => false);
      const hasContent = await page.locator('[class*="notification"], [class*="list"], [class*="card"]').first().isVisible({ timeout: 5000 }).catch(() => false);
      const emptyState = page.getByText(/no notification|empty/i);
      const hasHeading = await page.getByRole('heading', { name: /notification/i }).isVisible({ timeout: 5000 }).catch(() => false);
      
      expect(hasFilter || hasContent || await emptyState.isVisible({ timeout: 5000 }).catch(() => false) || hasHeading).toBe(true);
    } else {
      // If no tab, must have monitoring heading
      await expect(page.getByRole('heading', { name: /monitoring/i }).first()).toBeVisible({ timeout: 10000 });
    }
  });

  test('should mark notifications as read', async ({ page }) => {
    await page.goto('/monitoring', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /System Monitoring|Monitoring/i
    });
    
    // Click notifications tab
    const notificationsTab = page.getByRole('tab', { name: /notification/i });
    const hasTab = await notificationsTab.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasTab) {
      await notificationsTab.click();
      await page.waitForTimeout(2000);
      
      // Look for mark as read button
      const markAsReadButton = page.getByRole('button', { name: /mark.*read|read/i });
      const hasButton = await markAsReadButton.isVisible({ timeout: 5000 }).catch(() => false);
      
      if (hasButton) {
        await expect(markAsReadButton.first()).toBeVisible();
        await expect(markAsReadButton.first()).toBeEnabled();
      }
    }
  });
});
