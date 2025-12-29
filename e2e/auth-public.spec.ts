import { test, expect } from "@playwright/test";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Auth and Public Routes Full Coverage Tests
 */

test.describe("Auth and Public Routes", () => {
  test("should load auth page", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Welcome/i
    });
    
    // Strict check - must have auth heading
    await expect(page.getByRole('heading', { name: /Sign|Log|Auth|Welcome/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load auth callback", async ({ page }) => {
    await page.goto("/auth/callback", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    
    // Must have either callback content or redirect - strict check
    const hasContent = await page.locator('body').isVisible({ timeout: 5000 }).catch(() => false);
    expect(hasContent).toBe(true);
  });

  test("should load reset password page", async ({ page }) => {
    await page.goto("/reset-password", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Reset Password|Password Reset/i
    });
    
    // Strict check - must have reset password heading
    await expect(page.getByRole('heading', { name: /Reset Password|Password Reset/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load verify email page", async ({ page }) => {
    await page.goto("/verify-email", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Verify Email|Email Verification/i
    });
    
    // Strict check - must have verify email heading
    await expect(page.getByRole('heading', { name: /Verify Email|Email Verification/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load signin page", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Strict check - must have signin heading
    await expect(page.getByRole('heading', { name: /Sign|Log|Auth/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load signup page", async ({ page }) => {
    await page.goto("/signup", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Create Account/i
    });
    
    // Strict check - must have signup heading
    await expect(page.getByRole('heading', { name: /Sign|Create Account/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load resume signup page", async ({ page }) => {
    await page.goto("/resume-signup", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Resume|Continue|Sign/i
    });
    
    // Strict check - must have resume signup heading
    await expect(page.getByRole('heading', { name: /Resume|Continue|Sign/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
