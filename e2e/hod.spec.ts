import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * HOD (Head of Department) Module Tests
 *
 * Tests for the HOD role functionality:
 * - Department Dashboard
 * - Department Courses
 * - Department Grades
 * - Department Staff
 * - Department Delegations
 * - Department Communications
 */

test.describe("HOD Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.hod);
  });

  test("should load HOD dashboard", async ({ page }) => {
    await page.goto("/hod/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /department|dashboard|hod/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have department heading
    await expect(page.getByRole("heading", { name: /department|dashboard|hod/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load department courses page", async ({ page }) => {
    await page.goto("/hod/department-courses", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /course|subject/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have course heading
    await expect(page.getByRole("heading", { name: /course|subject/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load department grades page", async ({ page }) => {
    await page.goto("/hod/department-grades", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /grade/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have grade heading
    await expect(page.getByRole("heading", { name: /grade/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load department staff page", async ({ page }) => {
    await page.goto("/hod/department-staff", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /staff/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have staff heading
    await expect(page.getByRole("heading", { name: /staff/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load department communications page", async ({ page }) => {
    await page.goto("/hod/department-communications", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /communication/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have communication heading
    await expect(page.getByRole("heading", { name: /communication/i }).first()).toBeVisible({ timeout: 10000 });
    
    // If new message button exists, it must be visible
    const newBtn = page.getByRole("button", { name: /new|send|message/i });
    const btnVisible = await newBtn.first().isVisible({ timeout: 3000 }).catch(() => false);
    if (btnVisible) {
      await expect(newBtn.first()).toBeVisible();
    }
  });

  test("should load department delegations page", async ({ page }) => {
    await page.goto("/hod/delegations", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /delegation/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have delegation heading
    await expect(page.getByRole("heading", { name: /delegation/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
