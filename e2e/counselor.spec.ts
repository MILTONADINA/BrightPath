import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Counselor Module Tests
 *
 * Tests for the Counselor functionality
 */

test.describe("Counselor Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load counselor dashboard", async ({ page }) => {
    await page.goto("/counselor/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /counselor|counsel/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have counselor heading
    await expect(page.getByRole("heading", { name: /counselor|counsel/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
