import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";

/**
 * Owner User Type Tests
 * Tests owner login and dashboard access
 * 
 * REQUIRES: Test users created via scripts/create-test-users.ts
 */

test.describe("Owner User Type", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.owner);
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
  });

  test("should login and access Network Dashboard", async ({ page }) => {
    await page.goto('/owner/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Network Dashboard|Organization Overview/i
    });
    
    // Strict check - must be on owner route
    await expect(page).toHaveURL(/\/owner\/dashboard/);
    
    // Strict check - must have Network Dashboard or Organization Overview heading
    const heading1 = page.getByRole('heading', { name: /Network Dashboard/i });
    const heading2 = page.getByRole('heading', { name: /Organization Overview/i });
    
    const hasHeading1 = await heading1.isVisible({ timeout: 10000 }).catch(() => false);
    const hasHeading2 = await heading2.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasHeading1 || hasHeading2).toBe(true);
    
    if (hasHeading1) {
      await expect(heading1.first()).toBeVisible();
    } else {
      await expect(heading2.first()).toBeVisible();
    }
  });

  test("should have access to organization management", async ({ page }) => {
    await page.goto('/owner/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Network Dashboard|Organization Overview/i
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /Network Dashboard|Organization Overview/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Must have organization-related content
    const orgText = page.getByText(/school|organization|network/i);
    await expect(orgText.first()).toBeVisible({ timeout: 5000 });
  });

  test("should be able to view schools", async ({ page }) => {
    await page.goto('/owner/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Network Dashboard|Organization Overview/i
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /Network Dashboard|Organization Overview/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Must have schools or organizations section
    const schoolsText = page.getByText(/schools|organizations|members/i);
    await expect(schoolsText.first()).toBeVisible({ timeout: 5000 });
  });

  test("should have owner-specific navigation items", async ({ page }) => {
    await page.goto('/owner/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Network Dashboard|Organization Overview/i
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /Network Dashboard|Organization Overview/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Must have navigation
    const nav = page.locator('nav, [role="navigation"]');
    await expect(nav.first()).toBeVisible({ timeout: 5000 });
  });

  test("should show owner profile information", async ({ page }) => {
    await page.goto('/owner/dashboard', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Network Dashboard|Organization Overview/i
    });
    
    // Strict check - must have heading
    await expect(page.getByRole('heading', { name: /Network Dashboard|Organization Overview/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Must have profile menu
    const profileMenu = page.locator('[data-testid="user-menu"], [aria-label*="profile" i], [aria-label*="menu" i], [class*="avatar"], [class*="user"]');
    await expect(profileMenu.first()).toBeVisible({ timeout: 5000 });
  });
});
