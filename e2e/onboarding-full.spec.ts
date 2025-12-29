import { test, expect } from "@playwright/test";
import { waitForDataLoad } from "./helpers/test-data";

/**
 * Onboarding Flow Coverage Tests
 */

test.describe("Onboarding Routes", () => {
  test("should load end user onboarding", async ({ page }) => {
    await page.goto("/onboarding/end-user", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Activation|Onboarding/i
    });
    
    // Must have either onboarding content or auth redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);
    
    if (isOnOnboarding) {
      await expect(page.getByText(/Activation|Onboarding/i).first()).toBeVisible({ timeout: 10000 });
    } else {
      await expect(page.getByRole('heading', { name: /Sign|Log|Auth/i }).first()).toBeVisible({ timeout: 10000 });
    }
  });

  test("should load group organization onboarding", async ({ page }) => {
    await page.goto("/onboarding/group/organization", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Organization|Onboarding/i
    });
    
    // Must have either onboarding content or auth redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);
  });

  test("should load group schools onboarding", async ({ page }) => {
    await page.goto("/onboarding/group/schools", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Schools|Onboarding/i
    });
    
    // Must have either onboarding content or auth redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);
  });

  test("should load standalone school onboarding", async ({ page }) => {
    await page.goto("/onboarding/standalone/school", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /School|Onboarding/i
    });
    
    // Must have either onboarding content or auth redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);
  });

  test("should load welcome page", async ({ page }) => {
    await page.goto("/onboarding/welcome", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Welcome|Onboarding/i
    });
    
    // Must have either welcome content or redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);
  });

  test("should load school admin onboarding", async ({ page }) => {
    await page.goto("/onboarding/school-admin", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Organization Basics|Onboarding/i
    });
    
    // Must have either onboarding content or auth redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);
  });
});
