import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Alumni Module Tests
 *
 * Tests for the Alumni functionality
 */

test.describe("Alumni Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load alumni dashboard", async ({ page }) => {
    await page.goto("/alumni/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Alumni/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have alumni heading
    await expect(page.getByRole("heading", { name: /alumni/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should display alumni statistics", async ({ page }) => {
    await page.goto("/alumni/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Alumni/i
    });
    
    // Strict check - must have alumni heading
    await expect(page.getByRole("heading", { name: /alumni/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Must have either stats cards or empty state - strict check
    const statsCards = page.locator('[class*="card"]');
    const emptyState = page.getByText(/no alumni|empty/i);
    
    const cardCount = await statsCards.count();
    const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(cardCount > 0 || hasEmptyState).toBe(true);
    
    if (cardCount > 0) {
      await expect(statsCards.first()).toBeVisible();
    } else {
      await expect(emptyState.first()).toBeVisible();
    }
  });
});
