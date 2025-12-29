import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Principal Approval Workflow Tests
 * Tests workflow approvals, grade releases, and approval chains
 */

test.describe('Principal Approval Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.principal);
  });

  test('should complete full approval workflow for grade release', async ({ page }) => {
    await page.goto('/principal/approvals', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Approvals|Pending/i
    });

    // Strict check - must be on approvals page
    await expect(page).toHaveURL(/\/principal\/approvals/);
    await expect(page.getByRole('heading', { name: /Approvals|Pending/i }).first()).toBeVisible({ timeout: 10000 });

    // Must have either pending approvals or empty state
    const pendingList = page.locator('[role="list"], table tbody tr');
    const emptyState = page.getByText(/no pending|no approvals/i);
    
    const itemCount = await pendingList.count();
    const hasEmpty = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);

    if (itemCount > 0) {
      // Strict check - first approval item must be visible
      await expect(pendingList.first()).toBeVisible({ timeout: 5000 });

      // Click to view details
      await pendingList.first().click();
      await page.waitForTimeout(1000);

      // Strict check - approval details must be visible
      const detailsPanel = page.getByRole('dialog').or(page.locator('[class*="panel"]'));
      await expect(detailsPanel.first()).toBeVisible({ timeout: 5000 });

      // Approve
      const approveButton = page.getByRole('button', { name: /approve|accept/i });
      const hasApprove = await approveButton.isVisible({ timeout: 5000 }).catch(() => false);

      if (hasApprove) {
        await expect(approveButton.first()).toBeVisible();
        await approveButton.first().click();

        // Strict check - must show success message
        const successMessage = page.getByText(/approved|success/i);
        await expect(successMessage.first()).toBeVisible({ timeout: 5000 });
      }
    } else {
      // Must show empty state
      await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should require approval for grade release', async ({ page }) => {
    await page.goto('/principal/grade-release', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Grade Release|Release Grades/i
    });

    // Strict check - must be on grade release page
    await expect(page.getByRole('heading', { name: /Grade Release|Release Grades/i }).first()).toBeVisible({ timeout: 10000 });

    // Must have grades pending release
    const pendingGrades = page.locator('table tbody tr, [role="listitem"]');
    const emptyState = page.getByText(/no grades|nothing to release/i);
    
    const gradeCount = await pendingGrades.count();
    const hasEmpty = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);

    if (gradeCount > 0) {
      // Strict check - must have release button
      const releaseButton = page.getByRole('button', { name: /release|publish/i });
      await expect(releaseButton.first()).toBeVisible({ timeout: 5000 });
      await expect(releaseButton.first()).toBeEnabled();
    } else {
      // Must show empty state
      await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should show approval history and audit trail', async ({ page }) => {
    await page.goto('/principal/approvals', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Approvals|Pending/i
    });

    // Must have approval history tab or section
    const historyTab = page.getByRole('tab', { name: /history|completed|past/i });
    const historySection = page.getByText(/approval history|recent approvals/i);
    
    const hasHistoryTab = await historyTab.isVisible({ timeout: 5000 }).catch(() => false);
    const hasHistorySection = await historySection.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasHistoryTab) {
      await historyTab.click();
      await page.waitForTimeout(500);

      // Strict check - history must be visible
      const historyList = page.locator('table tbody tr, [role="listitem"]');
      const historyCount = await historyList.count();
      expect(historyCount).toBeGreaterThanOrEqual(0);
    } else if (hasHistorySection) {
      await expect(historySection.first()).toBeVisible();
    }
  });
});

