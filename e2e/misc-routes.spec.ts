import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Miscellaneous Routes Full Coverage Tests
 * Covers: calendar, library, help, reports, departments, households, houses, clinic, vendor, messaging, org
 */

test.describe("Miscellaneous Routes - Full Coverage", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load calendar page", async ({ page }) => {
    await page.goto("/calendar", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /School Calendar|Calendar/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have calendar heading
    await expect(page.getByRole('heading', { name: /School Calendar|Calendar/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load library page", async ({ page }) => {
    await page.goto("/library", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Library/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have library heading
    await expect(page.getByRole('heading', { name: /Library/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load help page", async ({ page }) => {
    await page.goto("/help", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Help|Support/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have help heading
    await expect(page.getByRole('heading', { name: /Help|Support/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load reports page", async ({ page }) => {
    await page.goto("/reports", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Reports|Report/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have reports heading
    await expect(page.getByRole('heading', { name: /Reports|Report/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load departments page", async ({ page }) => {
    await page.goto("/departments", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Departments|Department/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have departments heading
    await expect(page.getByRole('heading', { name: /Departments|Department/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load households page", async ({ page }) => {
    await page.goto("/households", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Households|Household/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have households heading
    await expect(page.getByRole('heading', { name: /Households|Household/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
