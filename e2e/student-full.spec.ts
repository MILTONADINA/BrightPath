import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Student Module Full Coverage Tests
 */

test.describe("Student Module - Full Coverage", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.student);
  });

  test("should load student home", async ({ page }) => {
    await page.goto("/student/home", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Welcome back|Student Home/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have welcome or student home heading
    const welcome = page.getByText(/Welcome back/i);
    const heading = page.getByRole('heading', { name: /student home/i });
    
    const hasWelcome = await welcome.isVisible({ timeout: 5000 }).catch(() => false);
    const hasHeading = await heading.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasWelcome || hasHeading).toBe(true);
  });

  test("should load student grades", async ({ page }) => {
    await page.goto("/student/grades", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /grades|grade/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have grades heading
    await expect(page.getByRole("heading", { name: /grades|grade/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load student attendance", async ({ page }) => {
    await page.goto("/student/attendance", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /attendance/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have attendance heading
    await expect(page.getByRole("heading", { name: /attendance/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load student timetable", async ({ page }) => {
    await page.goto("/student/timetable", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /timetable|schedule/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have timetable heading
    await expect(page.getByRole("heading", { name: /timetable|schedule/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load student materials", async ({ page }) => {
    await page.goto("/student/materials", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /materials|resources/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have materials heading
    await expect(page.getByRole("heading", { name: /materials|resources/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load student fees", async ({ page }) => {
    await page.goto("/student/fees", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /fees|fee/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have fees heading
    await expect(page.getByRole("heading", { name: /fees|fee/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("should load student announcements", async ({ page }) => {
    await page.goto("/student/announcements", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /announcements|announcement/i
    });
    
    // Strict check - must NOT be on auth page
    expect(page.url()).not.toContain("/auth");
    
    // Strict check - must have announcements heading
    await expect(page.getByRole("heading", { name: /announcements|announcement/i }).first()).toBeVisible({ timeout: 10000 });
  });
});
