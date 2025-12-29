import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS, resetToPlanSelectionStep } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Plan Selection Step Tests
 * Tests for critical billing functionality during onboarding
 * 
 * REQUIRES: 
 * - Test users created via scripts/create-test-users.ts
 * - Specifically uses onboardingTest user who has incomplete onboarding
 */

test.describe('Plan Selection Step - Critical Billing Functionality', () => {
  test.beforeEach(async ({ page }) => {
    await resetToPlanSelectionStep(TEST_USERS.onboardingTest.email);
    await authenticateUser(page, TEST_USERS.onboardingTest);
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    await page.goto('/onboarding/school-admin', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Plans & Billing|Choose Your Plan/i
    });
  });

  test('should display available plan tiers', async ({ page }) => {
    // Strict check - must have plan selection heading
    const heading = page.getByRole('heading', { name: /plans & billing|choose your plan/i }).first();
    await expect(heading).toBeVisible({ timeout: 10000 });
    
    // Strict checks - must have at least 2 plan options
    const plan1 = page.locator('text=Free').or(page.locator('text=Trial'))
      .or(page.locator('text=Bronze'))
      .or(page.locator('text=Basic')).first();
    await expect(plan1).toBeVisible({ timeout: 5000 });
    
    const plan2 = page.locator('text=Basic').or(page.locator('text=Standard'))
      .or(page.locator('text=Silver')).first();
    await expect(plan2).toBeVisible({ timeout: 5000 });
  });
});
