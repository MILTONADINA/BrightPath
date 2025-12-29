import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Owner Module Full Coverage Tests
 */

test.describe("Owner Module - Full Coverage", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.owner);
  });

  test("should load owner dashboard", async ({ page }) => {
    await page.goto("/owner/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Network Dashboard|Organization Overview/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have owner dashboard heading
    await expect(page.getByRole('heading', { name: /Network Dashboard|Organization Overview/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load owner console", async ({ page }) => {
    await page.goto("/owner/console", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Owner Console|Console/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have console heading
    await expect(page.getByRole('heading', { name: /Owner Console|Console/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load owner schools", async ({ page }) => {
    await page.goto("/owner/schools", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Schools|School Management/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have schools heading
    await expect(page.getByRole('heading', { name: /Schools|School Management/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load assign principals page", async ({ page }) => {
    await page.goto("/owner/assign-principals", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Assign Principals|Principals/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have assign principals heading
    await expect(page.getByRole('heading', { name: /Assign Principals|Principals/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load owner billing", async ({ page }) => {
    await page.goto("/owner/billing", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Billing|Subscription/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have billing heading
    await expect(page.getByRole('heading', { name: /Billing|Subscription/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load owner settings", async ({ page }) => {
    await page.goto("/owner/settings", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have settings heading
    await expect(page.getByRole('heading', { name: /Settings|Configuration/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
