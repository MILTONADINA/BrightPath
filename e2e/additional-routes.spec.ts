import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Principal Module Full Coverage Tests
 */

test.describe("Principal Module - Full Coverage", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.principal);
  });

  test("should load principal reports page", async ({ page }) => {
    await page.goto("/principal/reports", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Reports|Report/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have reports heading
    await expect(page.getByRole('heading', { name: /Reports|Report/i }).first()).toBeVisible({ timeout: 10000 });
  });
});

/**
 * Exam Module Additional Routes
 */

test.describe("Exam Module - Additional Routes", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test("should load exam publish page", async ({ page }) => {
    await page.goto("/exam/publish", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Publish|Grade|Release/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have publish heading
    await expect(page.getByRole('heading', { name: /Publish|Grade|Release/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load exams invigilation page", async ({ page }) => {
    await page.goto("/exams/invigilation", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Invigilation|Invigilator/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have invigilation heading
    await expect(page.getByRole('heading', { name: /Invigilation|Invigilator/i }).first()).toBeVisible({ timeout: 10000 });
  });
});

/**
 * Platform Plans Route
 */

test.describe("Platform Routes", () => {
  test("should load plans page", async ({ page }) => {
    await page.goto("/plans", { waitUntil: "domcontentloaded" });
    
    // Must have either plans heading or auth redirect - strict check
    const plansHeading = page.getByRole('heading', { name: /Plans|Pricing|Subscription/i });
    const hasPlans = await plansHeading.isVisible({ timeout: 10000 }).catch(() => false);
    
    if (hasPlans) {
      await expect(plansHeading.first()).toBeVisible();
    } else {
      // Must be redirected to auth
      await expect(page).toHaveURL(/\/auth/);
    }
  });
});
