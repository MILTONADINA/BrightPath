import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Admin Module Full Coverage Tests
 */

test.describe("Admin Module - Full Coverage", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load admin dashboard", async ({ page }) => {
    await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Admin Dashboard|Dashboard/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have admin dashboard heading
    await expect(page.getByRole('heading', { name: /Admin Dashboard|Dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load academic structure page", async ({ page }) => {
    await page.goto("/admin/academic-structure", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: 'Academic Structure'
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have academic structure heading
    await expect(page.getByRole('heading', { name: 'Academic Structure', exact: true })).toBeVisible({ timeout: 10000 });
  });

  test("should load activities page", async ({ page }) => {
    await page.goto("/admin/activities", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /extra-curricular activities|Activities/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have activities heading
    await expect(page.getByRole('heading', { name: /extra-curricular activities|Activities/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load assets page", async ({ page }) => {
    await page.goto("/admin/assets", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Asset Management|Assets/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have assets heading
    await expect(page.getByRole('heading', { name: /Asset Management|Assets/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
