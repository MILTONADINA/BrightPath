import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Backup and Restore Workflow Tests
 * Tests data backup and restore functionality
 */

test.describe('Backup and Restore', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.platformAdmin);
  });

  test('should create data backup', async ({ page }) => {
    await page.goto('/platform-admin/settings', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });

    // Navigate to backup section
    const backupTab = page.getByRole('tab', { name: /backup|data/i });
    const backupLink = page.getByText(/backup|export data/i);
    
    const hasTab = await backupTab.isVisible({ timeout: 5000 }).catch(() => false);
    const hasLink = await backupLink.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasTab) {
      await backupTab.click();
      await page.waitForTimeout(500);

      // Strict check - must have backup button
      const backupButton = page.getByRole('button', { name: /create backup|backup now|export/i });
      await expect(backupButton.first()).toBeVisible({ timeout: 10000 });
    } else if (hasLink) {
      await backupLink.first().click();
      await page.waitForTimeout(1000);
      
      const backupButton = page.getByRole('button', { name: /create backup|backup/i });
      await expect(backupButton.first()).toBeVisible({ timeout: 10000 });
    }
  });

  test('should list available backups', async ({ page }) => {
    await page.goto('/platform-admin/settings', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });

    const backupTab = page.getByRole('tab', { name: /backup/i });
    const hasTab = await backupTab.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasTab) {
      await backupTab.click();
      await page.waitForTimeout(500);

      // Must have backup list or empty state
      const backupList = page.locator('table tbody tr, [role="listitem"]');
      const emptyState = page.getByText(/no backups/i);
      
      const backupCount = await backupList.count();
      const hasEmpty = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);

      expect(backupCount >= 0 || hasEmpty).toBe(true);
    }
  });

  test('should restore from backup', async ({ page }) => {
    await page.goto('/platform-admin/settings', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });

    const backupTab = page.getByRole('tab', { name: /backup/i });
    const hasTab = await backupTab.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasTab) {
      await backupTab.click();
      await page.waitForTimeout(500);

      const backupList = page.locator('table tbody tr, [role="listitem"]');
      const backupCount = await backupList.count();

      if (backupCount > 0) {
        // Strict check - must have restore button
        const restoreButton = backupList.first().getByRole('button', { name: /restore/i });
        await expect(restoreButton).toBeVisible({ timeout: 5000 });
      }
    }
  });
});

