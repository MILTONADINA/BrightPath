import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Finance Module Full Coverage Tests
 */

test.describe("Finance Module - Full Coverage", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load finance dashboard", async ({ page }) => {
    await page.goto("/finance/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: 'Finance Dashboard'
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have finance dashboard heading
    await expect(page.getByRole('heading', { name: 'Finance Dashboard', exact: true })).toBeVisible({ timeout: 10000 });
  });

  test("should load invoices page", async ({ page }) => {
    await page.goto("/finance/invoices", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: 'Invoices'
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have invoices heading
    await expect(page.getByRole('heading', { name: 'Invoices', exact: true })).toBeVisible({ timeout: 10000 });
  });

  test("should load payments page", async ({ page }) => {
    await page.goto("/finance/payments", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Payments|Payment/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have payments heading
    await expect(page.getByRole('heading', { name: /Payments|Payment/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load payments receipts page", async ({ page }) => {
    await page.goto("/finance/payments-receipts", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Receipts|Payment Receipts/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have receipts heading
    await expect(page.getByRole('heading', { name: /Receipts|Payment Receipts/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
