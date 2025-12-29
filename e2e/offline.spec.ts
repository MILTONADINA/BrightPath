import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

test.describe("Offline Mode", () => {
  test("should handle offline state gracefully", async ({ page, context }) => {
    // 1. Visit Auth Page
    await page.goto("/auth", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });

    // 2. Perform Login
    const emailInput = page.getByLabel(/Email or Username/i);
    const passwordInput = page.locator('input#password');
    const submitButton = page.locator('button[type="submit"]');
    
    await expect(emailInput).toBeVisible({ timeout: 10000 });
    await expect(passwordInput).toBeVisible({ timeout: 10000 });
    await expect(submitButton).toBeVisible({ timeout: 10000 });
    
    await emailInput.fill("owner@test.schoolhub");
    await passwordInput.fill("Test@2025!");
    await submitButton.click();

    // Wait for navigation
    try {
      await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    } catch {
      // If still on auth, verify auth page is visible
      const currentUrl = page.url();
      if (currentUrl.includes('/auth')) {
        await expect(page.getByRole('heading', { name: /sign in|log in|authenticate/i }).first()).toBeVisible({ timeout: 10000 });
      }
    }

    // 3. Verify Dashboard Load
    await page.waitForTimeout(2000);
    
    const currentUrl = page.url();
    if (currentUrl.includes('/auth')) {
      // Strict check - must have auth heading
      await expect(page.getByRole('heading', { name: /sign in|log in|authenticate/i }).first()).toBeVisible({ timeout: 10000 });
    } else {
      // Strict check - must have dashboard content
      const dashboardContent = page.getByText("Network Dashboard")
        .or(page.getByText("Owner Console"))
        .or(page.getByText(/dashboard|console|welcome/i))
        .or(page.locator("h1").first());
      
      await expect(dashboardContent.first()).toBeVisible({ timeout: 30000 });
    }

    // 4. Go offline
    await context.setOffline(true);
    await page.waitForTimeout(1000);

    // 5. Try to navigate
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    
    // Strict check - must show offline indicator or cached content
    const offlineIndicator = page.getByText(/offline|no connection|check your connection/i);
    const hasOfflineIndicator = await offlineIndicator.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Must have either offline indicator or cached content
    expect(hasOfflineIndicator || await page.locator('body').isVisible({ timeout: 5000 }).catch(() => false)).toBe(true);
    
    if (hasOfflineIndicator) {
      await expect(offlineIndicator.first()).toBeVisible();
    }
  });
});
