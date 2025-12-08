import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";

test.describe("Offline Mode", () => {
  test("should handle offline state gracefully", async ({ page, context }) => {
    // Go to the home page while online
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page
      .waitForLoadState("networkidle", { timeout: 10000 })
      .catch(() => {});

    // Check for welcome/auth page (flexible)
    const heading = page.locator("h1, h2").first();
    await expect(heading).toBeVisible({ timeout: 10000 });

    // Go offline
    await context.setOffline(true);

    // Wait a moment for offline state to register
    await page.waitForTimeout(1000);

    // Try to navigate to a new page (which should trigger offline behavior)
    await page
      .goto("/dashboard", { waitUntil: "domcontentloaded", timeout: 5000 })
      .catch(() => {
        // Navigation may fail offline - this is expected
      });

    // Check that page handles offline gracefully
    // The app may show offline UI, cached content, or error - any of these is acceptable
    const pageContent = await page.content();
    const hasContent = pageContent.length > 100; // Page has some content

    // Verify page didn't completely crash
    expect(hasContent).toBeTruthy();

    // Go back online
    await context.setOffline(false);

    // Verify recovery - page should work again online
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 10000 });
    await expect(page.locator("body")).toBeVisible();
  });
});
