import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Principal Module Tests
 *
 * Tests for the Principal role functionality:
 * - Approvals
 * - Grade Release
 * - Broadcast (already has tests but adding here for completeness)
 * - HOD Audit Tool
 */

test.describe("Principal Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.principal);
  });

  test("should load principal approvals page", async ({ page }) => {
    await page.goto("/principal/approvals", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /approval|pending/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have approval heading
    await expect(page.getByRole("heading", { name: /approval|pending/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load grade release page", async ({ page }) => {
    await page.goto("/principal/grade-release", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /grade|release/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have grade release heading
    await expect(page.getByRole("heading", { name: /grade|release/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load HOD audit tool page", async ({ page }) => {
    await page.goto("/principal/hod-audit", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /hod|audit|department/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have HOD audit heading
    await expect(page.getByRole("heading", { name: /hod|audit|department/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load broadcast center page", async ({ page }) => {
    await page.goto("/principal/broadcast", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /broadcast|announcement/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have broadcast heading
    await expect(page.getByRole("heading", { name: /broadcast|announcement/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
