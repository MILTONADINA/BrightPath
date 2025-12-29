import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";

test.describe("Teacher User Type", () => {
  test("should login and access Teacher Dashboard", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);

    // Navigate to teacher home explicitly
    await page.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
    
    // Wait for page to load - strict check
    await waitForDataLoad(page, {
      heading: 'Teacher Dashboard'
    });

    // Strict check - must have teacher dashboard heading
    await expect(page.getByRole('heading', { name: /Teacher Dashboard|Dashboard/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should be on correct teacher route", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);

    // Navigate to teacher home explicitly
    await page.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Teacher Dashboard'
    });

    // Strict check - must be on teacher/home route
    await expect(page).toHaveURL(/\/teacher\/home/);
  });

  test("should have teacher-level access", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);

    // Navigate to teacher home explicitly
    await page.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Teacher Dashboard'
    });

    // Strict check - must be on teacher route
    await expect(page).toHaveURL(/\/teacher/);
  });

  test("should NOT have access to admin features", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);

    // Navigate to teacher home explicitly
    await page.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: 'Teacher Dashboard'
    });

    // Try to access admin route
    await page.goto('/admin/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Strict check - must NOT be on admin route (should be redirected)
    const currentUrl = page.url();
    expect(currentUrl).not.toContain("/admin/dashboard");
    
    // Should be redirected back to teacher route or show forbidden
    const isOnTeacherRoute = currentUrl.includes('/teacher');
    const showsForbidden = await page.getByText(/forbidden|access denied|unauthorized/i).isVisible({ timeout: 3000 }).catch(() => false);
    
    // One of these must be true
    expect(isOnTeacherRoute || showsForbidden).toBe(true);
  });
});
