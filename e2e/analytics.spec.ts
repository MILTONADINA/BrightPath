import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { waitForDataLoad } from './helpers/test-data';

test.describe('Advanced Analytics & Reporting', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should access Advanced Analytics page', async ({ page }) => {
    await page.goto('/analytics/advanced', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Advanced Analytics|Upgrade|Subscription/i
    });

    // Must have either analytics content or plan gate - strict check
    const heading = page.getByRole('heading', { name: 'Advanced Analytics' });
    const planGate = page.getByText(/Upgrade|Subscription|Feature Locked|Access Restricted/i);
    
    const hasHeading = await heading.isVisible({ timeout: 15000 }).catch(() => false);
    const hasPlanGate = await planGate.isVisible({ timeout: 5000 }).catch(() => false);
    
    // One must be visible
    expect(hasHeading || hasPlanGate).toBe(true);
    
    if (hasPlanGate) {
      // Strict check - plan gate must be visible
      await expect(planGate.first()).toBeVisible({ timeout: 10000 });
    } else {
      // Strict check - analytics heading must be visible
      await expect(heading).toBeVisible({ timeout: 15000 });
      
      // If tabs exist, they must be visible
      const templatesTab = page.getByRole('tab', { name: 'Templates' });
      const hasTemplatesTab = await templatesTab.isVisible({ timeout: 5000 }).catch(() => false);
      
      if (hasTemplatesTab) {
        await expect(templatesTab).toBeVisible();
        await expect(page.getByRole('tab', { name: 'Scheduled Reports' })).toBeVisible();
        await expect(page.getByRole('tab', { name: 'Report Builder' })).toBeVisible();
      }
    }
  });
});
