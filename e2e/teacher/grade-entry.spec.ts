import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "../helpers/auth";
import { waitForDataLoad } from "../helpers/test-data";

test.describe("Teacher Grade Entry", () => {
  test("should navigate to grade entry and show assessment list", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
    await page.goto("/teacher/home", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Teacher Dashboard|Welcome/i
    });

    // Strict check - must have teacher dashboard
    await expect(page.getByText("Teacher Dashboard").or(page.getByRole('heading', { name: /Teacher Dashboard|Welcome/i })).first()).toBeVisible({ timeout: 30000 });
    
    // Navigate to grade entry
    await page.goto("/teacher/grade-entry", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });
    
    // Strict check - must be on grade entry route
    await expect(page).toHaveURL(/\/teacher\/grade-entry/);
    
    // Must have either assessments or empty state - strict check
    const hasAssessments = await page.locator("text=No assessments available").count() === 0;
    
    if (hasAssessments) {
      await expect(page.getByText("Draft Assessments").or(page.getByText("Select Assessment")).first()).toBeVisible({ timeout: 10000 });
    } else {
      await expect(page.getByText("No assessments available").first()).toBeVisible({ timeout: 10000 });
    }
  });

  test("should attempt to view assessment detail", async ({ page }) => {
    await authenticateUser(page, TEST_USERS.teacher);
    await page.goto("/teacher/grade-entry", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Grade Entry|Select Assessment/i
    });
    
    // Must have either continue button or empty state - strict check
    const continueButton = page.locator("button:has-text('Continue Entry')").first();
    const hasButton = await continueButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasButton) {
      await expect(continueButton).toBeVisible();
      await continueButton.click();
      
      // Must navigate to detail page
      await expect(page).toHaveURL(/\/teacher\/grade-entry\/.+/);
    } else {
      // Must show empty state or assessment list
      const emptyState = page.getByText(/no assessments|empty/i);
      const hasEmptyState = await emptyState.isVisible({ timeout: 5000 }).catch(() => false);
      
      if (hasEmptyState) {
        await expect(emptyState.first()).toBeVisible();
      } else {
        // Must have assessment list
        await expect(page.getByText("Select Assessment").or(page.getByText("Draft Assessments")).first()).toBeVisible({ timeout: 10000 });
      }
    }
  });
});
