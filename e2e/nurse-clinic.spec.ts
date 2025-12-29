import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Nurse/Clinic Module Tests
 *
 * Tests for the Nurse role functionality:
 * - Nurse Dashboard
 * - Clinic Visits
 * - Medical Records
 */

test.describe("Nurse/Clinic Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load nurse dashboard", async ({ page }) => {
    await page.goto("/nurse/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /nurse|clinic|dashboard/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have nurse dashboard heading
    await expect(page.getByRole("heading", { name: /nurse|clinic|dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load clinic visits page", async ({ page }) => {
    await page.goto("/nurse/clinic-visits", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /visit|clinic/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have clinic visits heading
    await expect(page.getByRole("heading", { name: /visit|clinic/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load medical records page", async ({ page }) => {
    await page.goto("/nurse/medical-records", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /medical|record/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have medical records heading
    await expect(page.getByRole("heading", { name: /medical|record/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
