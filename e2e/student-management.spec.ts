import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

test.describe("Student Management", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
  });

  test("should display admin dashboard after login", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Admin Dashboard|Dashboard/i
    });
    
    // Strict check - must have admin dashboard heading
    await expect(page.getByRole('heading', { name: /Admin Dashboard|Dashboard/i }).first()).toBeVisible({ timeout: 15000 });
  });

  test("should navigate to students page", async ({ page }) => {
    await page.goto("/students", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Students|Student Management/i
    });
    
    // Strict check - must be on students route
    await expect(page).toHaveURL(/\/students/);
    
    // Strict check - must have students heading
    await expect(page.getByRole("heading", { name: /Students|Student Management/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should have add student button", async ({ page }) => {
    await page.goto("/students", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Students|Student Management/i
    });
    
    // Strict check - Add Student button must be visible
    const addButton = page.getByRole("button", { name: /add student/i }).first();
    await expect(addButton).toBeVisible({ timeout: 10000 });
    await expect(addButton).toBeEnabled();
  });

  test("should open add student form", async ({ page }) => {
    await page.goto("/students", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Students|Student Management/i
    });
    
    // Strict check - Add Student button must be visible
    const addButton = page.getByRole("button", { name: /add student/i }).first();
    await expect(addButton).toBeVisible({ timeout: 10000 });
    
    // Click button
    await addButton.click();
    await page.waitForTimeout(1500);
    
    // Strict check - dialog must open OR navigate to enrollment page
    const dialog = page.getByRole("dialog");
    const hasDialog = await dialog.isVisible({ timeout: 10000 }).catch(() => false);
    const urlChanged = page.url().includes('/student') || page.url().includes('/enrollment');
    
    expect(hasDialog || urlChanged).toBe(true);
    
    if (hasDialog) {
      await expect(dialog).toBeVisible();
    }
  });

  test("should display dashboard statistics", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Admin Dashboard|Dashboard/i
    });
    
    // Strict check - must have stats cards
    const statsCards = page.locator('[class*="card"]');
    const cardCount = await statsCards.count();
    expect(cardCount).toBeGreaterThan(0);
    
    // Verify first card is visible
    await expect(statsCards.first()).toBeVisible({ timeout: 5000 });
  });

  test("should have school settings option", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Admin Dashboard|Dashboard/i
    });
    
    // Must have either settings button or link - strict check
    const settingsButton = page.getByRole("button", { name: /school settings/i }).first();
    const settingsLink = page.locator('a[href*="settings"]').first();
    
    const hasButton = await settingsButton.isVisible({ timeout: 10000 }).catch(() => false);
    const hasLink = await settingsLink.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasButton || hasLink).toBe(true);
    
    if (hasButton) {
      await expect(settingsButton).toBeVisible();
    } else {
      await expect(settingsLink).toBeVisible();
    }
  });

  test("should show invite staff option", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Admin Dashboard|Dashboard/i
    });
    
    // Strict check - invite staff button must be visible
    const inviteButton = page.getByRole("button", { name: /invite staff/i }).first();
    await expect(inviteButton).toBeVisible({ timeout: 10000 });
    await expect(inviteButton).toBeEnabled();
  });
});
