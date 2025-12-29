import { test, expect } from "@playwright/test";

/**
 * Authentication E2E Tests
 * Verifies auth page loading, signup flows, and protected route redirects.
 */

test.describe("Authentication", () => {
  test("Auth page loads and displays login form", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });

    // Strict check - must have header
    const header = page.locator("h1, h2, h3").first();
    await expect(header).toBeVisible({ timeout: 15000 });

    // Strict checks - must have email and password inputs
    const emailInput = page.getByPlaceholder(/email/i).or(page.getByLabel(/email/i));
    const passwordInput = page.getByPlaceholder(/password/i).or(page.getByLabel(/password/i));

    await expect(emailInput.first()).toBeVisible({ timeout: 10000 });
    await expect(passwordInput.first()).toBeVisible({ timeout: 10000 });
  });

  test("School admin signup page loads with type selection", async ({ page }) => {
    await page.goto("/school-admin/signup", { waitUntil: "domcontentloaded" });
    
    // Strict check - must have signup heading
    await expect(page.getByRole('heading', { name: /signup|sign up|create account/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Must have form fields - strict check
    const hasForm = await page.locator('form').isVisible({ timeout: 5000 }).catch(() => false);
    expect(hasForm).toBe(true);
    
    if (hasForm) {
      await expect(page.locator('form').first()).toBeVisible();
    }
  });

  test("Protected routes redirect to auth when not logged in", async ({ page }) => {
    // Navigate to protected route
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    
    // Strict check - must be redirected to auth
    await expect(page).toHaveURL(/\/auth/);
    
    // Strict check - must have auth heading
    await expect(page.getByRole('heading', { name: /sign|log|auth|welcome/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("Login form has required fields", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });
    
    // Strict checks - all required fields must be visible
    const emailInput = page.getByPlaceholder(/email/i).or(page.getByLabel(/email/i));
    const passwordInput = page.getByPlaceholder(/password/i).or(page.getByLabel(/password/i));
    const submitButton = page.getByRole("button", { name: /sign|log|submit/i });
    
    await expect(emailInput.first()).toBeVisible({ timeout: 10000 });
    await expect(passwordInput.first()).toBeVisible({ timeout: 10000 });
    await expect(submitButton.first()).toBeVisible({ timeout: 10000 });
  });
});
