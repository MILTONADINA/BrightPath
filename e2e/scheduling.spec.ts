import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Scheduling Module Tests
 *
 * Tests for the Scheduling functionality:
 * - Schedule Creator
 * - Advanced Scheduling
 */

test.describe("Scheduling Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load schedule creator page", async ({ page }) => {
    await page.goto("/scheduling/create", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Schedule|Timetable|Create/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have schedule heading
    await expect(page.getByRole("heading", { name: /Schedule|Timetable|Create/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load advanced scheduling page", async ({ page }) => {
    await page.goto("/scheduling/advanced", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Advanced|Schedule/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have advanced scheduling heading
    await expect(page.getByRole("heading", { name: /Advanced|Schedule/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
