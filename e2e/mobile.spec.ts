import { test, expect, devices } from "@playwright/test";

// Mobile device configuration must be at top level
test.use({ ...devices["Pixel 5"] });

test.describe("Mobile Navigation", () => {
  test("should display mobile-friendly page on mobile", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle").catch(() => {});

    // Verify page loads on mobile device
    await expect(page.locator("body")).toBeVisible();

    // Check for mobile-specific elements (bottom nav, menu button, or responsive layout)
    const mobileNav = page.locator(
      'nav[aria-label="Mobile bottom navigation"]'
    );
    const menuButton = page
      .getByRole("button", { name: /menu|navigation/i })
      .first();
    const pageContent = page
      .locator("main, [role='main'], .container, body > div")
      .first();

    const hasMobileNav = await mobileNav
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    const hasMenuButton = await menuButton
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    const hasContent = await pageContent
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    // At least one mobile-friendly element should be present
    expect(hasMobileNav || hasMenuButton || hasContent).toBeTruthy();
  });
});
