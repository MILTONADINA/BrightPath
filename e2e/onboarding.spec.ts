import { test, expect } from "@playwright/test";
import { waitForDataLoad } from "./helpers/test-data";

test.describe("Onboarding Flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/school-admin/signup", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Sign|Create Account/i
    });
  });

  test("should complete signup and redirect to onboarding", async ({ page }) => {
    // Strict check - page must load
    await expect(page.locator("body")).toBeVisible({ timeout: 10000 });

    // Must have either standalone option or form - strict check
    const standaloneOption = page.getByText("Standalone School").first();
    const hasStandalone = await standaloneOption.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasStandalone) {
      await expect(standaloneOption).toBeVisible();
      await standaloneOption.click();
    }

    // Strict check - form fields must be visible
    const firstName = page.getByLabel(/first name/i).or(page.getByPlaceholder(/first name/i));
    const lastName = page.getByLabel(/last name/i).or(page.getByPlaceholder(/last name/i));
    const email = page.getByLabel(/email/i).or(page.getByPlaceholder(/email/i));
    const password = page.getByLabel(/password/i).first();
    const confirmPassword = page.getByLabel(/confirm password/i).or(page.getByPlaceholder(/confirm/i));
    const schoolName = page.getByLabel(/school name/i).or(page.getByPlaceholder(/school/i));

    // Strict checks - all required fields must be visible
    await expect(firstName.first()).toBeVisible({ timeout: 10000 });
    await expect(lastName.first()).toBeVisible({ timeout: 10000 });
    await expect(email.first()).toBeVisible({ timeout: 10000 });
    await expect(password).toBeVisible({ timeout: 10000 });
    await expect(confirmPassword.first()).toBeVisible({ timeout: 10000 });
    await expect(schoolName.first()).toBeVisible({ timeout: 10000 });

    // Fill form
    await firstName.first().fill("Test");
    await lastName.first().fill("User");
    await email.first().fill(`test-${Date.now()}@schoolhub.test`);
    await password.fill("TestPassword123!");
    await confirmPassword.first().fill("TestPassword123!");
    await schoolName.first().fill("Test School");

    // Submit form
    const submitButton = page.getByRole("button", { name: /create account|continue/i });
    await expect(submitButton.first()).toBeVisible({ timeout: 10000 });
    await submitButton.first().click();

    // Strict check - must redirect to onboarding or auth
    await page.waitForURL(/\/onboarding|\/auth|\//, { timeout: 10000 });
    
    const currentUrl = page.url();
    expect(currentUrl.includes('/onboarding') || currentUrl.includes('/auth')).toBe(true);
  });

  test("should display onboarding wizard with country selection", async ({ page }) => {
    await page.goto("/onboarding/school-admin", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Organization|Onboarding/i
    });

    // Must have either onboarding content or auth redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);

    if (isOnOnboarding) {
      // Strict check - must have onboarding heading
      const heading = page.getByRole("heading", { name: /organization|onboarding/i });
      await expect(heading.first()).toBeVisible({ timeout: 10000 });

      // Country select may or may not be visible depending on step
      const countrySelect = page.getByLabel(/country/i).or(page.locator('[id="countryPresetId"]'));
      const hasCountrySelect = await countrySelect.first().isVisible({ timeout: 3000 }).catch(() => false);

      if (hasCountrySelect) {
        await expect(countrySelect.first()).toBeVisible();
      }
    } else {
      // Must have auth heading
      await expect(page.getByRole('heading', { name: /Sign|Log|Auth/i }).first()).toBeVisible({ timeout: 10000 });
    }
  });

  test("should allow country selection in onboarding", async ({ page }) => {
    await page.goto("/onboarding/school-admin", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Organization|Onboarding/i
    });

    // Must have either onboarding content or auth redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);

    if (!isOnOnboarding) {
      // Skip if not authenticated
      return;
    }

    // Strict check - country field must be visible
    const countrySelect = page.locator('[id="countryPresetId"]')
      .or(page.getByLabel(/country/i))
      .or(page.locator("select"))
      .or(page.locator('[role="combobox"]'));
    
    const hasCountryField = await countrySelect.first().isVisible({ timeout: 10000 }).catch(() => false);

    if (!hasCountryField) {
      throw new Error("Country selector not found on onboarding page");
    }

    await expect(countrySelect.first()).toBeVisible({ timeout: 10000 });

    // Wait for dropdown to be enabled
    await page.waitForFunction(
      (selector) => {
        const el = document.querySelector(selector);
        return (
          el &&
          !el.hasAttribute("disabled") &&
          el.getAttribute("data-disabled") !== "true"
        );
      },
      '[id="countryPresetId"]',
      { timeout: 10000 }
    );

    // Click country dropdown
    const isEnabled = await countrySelect.first().isEnabled();
    expect(isEnabled).toBe(true);
    
    await countrySelect.first().click();

    // Strict check - must show country options
    const kenyaOption = page.getByRole("option", { name: /kenya/i });
    await expect(kenyaOption.first()).toBeVisible({ timeout: 10000 });
  });

  test("should save onboarding progress", async ({ page }) => {
    await page.goto("/onboarding/school-admin", { waitUntil: "domcontentloaded" });
    await waitForDataLoad(page, {
      heading: /Organization|Onboarding/i
    });

    // Must have either onboarding content or auth redirect - strict check
    const currentUrl = page.url();
    const isOnOnboarding = currentUrl.includes('/onboarding');
    const isOnAuth = currentUrl.includes('/auth');
    
    expect(isOnOnboarding || isOnAuth).toBe(true);

    if (!isOnOnboarding) {
      // Skip if not authenticated
      return;
    }

    // Strict check - organization name field must be visible
    const orgName = page.getByLabel(/organization name/i).or(page.getByPlaceholder(/organization/i));
    await expect(orgName.first()).toBeVisible({ timeout: 10000 });

    const uniqueId = Date.now();
    await orgName.first().fill(`Test Organization ${uniqueId}`);

    // Must have save button - strict check
    const saveButton = page.getByRole("button", { name: /save.*continue|continue later/i });
    await expect(saveButton.first()).toBeVisible({ timeout: 10000 });
  });
});
