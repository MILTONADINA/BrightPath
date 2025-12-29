import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Integrations Management E2E Tests
 * Tests integration configuration and management
 * 
 * Route: /admin/integrations, /settings/integrations
 * Roles: admin, owner
 */

test.describe('Integrations Management', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access integrations page', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });
    
    // Strict check - must have integration text
    await expect(page.getByText(/Integration|Connect|API/i).first()).toBeVisible({ timeout: 30000 });
  });

  test('should display available integration options', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });
    
    // Strict check - must have integration cards
    const integrationContent = page.locator('[class*="card"], [class*="integration"]').first();
    await expect(integrationContent).toBeVisible({ timeout: 30000 });
  });

  test('should show payment gateway integrations', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });
    
    // Strict check - must have payment gateway text
    await expect(page.getByText(/m-pesa|airtel|mtn|payment/i).first()).toBeVisible({ timeout: 30000 });
  });

  test('should have configuration options for integrations', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });
    
    // Strict check - must have configure button
    const configButton = page.getByRole('button', { name: /configure|setup|connect/i });
    await expect(configButton.first()).toBeVisible({ timeout: 30000 });
  });
});

test.describe('Integrations - Owner Role', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.owner);
  });

  test('owner should access integrations', async ({ page }) => {
    await page.goto('/admin/integrations', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Integration|Connect|API/i
    });
    
    // Strict check - must have integration heading or text
    const heading1 = page.getByRole('heading', { name: /Integration/i });
    const heading2 = page.getByRole('heading', { level: 1 });
    const hasIntegrationText = page.getByText(/integration|connect|api/i);
    const hasCard = page.locator('[class*="card"]').first();
    
    const hasHeading1 = await heading1.isVisible({ timeout: 30000 }).catch(() => false);
    const hasHeading2 = await heading2.isVisible({ timeout: 10000 }).catch(() => false);
    const hasIntegrationTextVisible = await hasIntegrationText.first().isVisible({ timeout: 5000 }).catch(() => false);
    const hasCardVisible = await hasCard.isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be visible - strict check
    expect(hasHeading1 || hasHeading2 || hasIntegrationTextVisible || hasCardVisible).toBe(true);
    
    if (hasHeading1) {
      await expect(heading1.first()).toBeVisible();
    } else if (hasHeading2) {
      await expect(heading2.first()).toBeVisible();
    } else if (hasIntegrationTextVisible) {
      await expect(hasIntegrationText.first()).toBeVisible();
    } else {
      await expect(hasCard).toBeVisible();
    }
  });
});
