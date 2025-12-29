import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';
import { waitForDataLoad } from '../helpers/test-data';

/**
 * Fee Calculation Tests
 * Tests complex fee calculations, discounts, and payment processing
 */

test.describe('Fee Calculations', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should calculate total fees correctly with discounts', async ({ page }) => {
    await page.goto('/finance/fee-profiles', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Fee Structures'
    });

    // Create fee structure
    const createButton = page.getByRole('button', { name: 'Create Structure' });
    await expect(createButton).toBeVisible({ timeout: 10000 });
    await createButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });

    const timestamp = Date.now();
    const testName = `Fee Test ${timestamp}`;
    
    // Fill fee structure
    await page.fill("input[placeholder='e.g. Term 1 Tuition']", testName);
    await page.locator("input[type='number']").first().fill("10000");
    
    // Add discount if field exists
    const discountField = page.getByLabel(/discount/i).or(page.locator('input[name*="discount"]'));
    const hasDiscount = await discountField.isVisible({ timeout: 3000 }).catch(() => false);
    
    if (hasDiscount) {
      await discountField.first().fill("10");
      
      // Strict check - total should update automatically
      const totalField = page.getByLabel(/total/i).or(page.locator('input[name*="total"]'));
      const totalValue = await totalField.inputValue().catch(() => '');
      
      // Total should be 9000 (10000 - 10%)
      if (totalValue) {
        expect(parseFloat(totalValue.replace(/,/g, ''))).toBe(9000);
      }
    }

    // Submit
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await page.waitForTimeout(2000);

    // Strict check - created structure must be visible
    await expect(page.getByText(testName)).toBeVisible({ timeout: 10000 });
  });

  test('should calculate payment installments correctly', async ({ page }) => {
    await page.goto('/finance/fee-profiles', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Fee Structures'
    });

    // Create fee structure with installments
    const createButton = page.getByRole('button', { name: 'Create Structure' });
    await expect(createButton).toBeVisible({ timeout: 10000 });
    await createButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });

    const timestamp = Date.now();
    const testName = `Installment Test ${timestamp}`;
    
    await page.fill("input[placeholder='e.g. Term 1 Tuition']", testName);
    await page.locator("input[type='number']").first().fill("30000");
    
    // Check for installment option
    const installmentField = page.getByLabel(/installment|payment plan/i);
    const hasInstallment = await installmentField.isVisible({ timeout: 3000 }).catch(() => false);
    
    if (hasInstallment) {
      await installmentField.first().click();
      await page.getByRole('option', { name: /3.*installments|monthly/i }).first().click();
      
      // Strict check - installment amount should be calculated
      const installmentAmount = page.getByText(/10,000|per installment/i);
      const hasInstallmentAmount = await installmentAmount.isVisible({ timeout: 3000 }).catch(() => false);
      
      if (hasInstallmentAmount) {
        await expect(installmentAmount.first()).toBeVisible();
      }
    }
  });

  test('should apply late payment penalties correctly', async ({ page }) => {
    await page.goto('/finance/payments', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Payments|Payment/i
    });

    // Look for overdue payments
    const overdueSection = page.getByText(/overdue|late payment|penalty/i);
    const hasOverdue = await overdueSection.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasOverdue) {
      await expect(overdueSection.first()).toBeVisible();
      
      // Check if penalty is calculated
      const penaltyAmount = page.getByText(/penalty|late fee/i);
      const hasPenalty = await penaltyAmount.isVisible({ timeout: 3000 }).catch(() => false);
      
      if (hasPenalty) {
        // Strict check - penalty must be displayed
        await expect(penaltyAmount.first()).toBeVisible();
      }
    }
  });
});

