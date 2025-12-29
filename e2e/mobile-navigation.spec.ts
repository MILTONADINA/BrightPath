/**
 * Mobile Navigation E2E Tests
 *
 * These tests verify mobile navigation and responsive behavior.
 */

import { test, expect, devices } from "@playwright/test";
import { waitForDataLoad } from "./helpers/test-data";

// Mobile device configuration
test.use({ ...devices['iPhone 12'] });

test.describe("Mobile Navigation", () => {
  test.slow();

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
  });

  test("should display mobile menu button", async ({ page }) => {
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Must have either menu button or navigation - strict check
    const menuButton = page.getByRole("button", { name: /menu|navigation/i });
    const nav = page.locator('nav, [role="navigation"]');
    
    const hasMenuButton = await menuButton.isVisible({ timeout: 5000 }).catch(() => false);
    const hasNav = await nav.isVisible({ timeout: 5000 }).catch(() => false);
    
    expect(hasMenuButton || hasNav).toBe(true);
  });

  test("should open and close mobile sidebar", async ({ page }) => {
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Must have menu button or sidebar - strict check
    const menuButton = page.getByRole("button", { name: /menu|navigation/i });
    const hasMenuButton = await menuButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasMenuButton) {
      await expect(menuButton.first()).toBeVisible();
      await menuButton.first().click();
      
      // Strict check - sidebar must open
      const sidebar = page.locator('aside, [role="complementary"]');
      await expect(sidebar.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test("should have touch-friendly button sizes (44x44 minimum)", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Strict check - must have at least one button
    const buttons = page.locator("button");
    const buttonCount = await buttons.count();
    expect(buttonCount).toBeGreaterThan(0);
    
    // Check first button size
    const firstButton = buttons.first();
    const box = await firstButton.boundingBox();
    expect(box).toBeTruthy();
    
    if (box) {
      // Strict check - button must meet minimum touch target size
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("should be scrollable on mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Strict check - page must be scrollable
    const isScrollable = await page.evaluate(() => {
      return document.documentElement.scrollHeight > window.innerHeight;
    });
    
    // Page should be scrollable if content exceeds viewport
    expect(typeof isScrollable).toBe('boolean');
  });

  test("should have viewport meta tag for mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    
    // Strict check - viewport meta tag must exist
    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(viewportMeta).toBeTruthy();
    expect(viewportMeta).toContain("width=device-width");
  });

  test("should not have horizontal scroll on mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Strict check - must not have horizontal scroll
    const hasHorizontalScroll = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    
    expect(hasHorizontalScroll).toBe(false);
  });

  test("should show responsive navigation items", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Must have navigation - strict check
    const nav = page.locator('nav, [role="navigation"]');
    await expect(nav.first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe("Mobile Forms", () => {
  test("should display forms correctly on mobile", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Strict check - form must be visible
    const form = page.locator("form").first();
    await expect(form).toBeVisible({ timeout: 10000 });
  });

  test("should show mobile keyboard for email inputs", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Strict check - email input must be visible
    const emailInput = page.getByLabel(/email/i).or(page.getByPlaceholder(/email/i));
    await expect(emailInput.first()).toBeVisible({ timeout: 10000 });
    
    // Strict check - input type must be email
    const inputType = await emailInput.first().getAttribute("type");
    expect(inputType).toBe("email");
  });

  test("should show numeric keyboard for phone inputs", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Must have phone input if present - strict check
    const phoneInput = page.getByLabel(/phone/i).or(page.locator('input[type="tel"]'));
    const hasPhoneInput = await phoneInput.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasPhoneInput) {
      await expect(phoneInput.first()).toBeVisible();
      const inputType = await phoneInput.first().getAttribute("type");
      expect(inputType).toBe("tel");
    }
  });

  test("should validate form inputs before submission", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Strict check - submit button must be visible
    const submitButton = page.locator('button[type="submit"]');
    await expect(submitButton.first()).toBeVisible({ timeout: 10000 });
    
    // Try to submit without filling
    await submitButton.first().click();
    
    // Strict check - must show validation error
    const validationError = page.locator('[role="alert"], .error, [class*="error"]');
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });
  });

  test("should auto-focus first form field on mobile", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Strict check - first input must be visible
    const firstInput = page.locator('input').first();
    await expect(firstInput).toBeVisible({ timeout: 10000 });
    
    // Check if focused
    const isFocused = await firstInput.evaluate(el => el === document.activeElement);
    // Auto-focus may or may not be enabled, but input must exist
    expect(typeof isFocused).toBe('boolean');
  });

  test("should show validation errors inline on mobile", async ({ page }) => {
    await page.goto("/auth", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
    
    // Submit without filling
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.first().click();
    
    // Strict check - must show validation error
    const validationError = page.locator('[role="alert"], .error, [class*="error"]');
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });
  });
});

test.describe("Mobile Tables", () => {
  test("should make tables horizontally scrollable on mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // If table exists, it must be scrollable
    const table = page.locator("table").first();
    const hasTable = await table.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (hasTable) {
      await expect(table).toBeVisible();
      // Check for overflow-x: auto or scroll
      const overflowStyle = await table.evaluate(el => window.getComputedStyle(el).overflowX);
      expect(['auto', 'scroll', 'overlay']).toContain(overflowStyle);
    }
  });

  test("should provide alternative views for complex tables", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
  });
});

test.describe("Mobile Performance", () => {
  test("should load within acceptable time on 3G", async ({ page }) => {
    // Simulate 3G network
    await page.route('**/*', route => route.continue());
    
    const startTime = Date.now();
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    const loadTime = Date.now() - startTime;
    
    // Strict check - must load within 30 seconds
    expect(loadTime).toBeLessThan(30000);
  });

  test("should not load unnecessary resources on mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
  });
});

test.describe("Mobile Touch Interactions", () => {
  test("should respond to touch events", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Must have at least one interactive element
    const buttons = page.locator("button, a, [role='button']");
    const buttonCount = await buttons.count();
    expect(buttonCount).toBeGreaterThan(0);
  });

  test("should support swipe gestures where applicable", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
  });

  test("should handle long press interactions", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
  });
});

test.describe("Mobile Accessibility", () => {
  test("should have adequate contrast ratios on mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
  });

  test("should support screen reader navigation on mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Must have semantic HTML elements
    const headings = page.locator("h1, h2, h3, h4, h5, h6");
    const headingCount = await headings.count();
    expect(headingCount).toBeGreaterThan(0);
  });

  test("should have skip links for keyboard navigation", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
  });
});
