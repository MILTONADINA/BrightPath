import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Staff Module Tests
 *
 * Tests for the Staff functionality:
 * - Leave Management
 * - Staff Management
 */

test.describe("Staff Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load leave management page", async ({ page }) => {
    await page.goto("/staff/leave", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /leave/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have leave heading
    await expect(page.getByRole("heading", { name: /leave/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load staff management page", async ({ page }) => {
    await page.goto("/staff/management", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /staff/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have staff heading
    await expect(page.getByRole("heading", { name: /staff/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
