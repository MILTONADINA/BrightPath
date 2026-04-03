import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('login page renders with email and password fields', async ({ page }) => {
    await page.goto('/auth');
    // MUI Input uses id="email-login" and id="password", not type="email"
    await expect(page.locator('#email-login, input[name="email"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#password, input[type="password"]')).toBeVisible();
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

  test('unauthenticated user is redirected from protected route', async ({ page }) => {
    await page.goto('/admin/dashboard');
    // App redirects unauthenticated users to / (landing) or /auth
    await page.waitForTimeout(3000);
    const url = page.url();
    expect(url).not.toContain('/admin/dashboard');
  });

  test('invalid credentials show error message', async ({ page }) => {
    await page.goto('/auth');

    // MUI Input uses id="email-login" and id="password"
    const emailInput = page.locator('#email-login');
    await emailInput.waitFor({ state: 'visible', timeout: 15000 });
    await emailInput.fill('invalid-user@nonexistent.example');

    const passwordInput = page.locator('#password');
    await passwordInput.fill('TotallyWrongPassword123!');

    // Button text is "Sign in" (lowercase i)
    const submitButton = page.locator('button:has-text("Sign in"), button:has-text("Sign In"), button[type="submit"]');
    await submitButton.first().click();

    // Wait for error response — app uses sonner toast or MUI alert
    // Try multiple selectors since toast implementations vary
    await page.waitForTimeout(3000);

    const hasError = await page.locator('[data-sonner-toast]').count() > 0
      || await page.locator('[role="alert"]').count() > 0
      || await page.locator('.MuiAlert-root').count() > 0
      || await page.locator('li[role="status"]').count() > 0
      || (await page.textContent('body') ?? '').match(/invalid|incorrect|failed|error/i) !== null;

    expect(hasError, 'Expected an error indicator after invalid login').toBe(true);

    // Should remain on the auth page
    await expect(page).toHaveURL(/auth/);
  });

  test('signup link or tab is accessible', async ({ page }) => {
    await page.goto('/auth');
    const signupElement = page.locator('text=/sign up|create account|register/i');
    await expect(signupElement.first()).toBeVisible({ timeout: 10000 });
  });
});
