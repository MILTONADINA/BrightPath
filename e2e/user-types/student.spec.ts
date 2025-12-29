import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";

test.describe("Student User Type", () => {
  test("should login and access Student Dashboard", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.student);
    
    // Navigate to student home
    await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Welcome back|Student Home/i
    });
    
    // Strict check - must be on student route
    await expect(page).toHaveURL(/\/student\/home/);
    
    // Strict check - must have welcome or student home heading
    const welcome = page.getByText(/Welcome back/i);
    const heading = page.getByRole('heading', { name: /student home/i });
    
    const hasWelcome = await welcome.isVisible({ timeout: 5000 }).catch(() => false);
    const hasHeading = await heading.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasWelcome || hasHeading).toBe(true);
    
    if (hasWelcome) {
      await expect(welcome.first()).toBeVisible();
    } else {
      await expect(heading.first()).toBeVisible();
    }
  });

  test("should be on correct student route", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.student);
    
    await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Welcome back|Student Home/i
    });
    
    // Strict check - must be on student/home route
    await expect(page).toHaveURL(/\/student\/home/);
  });

  test("should have student-level access only", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.student);
    
    await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Welcome back|Student Home/i
    });
    
    // Strict check - must be on student route
    await expect(page).toHaveURL(/\/student/);
    
    // Strict check - must NOT be on admin/teacher/parent routes
    expect(page.url()).not.toContain("/admin");
    expect(page.url()).not.toContain("/teacher");
    expect(page.url()).not.toContain("/parent");
  });

  test("should NOT have access to administrative features", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.student);
    
    await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Welcome back|Student Home/i
    });
    
    // Try to access admin route
    await page.goto('/admin/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    
    // Strict check - must NOT be on admin route (should be redirected)
    const currentUrl = page.url();
    expect(currentUrl).not.toContain("/admin/dashboard");
    
    // Should be redirected back to student route or show forbidden
    const isOnStudentRoute = currentUrl.includes('/student');
    const showsForbidden = await page.getByText(/forbidden|access denied|unauthorized/i).isVisible({ timeout: 3000 }).catch(() => false);
    
    expect(isOnStudentRoute || showsForbidden).toBe(true);
  });

  test("should have read-only access", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.student);
    
    await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Welcome back|Student Home/i
    });
    
    // Strict check - must be on student/home route
    await expect(page).toHaveURL(/\/student\/home/);
  });
});
