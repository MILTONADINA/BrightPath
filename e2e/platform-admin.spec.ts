import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Platform Admin Module Full Coverage Tests
 */

test.describe("Platform Admin Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.platformAdmin);
  });

  test("should load platform admin index", async ({ page }) => {
    await page.goto("/platform-admin", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Platform Admin|Admin/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have platform admin heading
    await expect(page.getByRole('heading', { name: /Platform Admin|Admin/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load platform admin dashboard", async ({ page }) => {
    await page.goto("/platform-admin/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Platform Admin Dashboard|Dashboard/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have dashboard heading
    await expect(page.getByRole('heading', { name: /Platform Admin Dashboard|Dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load audit logs page", async ({ page }) => {
    await page.goto("/platform-admin/audit-logs", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Audit Logs|Audit/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have audit logs heading
    await expect(page.getByRole('heading', { name: /Audit Logs|Audit/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load deployments page", async ({ page }) => {
    await page.goto("/platform-admin/deployments", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Deployments|Deployment/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have deployments heading
    await expect(page.getByRole('heading', { name: /Deployments|Deployment/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load feature flags page", async ({ page }) => {
    await page.goto("/platform-admin/feature-flags", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Feature Flags|Feature/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have feature flags heading
    await expect(page.getByRole('heading', { name: /Feature Flags|Feature/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load plans page", async ({ page }) => {
    await page.goto("/platform-admin/plans", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Plans|Pricing/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have plans heading
    await expect(page.getByRole('heading', { name: /Plans|Pricing/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
