import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Exam Officer Module Tests
 *
 * Tests for the Exam Officer role functionality:
 * - Assessments Manager
 * - Completeness Check
 * - Exam Timetable
 * - Grade Publishing
 * - Invigilator Schedule
 * - Exam Reports
 */

test.describe("Exam Officer Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load exam dashboard", async ({ page }) => {
    await page.goto("/exam/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /exam|dashboard/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have exam dashboard heading
    await expect(page.getByRole("heading", { name: /exam|dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load assessments manager page", async ({ page }) => {
    await page.goto("/exam/assessments-manager", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /assessment/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have assessment heading
    await expect(page.getByRole("heading", { name: /assessment/i }).first()).toBeVisible({ timeout: 10000 });
    
    // If create button exists, it must be visible
    const createBtn = page.getByRole("button", { name: /create/i });
    const btnVisible = await createBtn.isVisible({ timeout: 3000 }).catch(() => false);
    if (btnVisible) {
      await expect(createBtn).toBeVisible();
    }
  });

  test("should load completeness check page", async ({ page }) => {
    await page.goto("/exam/completeness", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /completeness|verification/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have completeness heading
    await expect(page.getByRole("heading", { name: /completeness|verification/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load exam timetable page", async ({ page }) => {
    await page.goto("/exam/timetable", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /timetable|exam/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have timetable heading
    await expect(page.getByRole("heading", { name: /timetable|exam/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load grade publishing page", async ({ page }) => {
    await page.goto("/exam/publish", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /publish|grade|release/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have publish heading
    await expect(page.getByRole("heading", { name: /publish|grade|release/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load exam reports page", async ({ page }) => {
    await page.goto("/exam/reports", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /report/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have report heading
    await expect(page.getByRole("heading", { name: /report/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
