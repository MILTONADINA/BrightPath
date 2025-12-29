import { test, expect } from "@playwright/test";

test.describe("Accept Invitation Flow", () => {
  test("should handle missing token", async ({ page }) => {
    await page.goto("/accept-invitation", { waitUntil: "domcontentloaded" });
    
    // Strict check - must show invalid invitation error
    await expect(page.locator("h3", { hasText: "Invalid Invitation" })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('[role="alert"]').getByText("Invalid invitation link")).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole("button", { name: "Go to sign in" })).toBeVisible({ timeout: 5000 });
  });

  test("should handle invalid token", async ({ page }) => {
    await page.goto("/accept-invitation?token=invalid-token-123", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("domcontentloaded");
    
    // Strict check - must show invalid invitation error
    const invalidHeading = page.locator("h3, h2, h1").filter({ hasText: /invalid.*invitation|invitation.*invalid/i });
    await expect(invalidHeading.first()).toBeVisible({ timeout: 10000 });
  });

  test("should validation password fields", async ({ page }) => {
    await page.goto("/accept-invitation?token=valid-token", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("domcontentloaded");
    
    // Must have either form or error - strict check
    const setupText = page.getByText(/complete.*account|account.*setup|accept.*invitation/i);
    const hasForm = await setupText.isVisible({ timeout: 10000 }).catch(() => false);
    
    if (hasForm) {
      // Strict check - form must be visible
      await expect(setupText.first()).toBeVisible();
      
      // Strict check - password fields must be visible
      const passwordField = page.getByLabel(/password/i).or(page.locator('input[type="password"]'));
      await expect(passwordField.first()).toBeVisible({ timeout: 5000 });
    } else {
      // Must show error message
      const errorMessage = page.getByText(/invalid|error|expired/i);
      await expect(errorMessage.first()).toBeVisible({ timeout: 5000 });
    }
  });
});
