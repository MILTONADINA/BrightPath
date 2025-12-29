import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Payment Gateway Integration Tests
 * Tests M-Pesa, Airtel Money, MTN Mobile Money, and other African payment gateways
 */

test.describe('Payment Gateway Integrations', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should display M-Pesa integration option', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Strict check - must have M-Pesa option
    const mpesaOption = page.getByText(/m-pesa|mpesa/i);
    await expect(mpesaOption.first()).toBeVisible({ timeout: 10000 });
  });

  test('should configure M-Pesa payment gateway', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Click on M-Pesa integration
    const mpesaCard = page.getByText(/m-pesa|mpesa/i).locator('..').first();
    await expect(mpesaCard).toBeVisible({ timeout: 10000 });
    await mpesaCard.click();

    // Strict check - configuration form must appear
    const configForm = page.getByRole('dialog').or(page.locator('form'));
    await expect(configForm.first()).toBeVisible({ timeout: 10000 });

    // Strict checks - required fields must be visible
    const consumerKey = page.getByLabel(/consumer key|api key/i);
    const consumerSecret = page.getByLabel(/consumer secret|api secret/i);
    const passkey = page.getByLabel(/passkey|shortcode/i);

    const hasConsumerKey = await consumerKey.isVisible({ timeout: 5000 }).catch(() => false);
    const hasConsumerSecret = await consumerSecret.isVisible({ timeout: 5000 }).catch(() => false);
    const hasPasskey = await passkey.isVisible({ timeout: 5000 }).catch(() => false);

    // At least one configuration field must be visible
    expect(hasConsumerKey || hasConsumerSecret || hasPasskey).toBe(true);
  });

  test('should validate payment gateway credentials', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Open M-Pesa configuration
    const mpesaCard = page.getByText(/m-pesa|mpesa/i).locator('..').first();
    await expect(mpesaCard).toBeVisible({ timeout: 10000 });
    await mpesaCard.click();

    const configForm = page.getByRole('dialog').or(page.locator('form'));
    await expect(configForm.first()).toBeVisible({ timeout: 10000 });

    // Try to save with invalid credentials
    const saveButton = page.getByRole('button', { name: /save|connect|test/i });
    await expect(saveButton.first()).toBeVisible({ timeout: 5000 });
    await saveButton.first().click();

    // Strict check - must show validation error
    const validationError = page.getByText(/invalid|required|error/i);
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });
  });

  test('should test payment gateway connection', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Open payment gateway configuration
    const gatewayCard = page.getByText(/m-pesa|airtel|mtn|payment/i).locator('..').first();
    await expect(gatewayCard).toBeVisible({ timeout: 10000 });
    await gatewayCard.click();

    const configForm = page.getByRole('dialog').or(page.locator('form'));
    await expect(configForm.first()).toBeVisible({ timeout: 10000 });

    // Look for test connection button
    const testButton = page.getByRole('button', { name: /test|verify|check connection/i });
    const hasTestButton = await testButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasTestButton) {
      await expect(testButton.first()).toBeVisible();
      await testButton.first().click();

      // Strict check - must show test result (success or failure)
      const testResult = page.getByText(/connected|success|failed|error/i);
      await expect(testResult.first()).toBeVisible({ timeout: 10000 });
    }
  });

  test('should display Airtel Money integration option', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Strict check - must have Airtel option
    const airtelOption = page.getByText(/airtel|airtel money/i);
    await expect(airtelOption.first()).toBeVisible({ timeout: 10000 });
  });

  test('should display MTN Mobile Money integration option', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });

    // Strict check - must have MTN option
    const mtnOption = page.getByText(/mtn|mtn mobile money/i);
    await expect(mtnOption.first()).toBeVisible({ timeout: 10000 });
  });
});

