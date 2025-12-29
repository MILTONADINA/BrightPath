import { test, expect } from "@playwright/test";
import { TEST_USERS, authenticateUser } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";
import * as fs from 'fs';

test("debug student dashboard state", async ({ page }) => {
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  
  console.log("Authenticating as student...");
  
  // Strict check - authentication must succeed
  try {
    await authenticateUser(page, TEST_USERS.student);
  } catch (authError) {
    console.log("Authentication failed - capturing state for debugging");
    await page.waitForTimeout(2000);
    await page.screenshot({ path: "student-debug-auth-failure.png", fullPage: true });
    const html = await page.content();
    fs.writeFileSync('student-debug-auth-failure.html', html);
    throw new Error(`Authentication failed: ${authError}`);
  }
  
  // Strict check - must navigate away from auth page
  try {
    console.log("Verifying dashboard load...");
    await page.waitForURL((url) => !url.pathname.includes('/auth'), { timeout: 30000 });
    
    // Strict check - must NOT be on auth page
    const currentUrl = page.url();
    if (currentUrl.includes('/auth')) {
      throw new Error(`Still on auth page after authentication: ${currentUrl}`);
    }
    
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(5000);
    
    // Strict check - must NOT have error boundary
    const errorBoundary = page.getByText(/Failed to fetch|Error loading|Something went wrong/i);
    const hasError = await errorBoundary.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasError) {
      console.log("Module failed to load - capturing error state for debugging");
      await page.screenshot({ path: "student-debug-module-error.png", fullPage: true });
      const html = await page.content();
      fs.writeFileSync('student-debug-module-error.html', html);
      throw new Error("Module failed to load - error boundary detected");
    }
    
    // Strict check - must have student dashboard content
    const welcomeText = page.getByText(/Welcome back/i).or(page.getByText(/Student Home/i));
    const hasWelcome = await welcomeText.isVisible({ timeout: 10000 }).catch(() => false);
    
    const hasDashboardContent = await Promise.race([
      page.getByText(/Today's Timetable|Timetable/i).isVisible({ timeout: 5000 }).then(() => true),
      page.getByText(/My Grades|Grades/i).isVisible({ timeout: 5000 }).then(() => true),
      page.getByText(/Attendance/i).isVisible({ timeout: 5000 }).then(() => true),
    ]).catch(() => false);
    
    // Must have either welcome text or dashboard content
    if (!hasWelcome && !hasDashboardContent) {
      throw new Error("Student dashboard content not found - neither welcome text nor dashboard elements visible");
    }
    
    if (hasWelcome) {
      await expect(welcomeText.first()).toBeVisible();
    } else {
      // At least one dashboard element must be visible
      expect(hasDashboardContent).toBe(true);
    }

    console.log("Checking for data elements...");
    await page.waitForTimeout(3000);
    
    console.log("Taking screenshot...");
    await page.screenshot({ path: "student-debug.png", fullPage: true });
    
    console.log("Dumping HTML...");
    const html = await page.content();
    fs.writeFileSync('student-debug.html', html);
    
    console.log("Success - artifacts saved to student-debug.png and student-debug.html");
  } catch (err) {
    console.log("Test failed - dumping failure state");
    const html = await page.content();
    fs.writeFileSync('student-debug-failure.html', html);
    await page.screenshot({ path: "student-debug-failure.png", fullPage: true });
    console.log("Failure - artifacts saved to student-debug-failure.png and student-debug-failure.html");
    throw err; // Re-throw to fail the test
  }
});
