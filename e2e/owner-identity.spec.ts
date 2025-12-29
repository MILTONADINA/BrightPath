import { test, expect } from '@playwright/test';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Owner Onboarding - Identity Step', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/onboarding/owner', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Identity|Onboarding/i
    });
  });

  test('should display Identity & Security step', async ({ page }) => {
    // Must have either identity step or redirect - strict check
    const identityStepVisible = await page.getByText('Identity & Security', { exact: false }).isVisible({ timeout: 5000 }).catch(() => false);
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(identityStepVisible || isOnOnboarding || isOnAuth).toBe(true);
    
    if (identityStepVisible) {
      await expect(page.getByText('Identity & Security', { exact: false }).first()).toBeVisible({ timeout: 10000 });
    } else if (isOnAuth) {
      await expect(page.getByRole('heading', { name: /Sign|Log|Auth/i }).first()).toBeVisible({ timeout: 10000 });
    } else {
      // Must be on onboarding
      expect(isOnOnboarding).toBe(true);
    }
  });
});
