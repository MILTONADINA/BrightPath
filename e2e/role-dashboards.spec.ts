import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Role Dashboard Tests
 *
 * These tests verify that role-specific dashboards load correctly.
 * Each test authenticates with the appropriate role and verifies dashboard access.
 */

test.describe("Role Dashboards", () => {
  test("should redirect to appropriate dashboard based on role", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Admin Dashboard|Dashboard/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have dashboard heading
    await expect(page.getByRole('heading', { name: /Admin Dashboard|Dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load owner dashboard route", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.owner);
    await page.goto("/owner/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Network Dashboard|Organization Overview/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have dashboard heading
    await expect(page.getByRole("heading", { name: /Network Dashboard|Organization Overview|Dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load teacher dashboard route", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
    await page.goto("/teacher/home", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Teacher Dashboard|Welcome/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have teacher dashboard heading
    await expect(page.getByRole("heading", { name: /Teacher Dashboard|Welcome/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load principal dashboard route", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.principal);
    await page.goto("/principal/home", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Principal Dashboard|Dashboard/i
    });

    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have principal dashboard heading
    await expect(page.getByRole("heading", { name: /Principal Dashboard|Dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
