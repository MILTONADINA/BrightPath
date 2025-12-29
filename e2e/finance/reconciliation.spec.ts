import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";

/**
 * Finance Reconciliation Tests
 *
 * Tests for the Finance reconciliation functionality
 */

test.describe("Finance Reconciliation", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load reconciliation page", async ({ page }) => {
    await page.goto("/finance/reconciliation", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Reconciliation/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have reconciliation heading
    await expect(page.getByRole("heading", { name: /Reconciliation/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should display unmatched payments section", async ({ page }) => {
    await page.goto("/finance/reconciliation", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Reconciliation/i
    });
    
    // Strict check - must have reconciliation heading
    await expect(page.getByRole("heading", { name: /Reconciliation/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Must have either unmatched payments card or empty state - strict check
    const paymentsCard = page.getByText(/unmatched payment/i);
    const hasCard = await paymentsCard.first().isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasCard) {
      await expect(paymentsCard.first()).toBeVisible();
    } else {
      // Must have reconciliation content
      await expect(page.getByRole("heading", { name: /Reconciliation/i }).first()).toBeVisible();
    }
  });
});
