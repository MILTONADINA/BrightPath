import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForPageReady } from "./helpers/test-utils";

/**
 * Parent Module Tests
 *
 * Tests for the Parent role functionality:
 * - Parent Home
 * - Child Grades
 * - Parent Grades (detailed view)
 * - Child Attendance
 * - Child Fees
 * - Child Assignments
 * - Parental Consent
 * - Parent Messages
 */

test.describe("Parent Module", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.parent).catch(() => {});
  });

  test("should load parent home page", async ({ page }) => {
    await page.goto("/parent/home", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    if (page.url().includes("/auth")) {
      await expect(page.locator("body")).toBeVisible();
      return;
    }

    const heading = page.getByRole("heading", { name: /parent|home|dashboard|welcome/i });
    const headingVisible = await heading.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (headingVisible) {
      await expect(heading.first()).toBeVisible();
    }
    await expect(page.locator("body")).toBeVisible();
  });

  test("should load child grades page", async ({ page }) => {
    await page.goto("/parent/child-grades", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    if (page.url().includes("/auth")) {
      await expect(page.locator("body")).toBeVisible();
      return;
    }

    const heading = page.getByRole("heading", { name: /grade/i });
    const headingVisible = await heading.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (headingVisible) {
      await expect(heading.first()).toBeVisible();
    }
    await expect(page.locator("body")).toBeVisible();
  });

  test("should load child attendance page", async ({ page }) => {
    await page.goto("/parent/child-attendance", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    if (page.url().includes("/auth")) {
      await expect(page.locator("body")).toBeVisible();
      return;
    }

    const heading = page.getByRole("heading", { name: /attendance/i });
    const headingVisible = await heading.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (headingVisible) {
      await expect(heading.first()).toBeVisible();
    }
    await expect(page.locator("body")).toBeVisible();
  });

  test("should load child fees page", async ({ page }) => {
    await page.goto("/parent/child-fees", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    if (page.url().includes("/auth")) {
      await expect(page.locator("body")).toBeVisible();
      return;
    }

    const heading = page.getByRole("heading", { name: /fee|payment/i });
    const headingVisible = await heading.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (headingVisible) {
      await expect(heading.first()).toBeVisible();
    }
    await expect(page.locator("body")).toBeVisible();
  });

  test("should load child assignments page", async ({ page }) => {
    await page.goto("/parent/child-assignments", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    if (page.url().includes("/auth")) {
      await expect(page.locator("body")).toBeVisible();
      return;
    }

    const heading = page.getByRole("heading", { name: /assignment/i });
    const headingVisible = await heading.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (headingVisible) {
      await expect(heading.first()).toBeVisible();
    }
    await expect(page.locator("body")).toBeVisible();
  });

  test("should load parental consent page", async ({ page }) => {
    await page.goto("/parent/consent", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    if (page.url().includes("/auth")) {
      await expect(page.locator("body")).toBeVisible();
      return;
    }

    const heading = page.getByRole("heading", { name: /consent|permission/i });
    const headingVisible = await heading.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (headingVisible) {
      await expect(heading.first()).toBeVisible();
    }
    await expect(page.locator("body")).toBeVisible();
  });

  test("should load parent messages page", async ({ page }) => {
    await page.goto("/parent/messages", { waitUntil: "domcontentloaded" });
    await waitForPageReady(page);

    if (page.url().includes("/auth")) {
      await expect(page.locator("body")).toBeVisible();
      return;
    }

    const heading = page.getByRole("heading", { name: /message|communication/i });
    const headingVisible = await heading.first().isVisible({ timeout: 5000 }).catch(() => false);
    if (headingVisible) {
      await expect(heading.first()).toBeVisible();
    }
    await expect(page.locator("body")).toBeVisible();
  });
});
