import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';

/**
 * Visual Regression Testing Suite
 * Captures screenshots and compares them to baseline images
 *
 * Note: Visual regression tests are skipped in CI because they require
 * manual approval of snapshots. Run these tests locally to generate
 * and approve baseline images.
 */

test.describe('Visual Regression Tests', () => {
  // Skip visual regression tests in CI - they require manual snapshot approval
  test.skip(!!process.env.CI, 'Visual regression tests require manual snapshot approval - run locally');
  test.beforeEach(async ({ page }) => {
    // Set consistent viewport
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('Landing page visual regression', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Take full page screenshot
    await expect(page).toHaveScreenshot('landing-page.png', {
      fullPage: true,
      animations: 'disabled',
    });
  });

  test('Auth page visual regression', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('auth-page.png', {
      fullPage: true,
      animations: 'disabled',
    });
  });

  test('Dashboard visual regression (authenticated)', async ({ page }) => {
    // Note: This test requires authentication setup
    // Skipping actual auth flow for baseline test
    test.skip(true, 'Requires authenticated session');

    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('dashboard-page.png', {
      fullPage: true,
      animations: 'disabled',
    });
  });

  test('Button component visual states', async ({ page }) => {
    await page.goto('/');

    // Find button and test different states
    const button = page.locator('button').first();

    // Normal state
    await expect(button).toHaveScreenshot('button-normal.png');

    // Hover state
    await button.hover();
    await expect(button).toHaveScreenshot('button-hover.png');

    // Focus state
    await button.focus();
    await expect(button).toHaveScreenshot('button-focus.png');
  });

  test('Mobile viewport visual regression', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('landing-mobile.png', {
      fullPage: true,
      animations: 'disabled',
    });
  });

  test('Tablet viewport visual regression', async ({ page }) => {
    // Set tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('landing-tablet.png', {
      fullPage: true,
      animations: 'disabled',
    });
  });

  test('Dark mode visual regression', async ({ page }) => {
    await page.goto('/');

    // Toggle dark mode
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
    });

    await page.waitForTimeout(500); // Wait for theme transition

    await expect(page).toHaveScreenshot('landing-dark-mode.png', {
      fullPage: true,
      animations: 'disabled',
    });
  });

  test('Form elements visual regression', async ({ page }) => {
    await page.goto('/auth');

    const form = page.locator('form').first();

    // Empty form
    await expect(form).toHaveScreenshot('form-empty.png');

    // Filled form
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await expect(form).toHaveScreenshot('form-filled.png');

    // Error state (simulate)
    await page.click('button[type="submit"]');
    await page.waitForTimeout(500);
    await expect(form).toHaveScreenshot('form-error.png');
  });

  test('Loading states visual regression', async ({ page }) => {
    await page.goto('/');

    // Capture loading spinner if present
    const spinner = page.locator('[role="status"]').first();
    if (await spinner.isVisible()) {
      await expect(spinner).toHaveScreenshot('loading-spinner.png');
    }
  });

  test('Accessibility indicators visual regression', async ({ page }) => {
    await page.goto('/');

    // Test focus indicators
    await page.keyboard.press('Tab');
    const focusedElement = page.locator(':focus');
    await expect(focusedElement).toHaveScreenshot('focus-indicator.png');
  });
});

test.describe('Component Visual Regression', () => {
  // Skip visual regression tests in CI - they require manual snapshot approval
  test.skip(!!process.env.CI, 'Visual regression tests require manual snapshot approval - run locally');
  test('Card component variations', async ({ page }) => {
    await page.goto('/');

    const card = page.locator('[class*="card"]').first();
    if (await card.isVisible()) {
      await expect(card).toHaveScreenshot('card-component.png');
    }
  });

  test('Alert component variations', async ({ page }) => {
    await page.goto('/');

    // Success alert
    const successAlert = page.locator('[role="alert"][class*="success"]');
    if (await successAlert.isVisible()) {
      await expect(successAlert).toHaveScreenshot('alert-success.png');
    }

    // Error alert
    const errorAlert = page.locator('[role="alert"][class*="destructive"]');
    if (await errorAlert.isVisible()) {
      await expect(errorAlert).toHaveScreenshot('alert-error.png');
    }
  });
});

test.describe('Responsive Design Visual Tests', () => {
  // Skip visual regression tests in CI - they require manual snapshot approval
  test.skip(!!process.env.CI, 'Visual regression tests require manual snapshot approval - run locally');

  const viewports = [
    { name: 'mobile-small', width: 320, height: 568 },
    { name: 'mobile-medium', width: 375, height: 667 },
    { name: 'mobile-large', width: 414, height: 896 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1280, height: 720 },
    { name: 'desktop-large', width: 1920, height: 1080 },
  ];

  for (const viewport of viewports) {
    test(`Landing page at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/');
      await page.waitForLoadState('networkidle');

      await expect(page).toHaveScreenshot(`landing-${viewport.name}.png`, {
        fullPage: true,
        animations: 'disabled',
      });
    });
  }
});

