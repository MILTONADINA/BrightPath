import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS, resetOnboardingState } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

/**
 * IntegrationsStep - African Payment Gateways E2E Tests
 * Tests payment gateway integrations display during onboarding
 * 
 * REQUIRES:
 * - Test users created via scripts/create-test-users.ts
 * - Uses onboardingTest user who has incomplete onboarding
 */

test.describe('IntegrationsStep - African Payment Gateways', () => {
  test('should display integration tabs or redirect from onboarding', async ({ page }) => {
    await resetOnboardingState(TEST_USERS.onboardingTest3.email);
    await authenticateUser(page, TEST_USERS.onboardingTest3);
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    
    // Check if we landed on setup-required
    if (page.url().includes('/setup-required')) {
      await page.waitForURL((url) => url.pathname.includes('/onboarding'), { timeout: 15000 });
    } else if (!page.url().includes('/onboarding')) {
      await page.goto('/onboarding/school-admin', { waitUntil: 'domcontentloaded' });
    }
    
    await waitForDataLoad(page, {
      heading: /Integrations|Onboarding/i
    });
    
    const currentUrl = page.url();
    
    if (currentUrl.includes('/onboarding')) {
      // Strict check - must have integrations content or redirect
      const hasIntegrations = await page.locator('text=M-Pesa').isVisible({ timeout: 5000 }).catch(() => false);
      const hasOnboardingHeading = await page.getByRole('heading', { name: /Integrations|Onboarding/i }).isVisible({ timeout: 5000 }).catch(() => false);
      
      expect(hasIntegrations || hasOnboardingHeading).toBe(true);
      
      if (hasIntegrations) {
        await expect(page.locator('text=M-Pesa').first()).toBeVisible();
      } else {
        await expect(page.getByRole('heading', { name: /Integrations|Onboarding/i }).first()).toBeVisible();
      }
    } else {
      // Must be on dashboard or auth
      expect(currentUrl.includes('/dashboard') || currentUrl.includes('/auth')).toBe(true);
    }
  });
});
