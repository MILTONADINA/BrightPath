import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";

/**
 * Parent User Type Tests
 * Tests parent login and dashboard access
 * 
 * REQUIRES: Test users created via scripts/create-test-users.ts
 */

test.describe("Parent User Type", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.parent);
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
  });

  test("should login and access Parent Dashboard", async ({ page }) => {
    await page.goto('/parent/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Parent Dashboard'
    });
    
    // Strict check - must have Parent Dashboard heading
    await expect(page.getByRole('heading', { name: 'Parent Dashboard', level: 1 })).toBeVisible({ timeout: 10000 });
    
    // Strict check - must be on parent route
    await expect(page).toHaveURL(/\/parent/);
  });

  test("should be on correct parent route", async ({ page }) => {
    await page.goto('/parent/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Parent Dashboard'
    });
    
    // Strict check - must be on parent/home route
    await expect(page).toHaveURL(/\/parent\/home/);
  });

  test("should have parent-level access", async ({ page }) => {
    await page.goto('/parent/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Parent Dashboard'
    });
    
    // Strict check - must be on parent route
    await expect(page).toHaveURL(/\/parent/);
    
    // Must see child-related content
    const childContent = page.getByText(/child|student|grade|performance/i);
    await expect(childContent.first()).toBeVisible({ timeout: 5000 });
  });

  test("should NOT have access to administrative features", async ({ page }) => {
    await page.goto('/parent/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Parent Dashboard'
    });
    
    // Try to access admin route
    await page.goto('/admin/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    
    // Strict check - must NOT be on admin route
    const currentUrl = page.url();
    expect(currentUrl).not.toContain("/admin/dashboard");
    
    // Should be redirected or show forbidden
    const isOnParentRoute = currentUrl.includes('/parent');
    const showsForbidden = await page.getByText(/forbidden|access denied|unauthorized/i).isVisible({ timeout: 3000 }).catch(() => false);
    
    expect(isOnParentRoute || showsForbidden).toBe(true);
  });

  test("should see linked children information", async ({ page }) => {
    await page.goto('/parent/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Parent Dashboard'
    });
    
    // Must have either student info or no children message - strict check
    const studentInfo = page.getByText(/student|child|son|daughter/i);
    const noChildren = page.getByText(/No children linked/i);
    
    const hasStudentInfo = await studentInfo.first().isVisible({ timeout: 5000 }).catch(() => false);
    const hasNoChildren = await noChildren.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasStudentInfo || hasNoChildren).toBe(true);
    
    if (hasStudentInfo) {
      await expect(studentInfo.first()).toBeVisible();
    } else {
      await expect(noChildren.first()).toBeVisible();
    }
  });

  test("should have parent-specific navigation", async ({ page }) => {
    await page.goto('/parent/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Parent Dashboard'
    });
    
    // Must have at least one parent-specific feature - strict check
    const feeSummary = page.getByText(/Fee Summary/i);
    const academic = page.getByText(/Academic Performance/i);
    const attendance = page.getByText(/Attendance/i);
    const messages = page.getByText(/Unread Messages/i);
    const noChildren = page.getByText(/No children linked/i);
    
    const hasFeeSummary = await feeSummary.isVisible({ timeout: 5000 }).catch(() => false);
    const hasAcademic = await academic.isVisible({ timeout: 3000 }).catch(() => false);
    const hasAttendance = await attendance.isVisible({ timeout: 3000 }).catch(() => false);
    const hasMessages = await messages.isVisible({ timeout: 3000 }).catch(() => false);
    const hasNoChildren = await noChildren.isVisible({ timeout: 2000 }).catch(() => false);
    
    expect(hasFeeSummary || hasAcademic || hasAttendance || hasMessages || hasNoChildren).toBe(true);
  });
});
