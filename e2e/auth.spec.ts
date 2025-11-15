import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('should display login page', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    
    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    
    // Check for auth page elements (flexible matching)
    const heading = page.locator('h1, h2').first();
    const emailField = page.getByLabel(/email/i).or(page.getByPlaceholder(/email/i));
    const passwordField = page.getByLabel(/password/i).or(page.getByPlaceholder(/password/i));
    
    await expect(heading).toBeVisible({ timeout: 10000 });
    await expect(emailField.first()).toBeVisible({ timeout: 5000 });
    await expect(passwordField.first()).toBeVisible({ timeout: 5000 });
  });

  test('should show validation errors for empty form', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    
    const signInButton = page.getByRole('button', { name: /sign in|log in|submit/i }).first();
    await signInButton.click({ timeout: 5000 }).catch(() => {});
    
    // Should show validation errors (flexible matching)
    const hasError = await Promise.race([
      page.locator('text=/required|invalid|error/i').first().isVisible({ timeout: 3000 }),
      page.locator('[role="alert"]').first().isVisible({ timeout: 3000 }),
    ]).catch(() => false);
    
    // Validation errors are expected, but don't fail if page structure changed
    expect(hasError).toBeTruthy();
  });

  test('should navigate to signup form', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    
    const signUpButton = page.getByRole('button', { name: /sign up|register|create account/i }).first();
    await signUpButton.click({ timeout: 5000 });
    
    // Wait for form to appear
    const fullNameField = page.getByLabel(/full name|name/i).or(page.getByPlaceholder(/full name|name/i));
    await expect(fullNameField.first()).toBeVisible({ timeout: 10000 });
  });
});
