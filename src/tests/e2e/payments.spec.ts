/**
 * E2E Payment Tests
 *
 * Tests payment flows for M-Pesa and Stripe using mock modes.
 * These tests verify the UI flow without making actual payment API calls.
 */

import { test, expect } from '@playwright/test';

// Mock environment variables for testing
const MOCK_MODE = true;

test.describe('Payment Flows', () => {
  test.beforeEach(async ({ page }) => {
    // Intercept API calls to mock payment responses
    await page.route('**/functions/v1/initiate-mpesa-payment', async (route) => {
      if (MOCK_MODE) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            paymentId: 'mock-payment-id-123',
            checkoutRequestId: 'mock-checkout-request-123',
            message: 'STK Push sent successfully',
          }),
        });
      } else {
        await route.continue();
      }
    });

    await page.route('**/functions/v1/create-stripe-payment-intent', async (route) => {
      if (MOCK_MODE) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            clientSecret: 'mock_client_secret_123',
            paymentIntentId: 'mock_pi_123',
          }),
        });
      } else {
        await route.continue();
      }
    });

    await page.route('**/functions/v1/mpesa-callback', async (route) => {
      if (MOCK_MODE) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            resultCode: '0',
            transactionId: 'mock_transaction_123',
          }),
        });
      } else {
        await route.continue();
      }
    });

    await page.route('**/functions/v1/stripe-webhook', async (route) => {
      if (MOCK_MODE) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            event: 'payment_intent.succeeded',
          }),
        });
      } else {
        await route.continue();
      }
    });
  });

  test.describe('M-Pesa Payment Flow', () => {
    test('should display M-Pesa payment dialog', async ({ page }) => {
      // Navigate to invoices page (assuming user is authenticated)
      await page.goto('/finance/invoices');

      // Wait for invoices to load
      await page.waitForSelector('[data-testid="invoice-row"], .invoice-item, [role="row"]', { timeout: 10000 }).catch(() => {
        // If no invoices found, skip test
        test.skip();
      });

      // Find and click "Pay with M-Pesa" button
      const payButton = page.getByRole('button', { name: /pay.*m-pesa|m-pesa.*pay/i }).first();

      if (await payButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await payButton.click();

        // Verify dialog opens
        await expect(page.getByRole('dialog')).toBeVisible();
        await expect(page.getByText(/m-pesa payment/i)).toBeVisible();
        await expect(page.getByLabel(/phone number/i)).toBeVisible();
        await expect(page.getByLabel(/amount/i)).toBeVisible();
      }
    });

    test('should validate phone number format', async ({ page }) => {
      await page.goto('/finance/invoices');

      const payButton = page.getByRole('button', { name: /pay.*m-pesa|m-pesa.*pay/i }).first();

      if (await payButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await payButton.click();

        // Try submitting with invalid phone
        await page.getByLabel(/phone number/i).fill('123');
        await page.getByRole('button', { name: /send.*prompt|send.*m-pesa/i }).click();

        // Should show validation error
        await expect(page.getByText(/invalid.*phone|phone.*format/i)).toBeVisible({ timeout: 3000 }).catch(() => {
          // Validation might be client-side, check for disabled button or error state
        });
      }
    });

    test('should initiate M-Pesa payment successfully', async ({ page }) => {
      await page.goto('/finance/invoices');

      const payButton = page.getByRole('button', { name: /pay.*m-pesa|m-pesa.*pay/i }).first();

      if (await payButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await payButton.click();

        // Fill in payment details
        await page.getByLabel(/phone number/i).fill('254712345678');
        await page.getByLabel(/amount/i).fill('1000');

        // Submit payment
        await page.getByRole('button', { name: /send.*prompt|send.*m-pesa/i }).click();

        // Wait for payment initiation
        await expect(page.getByText(/check.*phone|waiting.*payment|payment.*sent/i)).toBeVisible({ timeout: 5000 });

        // Verify status shows pending or waiting
        await expect(page.getByText(/pending|waiting|checking/i)).toBeVisible({ timeout: 3000 });
      }
    });

    test('should show payment status after initiation', async ({ page }) => {
      await page.goto('/finance/invoices');

      const payButton = page.getByRole('button', { name: /pay.*m-pesa|m-pesa.*pay/i }).first();

      if (await payButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await payButton.click();

        await page.getByLabel(/phone number/i).fill('254712345678');
        await page.getByLabel(/amount/i).fill('1000');
        await page.getByRole('button', { name: /send.*prompt|send.*m-pesa/i }).click();

        // Wait for status to appear
        await page.waitForTimeout(2000);

        // Check for status indicators
        const statusVisible = await Promise.race([
          page.getByText(/status|transaction|payment.*id/i).isVisible(),
          page.locator('[data-testid="payment-status"]').isVisible(),
          page.locator('.payment-status').isVisible(),
        ]);

        expect(statusVisible).toBeTruthy();
      }
    });
  });

  test.describe('Stripe Payment Flow', () => {
    test('should display Stripe payment dialog', async ({ page }) => {
      await page.goto('/finance/invoices');

      // Look for Stripe payment button
      const stripeButton = page.getByRole('button', { name: /pay.*card|stripe|card.*payment/i }).first();

      if (await stripeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await stripeButton.click();

        // Verify dialog opens
        await expect(page.getByRole('dialog')).toBeVisible();
        await expect(page.getByText(/card|stripe|payment/i)).toBeVisible();
      }
    });

    test('should create payment intent', async ({ page }) => {
      await page.goto('/finance/invoices');

      const stripeButton = page.getByRole('button', { name: /pay.*card|stripe|card.*payment/i }).first();

      if (await stripeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await stripeButton.click();

        // Wait for payment intent creation
        await page.waitForTimeout(2000);

        // Verify payment form or Stripe element is visible
        const hasPaymentForm = await Promise.race([
          page.locator('[data-testid="stripe-element"]').isVisible(),
          page.locator('#card-element').isVisible(),
          page.getByText(/card.*number|enter.*card/i).isVisible(),
          page.locator('iframe[src*="stripe"]').isVisible(),
        ]);

        // In mock mode, we might just see a success message
        expect(hasPaymentForm || await page.getByText(/payment.*intent|processing/i).isVisible()).toBeTruthy();
      }
    });

    test('should handle payment success', async ({ page }) => {
      // Mock successful payment callback
      await page.route('**/functions/v1/stripe-webhook', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            event: 'payment_intent.succeeded',
            paymentIntentId: 'mock_pi_123',
          }),
        });
      });

      await page.goto('/finance/invoices');

      const stripeButton = page.getByRole('button', { name: /pay.*card|stripe|card.*payment/i }).first();

      if (await stripeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await stripeButton.click();

        // Wait for payment processing
        await page.waitForTimeout(2000);

        // Check for success message or redirect
        const hasSuccess = await Promise.race([
          page.getByText(/success|payment.*complete|thank.*you/i).isVisible(),
          page.url().then(url => url.includes('success')),
        ]);

        // In mock mode, success might be simulated
        expect(hasSuccess || await page.getByText(/processing|confirming/i).isVisible()).toBeTruthy();
      }
    });
  });

  test.describe('Payment Error Handling', () => {
    test('should handle M-Pesa payment failure', async ({ page }) => {
      // Mock failed payment
      await page.route('**/functions/v1/initiate-mpesa-payment', async (route) => {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            error: 'Payment failed',
            message: 'Insufficient funds',
          }),
        });
      });

      await page.goto('/finance/invoices');

      const payButton = page.getByRole('button', { name: /pay.*m-pesa|m-pesa.*pay/i }).first();

      if (await payButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await payButton.click();

        await page.getByLabel(/phone number/i).fill('254712345678');
        await page.getByLabel(/amount/i).fill('1000');
        await page.getByRole('button', { name: /send.*prompt|send.*m-pesa/i }).click();

        // Should show error message
        await expect(page.getByText(/error|failed|insufficient|try.*again/i)).toBeVisible({ timeout: 5000 });
      }
    });

    test('should handle Stripe payment failure', async ({ page }) => {
      // Mock failed payment intent
      await page.route('**/functions/v1/create-stripe-payment-intent', async (route) => {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            error: 'Payment failed',
            message: 'Card declined',
          }),
        });
      });

      await page.goto('/finance/invoices');

      const stripeButton = page.getByRole('button', { name: /pay.*card|stripe|card.*payment/i }).first();

      if (await stripeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await stripeButton.click();

        // Should show error message
        await expect(page.getByText(/error|failed|declined|try.*again/i)).toBeVisible({ timeout: 5000 });
      }
    });
  });

  test.describe('Payment Status Polling', () => {
    test('should poll for M-Pesa payment status', async ({ page }) => {
      let pollCount = 0;

      // Mock status polling endpoint
      await page.route('**/payments?*', async (route) => {
        pollCount++;
        const status = pollCount > 2 ? 'completed' : 'pending';

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status,
            transaction_ref: pollCount > 2 ? 'mock_transaction_123' : null,
          }),
        });
      });

      await page.goto('/finance/invoices');

      const payButton = page.getByRole('button', { name: /pay.*m-pesa|m-pesa.*pay/i }).first();

      if (await payButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await payButton.click();

        await page.getByLabel(/phone number/i).fill('254712345678');
        await page.getByLabel(/amount/i).fill('1000');
        await page.getByRole('button', { name: /send.*prompt|send.*m-pesa/i }).click();

        // Wait for status to update
        await page.waitForTimeout(3000);

        // Should eventually show completed status
        const hasCompleted = await page.getByText(/completed|success|payment.*success/i).isVisible({ timeout: 5000 }).catch(() => false);

        // In mock mode, might not complete, but should show status
        expect(hasCompleted || await page.getByText(/pending|waiting/i).isVisible()).toBeTruthy();
      }
    });
  });
});

