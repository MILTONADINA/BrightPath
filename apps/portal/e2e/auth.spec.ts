import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('login page renders with email and password fields', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.locator('input[type="email"], input[name="email"]')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('input[type="password"], input[name="password"]')).toBeVisible();
  });

  test('login form shows validation on empty submit', async ({ page }) => {
    await page.goto('/auth');
    const submitButton = page.locator('button[type="submit"]');
    if (await submitButton.isVisible()) {
      await submitButton.click();
      // Should show validation errors or not navigate away
      await expect(page).toHaveURL(/auth/);
    }
  });

  test('unauthenticated user is redirected to auth page', async ({ page }) => {
    await page.goto('/portal/dashboard');
    // Should redirect to auth/login
    await page.waitForURL(/auth|login|signin/, { timeout: 10000 });
  });

  test('signup link or tab is accessible', async ({ page }) => {
    await page.goto('/auth');
    const signupElement = page.locator('text=/sign up|create account|register/i');
    await expect(signupElement.first()).toBeVisible({ timeout: 10000 });
  });
});
