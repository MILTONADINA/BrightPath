import { test, expect } from "@playwright/test";
import { TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";

test.describe("Admin User Type", () => {
  test("should login and access Admin Dashboard", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });

    // Strict checks - form fields must be visible
    await expect(page.locator('input#email-login')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('input#password')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('button[type="submit"]')).toBeVisible({ timeout: 10000 });
    
    // Login as admin
    await page.locator('input#email-login').fill(TEST_USERS.admin.email);
    await page.locator('input#password').fill(TEST_USERS.admin.password);
    await page.locator('button[type="submit"]').click();

    // Strict check - must navigate away from auth page
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");

    // Strict check - Admin Dashboard heading must be visible
    await expect(page.getByRole('heading', { name: 'Admin Dashboard', level: 1 })).toBeVisible({ timeout: 30000 });
  });

  test("should be on correct admin route", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Login as admin
    await page.locator('input#email-login').fill(TEST_USERS.admin.email);
    await page.locator('input#password').fill(TEST_USERS.admin.password);
    await page.locator('button[type="submit"]').click();

    // Strict check - must navigate away from auth page
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    
    // Strict check - must have Admin Dashboard heading
    await expect(page.getByRole('heading', { name: 'Admin Dashboard', level: 1 })).toBeVisible({ timeout: 30000 });

    // Strict check - must be on admin/dashboard route
    await expect(page).toHaveURL(/\/admin\/dashboard/);
  });

  test("should have admin-level access", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Login as admin
    await page.locator('input#email-login').fill(TEST_USERS.admin.email);
    await page.locator('input#password').fill(TEST_USERS.admin.password);
    await page.locator('button[type="submit"]').click();

    // Strict check - must navigate away from auth page
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    
    // Strict check - must have Admin Dashboard heading
    await expect(page.getByRole('heading', { name: 'Admin Dashboard', level: 1 })).toBeVisible({ timeout: 30000 });

    // Strict check - must be on admin route
    expect(page.url()).toContain("/admin");
  });
});
