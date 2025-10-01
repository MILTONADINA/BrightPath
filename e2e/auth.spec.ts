import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('should display login page', async ({ page }) => {
    await page.goto('/auth');
    
    await expect(page.locator('h1')).toContainText('Welcome');
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
  });

  test('should show validation errors for empty form', async ({ page }) => {
    await page.goto('/auth');
    
    await page.getByRole('button', { name: /sign in/i }).click();
    
    // Should show validation errors
    await expect(page.locator('text=required')).toBeVisible();
  });

  test('should navigate to signup form', async ({ page }) => {
    await page.goto('/auth');
    
    await page.getByRole('button', { name: /sign up/i }).click();
    
    await expect(page.getByLabel('Full Name')).toBeVisible();
  });
});
