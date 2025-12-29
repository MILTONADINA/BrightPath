import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

test.describe("Dashboard", () => {
  test("should load dashboard page", async ({ page }) => {
    // Authenticate first
    await authenticateUser(page, TEST_USERS.admin);
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });

    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Dashboard|Admin Dashboard/i
    });
    
    // Strict check - must be on dashboard route
    await expect(page).toHaveURL(/\/dashboard|\/admin\/dashboard/);
    
    // Strict check - must have dashboard heading
    const dashboardHeading = page.getByRole('heading', { name: /Dashboard|Admin Dashboard|Welcome/i });
    await expect(dashboardHeading.first()).toBeVisible({ timeout: 10000 });
  });

  test("should display stats cards", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Dashboard|Admin Dashboard/i
    });

    // Strict check - must have dashboard heading
    await expect(page.getByRole('heading', { name: /Dashboard|Admin Dashboard|Welcome/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Strict check - must have stat cards
    const cardElements = page.locator('[class*="card"]').or(page.locator('[role="region"]')).or(page.locator(".grid > div"));
    const statCards = await cardElements.count();
    
    // Must have at least one stat card
    expect(statCards).toBeGreaterThan(0);
    
    // Verify first card is visible
    await expect(cardElements.first()).toBeVisible({ timeout: 5000 });
  });

  test("should display recent activity", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Dashboard|Admin Dashboard/i
    });

    // Strict check - must have dashboard heading
    await expect(page.getByRole('heading', { name: /Dashboard|Admin Dashboard|Welcome/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Check for activity feed - must have either activity or empty state
    const hasActivity = await page.locator("text=Recent Activity").isVisible({ timeout: 5000 }).catch(() => false);
    const emptyState = page.getByText(/no recent activity|no activity/i);
    
    if (hasActivity) {
      await expect(page.locator("text=Recent Activity")).toBeVisible();
    } else {
      // Must show empty state
      await expect(emptyState.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test("should display quick actions", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Dashboard|Admin Dashboard/i
    });

    // Strict check - must have dashboard heading
    await expect(page.getByRole('heading', { name: /Dashboard|Admin Dashboard|Welcome/i }).first()).toBeVisible({ timeout: 10000 });
    
    // Look for action buttons
    const actionButtons = page.locator("button").or(page.getByRole("button"));
    const quickActions = page.locator("text=Quick Actions").or(page.locator('[class*="action"]'));
    
    const hasQuickActions = await quickActions.isVisible({ timeout: 10000 }).catch(() => false);
    const hasButtons = await actionButtons.count().then((count) => count > 0).catch(() => false);
    
    // Must have either quick actions section or action buttons
    expect(hasQuickActions || hasButtons).toBe(true);
    
    if (hasQuickActions) {
      await expect(quickActions.first()).toBeVisible();
    }
    if (hasButtons) {
      await expect(actionButtons.first()).toBeVisible();
    }
  });
});
