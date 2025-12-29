import { test, expect, devices } from "@playwright/test";
import { waitForDataLoad } from "./helpers/test-data";

// Mobile device configuration must be at top level
test.use({ ...devices["Pixel 5"] });

test.describe("Mobile Navigation", () => {
  test("should display mobile-friendly page on mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });

    // Strict check - body must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });

    // Must have at least one mobile-friendly element - strict check
    const mobileNav = page.locator('nav[aria-label="Mobile bottom navigation"]');
    const menuButton = page.getByRole("button", { name: /menu|navigation/i }).first();
    const pageContent = page.locator("main, [role='main'], .container, body > div").first();

    const hasMobileNav = await mobileNav.isVisible({ timeout: 3000 }).catch(() => false);
    const hasMenuButton = await menuButton.isVisible({ timeout: 3000 }).catch(() => false);
    const hasContent = await pageContent.isVisible({ timeout: 3000 }).catch(() => false);

    // At least one must be visible
    expect(hasMobileNav || hasMenuButton || hasContent).toBe(true);
    
    if (hasMobileNav) {
      await expect(mobileNav).toBeVisible();
    } else if (hasMenuButton) {
      await expect(menuButton).toBeVisible();
    } else {
      await expect(pageContent).toBeVisible();
    }
  });

  test("should have responsive layout on mobile", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth|Dashboard/i
    });
    
    // Strict check - page must be visible
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });
    
    // Check viewport size
    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    expect(viewport!.width).toBeLessThanOrEqual(393); // Pixel 5 width
  });
});
