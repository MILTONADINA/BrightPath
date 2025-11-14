import { test as base, expect } from '@playwright/test';
import path from 'path';

export const test = base.extend({
  context: async ({ context }, use) => {
    // Dismiss any dialogs that appear
    context.on('dialog', dialog => dialog.dismiss());
    await use(context);
  },
  page: async ({ page }, use) => {
    // Dismiss any dialogs that appear
    page.on('dialog', dialog => dialog.dismiss());
    await use(page);
  },
});

export { expect };

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display login page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
  });

  test('should show validation errors for invalid credentials', async ({ page }) => {
    await page.getByLabel(/email/i).fill('invalid@email.com');
    await page.getByLabel(/password/i).fill('short');
    await page.getByRole('button', { name: /sign in/i }).click();
    
    await expect(page.getByText(/invalid credentials/i)).toBeVisible({ timeout: 5000 });
  });

  test('should navigate to signup page', async ({ page }) => {
    await page.getByRole('link', { name: /sign up/i }).click();
    await expect(page.getByRole('heading', { name: /create account/i })).toBeVisible();
  });

  test('should validate signup form', async ({ page }) => {
    await page.getByRole('link', { name: /sign up/i }).click();
    await page.getByRole('button', { name: /create account/i }).click();
    
    // Should show validation errors
    await expect(page.getByText(/required/i).first()).toBeVisible();
  });

  test('should handle MFA setup flow', async ({ page }) => {
    // This test requires authenticated user
    // Implementation depends on your auth setup
  });

  test('should handle password reset', async ({ page }) => {
    await page.getByRole('link', { name: /forgot password/i }).click();
    await expect(page.getByRole('heading', { name: /reset password/i })).toBeVisible();
    
    await page.getByLabel(/email/i).fill('test@example.com');
    await page.getByRole('button', { name: /send reset link/i }).click();
    
    await expect(page.getByText(/check your email/i)).toBeVisible({ timeout: 5000 });
  });

  test('should handle session timeout', async ({ page }) => {
    // Test session management
    // This requires authenticated session
  });
});
