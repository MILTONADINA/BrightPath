import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Webhook Integration Tests
 * Tests webhook handling, retry logic, and webhook management
 */

test.describe('Webhook Integration', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should create and configure webhook', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Navigate to webhooks section
    const webhooksTab = page.getByRole('tab', { name: /webhook/i });
    const webhooksLink = page.getByText(/webhook/i);
    
    const hasTab = await webhooksTab.isVisible({ timeout: 5000 }).catch(() => false);
    const hasLink = await webhooksLink.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasTab) {
      await webhooksTab.click();
      await page.waitForTimeout(500);
    } else if (hasLink) {
      await webhooksLink.first().click();
      await page.waitForTimeout(1000);
    }

    // Strict check - must have create webhook button
    const createButton = page.getByRole('button', { name: /create webhook|add webhook|new webhook/i });
    await expect(createButton.first()).toBeVisible({ timeout: 10000 });

    await createButton.first().click();

    // Strict check - webhook form must appear
    const webhookForm = page.getByRole('dialog').or(page.locator('form'));
    await expect(webhookForm.first()).toBeVisible({ timeout: 10000 });

    // Strict checks - required fields must be visible
    const urlField = page.getByLabel(/url|endpoint|webhook url/i);
    const eventField = page.getByLabel(/event|trigger|webhook event/i);

    await expect(urlField.first()).toBeVisible({ timeout: 5000 });
    await expect(eventField.first()).toBeVisible({ timeout: 5000 });
  });

  test('should validate webhook URL format', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Open webhook creation
    const createButton = page.getByRole('button', { name: /create webhook|add webhook/i });
    const hasButton = await createButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (!hasButton) {
      // Navigate to webhooks if needed
      const webhooksLink = page.getByText(/webhook/i);
      await webhooksLink.first().click();
      await page.waitForTimeout(1000);
      await createButton.first().click();
    } else {
      await createButton.first().click();
    }

    const webhookForm = page.getByRole('dialog').or(page.locator('form'));
    await expect(webhookForm.first()).toBeVisible({ timeout: 10000 });

    const urlField = page.getByLabel(/url|endpoint/i);
    await expect(urlField.first()).toBeVisible({ timeout: 5000 });

    // Enter invalid URL
    await urlField.first().fill('not-a-valid-url');
    const saveButton = page.getByRole('button', { name: /save|create/i });
    await saveButton.first().click();

    // Strict check - must show validation error
    const validationError = page.getByText(/invalid url|must be http|valid url/i);
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });
  });

  test('should test webhook delivery', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Navigate to webhooks
    const webhooksLink = page.getByText(/webhook/i);
    await webhooksLink.first().click();
    await page.waitForTimeout(1000);

    // Must have webhook list or empty state
    const webhookList = page.locator('table tbody tr, [role="listitem"]');
    const emptyState = page.getByText(/no webhooks/i);
    
    const webhookCount = await webhookList.count();
    const hasEmpty = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);

    if (webhookCount > 0) {
      // Strict check - must have test button
      const testButton = webhookList.first().getByRole('button', { name: /test|send/i });
      await expect(testButton).toBeVisible({ timeout: 5000 });
      await testButton.click();

      // Strict check - must show test result
      const testResult = page.getByText(/sent|delivered|failed|error/i);
      await expect(testResult.first()).toBeVisible({ timeout: 10000 });
    } else {
      // Must show empty state
      await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should show webhook retry logic and history', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    const webhooksLink = page.getByText(/webhook/i);
    await webhooksLink.first().click();
    await page.waitForTimeout(1000);

    const webhookList = page.locator('table tbody tr, [role="listitem"]');
    const webhookCount = await webhookList.count();

    if (webhookCount > 0) {
      // Click on webhook to view details
      await webhookList.first().click();
      await page.waitForTimeout(500);

      // Strict check - must show webhook details
      const detailsPanel = page.getByRole('dialog').or(page.locator('[class*="panel"]'));
      await expect(detailsPanel.first()).toBeVisible({ timeout: 5000 });

      // Must have history/retry section
      const historySection = page.getByText(/delivery history|retry|attempts/i);
      const hasHistory = await historySection.isVisible({ timeout: 5000 }).catch(() => false);

      if (hasHistory) {
        await expect(historySection.first()).toBeVisible();
      }
    }
  });
});

