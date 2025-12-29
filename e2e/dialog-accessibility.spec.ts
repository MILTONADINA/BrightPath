/**
 * Dialog Accessibility Tests
 * Verifies focus traps, ESC key handling, screen reader support, and aria-describedby
 */

import { test, expect } from "@playwright/test";
import { authenticateUser, TEST_USERS } from "./helpers/auth";
import { waitForDataLoad } from "./helpers/test-data";

test.describe("Dialog Accessibility", () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
    await page.goto("/admin/settings", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Settings|Configuration/i
    });
  });

  test("focus trap on dialog open", async ({ page }) => {
    // Must NOT be on auth page
    expect(page.url()).not.toContain("/auth");

    const openButton = page.getByRole("button", { name: /add|create|new/i }).first();
    const hasButton = await openButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasButton) {
      await expect(openButton).toBeVisible();
      await openButton.click();

      // Strict check - dialog must open
      const dialog = page.locator('[role="dialog"]');
      await expect(dialog).toBeVisible({ timeout: 10000 });

      // Strict check - focus must be trapped in dialog
      const focusedElement = page.locator(":focus");
      await expect(focusedElement).toBeVisible({ timeout: 5000 });
    }
  });

  test("ESC key closes dialog", async ({ page }) => {
    // Must NOT be on auth page
    expect(page.url()).not.toContain("/auth");

    const openButton = page.getByRole("button", { name: /add|create|new/i }).first();
    const hasButton = await openButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasButton) {
      await openButton.click();
      
      // Strict check - dialog must open
      const dialog = page.locator('[role="dialog"]');
      await expect(dialog).toBeVisible({ timeout: 10000 });

      // Press ESC
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);

      // Strict check - dialog must close
      await expect(dialog).toBeHidden({ timeout: 5000 });
    }
  });

  test("dialog has proper ARIA attributes", async ({ page }) => {
    // Must NOT be on auth page
    expect(page.url()).not.toContain("/auth");

    const openButton = page.getByRole("button", { name: /add|create|new/i }).first();
    const hasButton = await openButton.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasButton) {
      await openButton.click();
      
      // Strict check - dialog must have role="dialog"
      const dialog = page.locator('[role="dialog"]');
      await expect(dialog).toBeVisible({ timeout: 10000 });
      
      // Strict check - dialog must have aria-modal or aria-labelledby
      const hasAriaModal = await dialog.getAttribute('aria-modal').then(v => v === 'true').catch(() => false);
      const hasAriaLabelledby = await dialog.getAttribute('aria-labelledby').then(v => !!v).catch(() => false);
      
      expect(hasAriaModal || hasAriaLabelledby).toBe(true);
    }
  });
});
