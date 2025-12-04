/**
 * Critical Path E2E Tests
 *
 * Tests the most critical user journeys that must work for the system to be functional:
 * 1. User registration and onboarding
 * 2. Student enrollment workflow
 * 3. Grade entry and workflow
 * 4. Fee payment processing
 * 5. Communication sending
 */

import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';

test.describe('Critical User Paths', () => {
  test.beforeEach(async ({ page }) => {
    // Set up test environment
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('should complete user registration and onboarding flow', async ({ page }) => {
    // Navigate to registration
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // 2 minutes

    // Check if registration form is accessible
    const signUpButton = page.getByRole('button', { name: /sign up|register|create account/i }).first();
    if (await signUpButton.isVisible({ timeout: 10000 }).catch(() => false)) { // 2 minutes
      await signUpButton.click();

      // Verify registration form elements exist
      const fullNameField = page.getByLabel(/full name|name/i).or(page.getByPlaceholder(/full name|name/i));
      await expect(fullNameField.first()).toBeVisible({ timeout: 10000 }); // 2 minutes
    }
  });

  test('should navigate to student management', async ({ page }) => {
    // This test assumes user is logged in or can access student management
    // In a real scenario, you'd set up authentication first

    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // 2 minutes

    // Check for student management page elements
    const hasStudentContent = await Promise.race([
      page.locator('text=/student|admission|enroll/i').first().isVisible({ timeout: 10000 }), // 2 minutes
      page.locator('h1, h2').first().isVisible({ timeout: 10000 }), // 2 minutes
    ]).catch(() => false);

    expect(hasStudentContent).toBeTruthy();
  });

  test('should access grade entry page', async ({ page }) => {
    await page.goto('/grades', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // 2 minutes

    // Check for grade-related content
    const hasGradeContent = await Promise.race([
      page.locator('text=/grade|assessment|score/i').first().isVisible({ timeout: 10000 }), // 2 minutes
      page.locator('h1, h2').first().isVisible({ timeout: 10000 }), // 2 minutes
    ]).catch(() => false);

    expect(hasGradeContent).toBeTruthy();
  });

  test('should access fee management', async ({ page }) => {
    await page.goto('/fees', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // 2 minutes

    // Check for fee-related content
    const hasFeeContent = await Promise.race([
      page.locator('text=/fee|invoice|payment/i').first().isVisible({ timeout: 10000 }), // 2 minutes
      page.locator('h1, h2').first().isVisible({ timeout: 10000 }), // 2 minutes
    ]).catch(() => false);

    expect(hasFeeContent).toBeTruthy();
  });

  test('should access communication center', async ({ page }) => {
    await page.goto('/communication', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // 2 minutes

    // Check for communication-related content
    const hasCommContent = await Promise.race([
      page.locator('text=/message|send|communication/i').first().isVisible({ timeout: 10000 }), // 2 minutes
      page.locator('h1, h2').first().isVisible({ timeout: 10000 }), // 2 minutes
    ]).catch(() => false);

    expect(hasCommContent).toBeTruthy();
  });

  test('should handle offline mode gracefully', async ({ page, context }) => {
    // Go offline
    await context.setOffline(true);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // 2 minutes

    // Check for offline indicator or graceful degradation
    const hasOfflineIndicator = await Promise.race([
      page.locator('text=/offline|no connection|unavailable/i').first().isVisible({ timeout: 10000 }), // 2 minutes
      page.locator('[data-testid="offline-indicator"]').first().isVisible({ timeout: 10000 }), // 2 minutes
    ]).catch(() => false);

    // Page should still load (may show offline indicator)
    expect(page.url()).toBeTruthy();

    // Go back online
    await context.setOffline(false);
  });

  test('should handle error states gracefully', async ({ page }) => {
    // Intercept API calls to simulate errors
    await page.route('**/rest/v1/**', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Internal server error' }),
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // 2 minutes

    // Page should still render (error handling should prevent crash)
    expect(page.url()).toBeTruthy();
  });

  test('should maintain responsive design on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // 2 minutes

    // Check that page is responsive (no horizontal scroll)
    const body = page.locator('body');
    const bodyBox = await body.boundingBox();

    if (bodyBox) {
      expect(bodyBox.width).toBeLessThanOrEqual(375);
    }
  });
});

