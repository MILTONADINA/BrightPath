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

  test('invalid credentials show error message', async ({ page }) => {
    await page.goto('/auth');

    // Fill in invalid credentials
    const emailInput = page.locator('input[type="email"], input[name="email"]');
    await emailInput.waitFor({ state: 'visible', timeout: 10000 });
    await emailInput.fill('invalid-user@nonexistent.example');

    const passwordInput = page.locator('input[type="password"], input[name="password"]');
    await passwordInput.fill('TotallyWrongPassword123!');

    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();

    // Wait for the error response and verify an error message appears
    // The app should show a generic error (not revealing whether the email exists)
    const errorIndicator = page.locator(
      '[role="alert"], .MuiAlert-root, [class*="error"], [class*="Error"], text=/invalid|incorrect|failed|error/i'
    );
    await expect(errorIndicator.first()).toBeVisible({ timeout: 10000 });

    // Should remain on the auth page (not navigate away)
    await expect(page).toHaveURL(/auth/);
  });

  test('signup link or tab is accessible', async ({ page }) => {
    await page.goto('/auth');
    const signupElement = page.locator('text=/sign up|create account|register/i');
    await expect(signupElement.first()).toBeVisible({ timeout: 10000 });
  });
});
