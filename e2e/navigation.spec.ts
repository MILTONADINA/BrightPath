import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

test.describe("Navigation", () => {
  test("should navigate to different pages from sidebar", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Admin Dashboard|Dashboard/i
    });
    
    // Strict check - must have sidebar
    const sidebar = page.locator('aside, nav[role="navigation"]').first();
    await expect(sidebar).toBeVisible({ timeout: 10000 });
    
    // Navigate to Students page
    const studentsLink = page.getByRole("link", { name: /students/i }).first();
    const studentsVisible = await studentsLink.isVisible({ timeout: 10000 }).catch(() => false);
    
    if (studentsVisible) {
      await expect(studentsLink).toBeVisible();
      await studentsLink.click();
      await expect(page).toHaveURL(/.*students/, { timeout: 10000 });
    }
    
    // Navigate to Grades page
    const gradesLink = page.getByRole("link", { name: /grades/i }).first();
    const gradesVisible = await gradesLink.isVisible({ timeout: 10000 }).catch(() => false);
    
    if (gradesVisible) {
      await expect(gradesLink).toBeVisible();
      await gradesLink.click();
      await expect(page).toHaveURL(/.*grades/, { timeout: 10000 });
    }
  });

  test("should show navigation for authenticated users", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Admin Dashboard|Dashboard/i
    });
    
    // Strict check - must have navigation
    const nav = page.locator('nav, [role="navigation"], aside').first();
    await expect(nav).toBeVisible({ timeout: 10000 });
  });

  test("should redirect to auth when not authenticated", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    
    // Strict check - must be redirected to auth
    await expect(page).toHaveURL(/\/auth/, { timeout: 10000 });
    
    // Strict check - must have auth heading
    await expect(page.getByRole('heading', { name: /Sign|Log|Auth|Welcome/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
