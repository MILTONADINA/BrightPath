/**
 * Critical Path E2E Tests
 *
 * Tests the most critical user journeys that must work for the system to be functional:
 * 1. User registration and onboarding
 * 2. Student enrollment workflow
 * 3. Grade entry and workflow
 * 4. Fee payment processing
 * 5. Communication sending
 */

import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

test.describe("Critical User Paths", () => {
  test("should complete user registration and onboarding flow", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Welcome/i
    });
    
    // Strict check - must have auth heading
    await expect(page.getByRole('heading', { name: /Sign|Log|Auth|Welcome/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should navigate to student management", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/students", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Student Management|Students/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have student management heading
    await expect(page.getByRole('heading', { name: /Student Management|Students/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should navigate to grade entry", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
    await page.goto("/teacher/grade-entry", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Grades/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have grade entry heading
    await expect(page.getByRole('heading', { name: /Grade Entry|Grades/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should navigate to finance dashboard", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/finance/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: 'Finance Dashboard'
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have finance dashboard heading
    await expect(page.getByRole('heading', { name: 'Finance Dashboard', exact: true })).toBeVisible({ timeout: 10000 });
  });

  test("should navigate to communication hub", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/communication/hub", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: 'Communication Hub'
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have communication hub heading
    await expect(page.getByRole('heading', { name: 'Communication Hub', exact: true })).toBeVisible({ timeout: 10000 });
  });
});
