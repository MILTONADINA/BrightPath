import { test, expect } from "@playwright/test";
import { waitForPageReady, fillField, clickButton, waitForURLMatch } from "./helpers/test-utils";

/**
 * Full Onboarding Flow E2E Test
 * Tests the complete school admin signup and onboarding process
 * 
 * REQUIRES:
 * - Fresh database state (unique email is generated with timestamp)
 * - All migrations applied
 */

test.describe("Full Onboarding Flow Verification", () => {
  test("should complete the entire 11-step onboarding process", async ({ page }) => {
    // Capture console logs for debugging
    page.on('console', msg => console.log(`BROWSER LOG: ${msg.text()}`));
    page.on('pageerror', err => console.log(`BROWSER ERROR: ${err.message}`));

    // Capture network errors
    page.on('response', response => {
      const status = response.status();
      if (status >= 400) {
        console.log(`<< RESPONSE ${status}: ${response.url()}`);
      }
    });

    // 1. Signup Phase
    await test.step("Signup as new School Admin", async () => {
      // Use URL param to skip selection screen and ensure consistent state
      await page.goto("/school-admin/signup?type=standalone", { waitUntil: "domcontentloaded" });
      await waitForPageReady(page);
      
      console.log(`Current URL: ${page.url()}`);
      
      // Wait for the signup form to be visible
      const firstNameInput = page.locator('#firstName');
      await expect(firstNameInput).toBeVisible({ timeout: 30000 });

      // Fill Signup Form
      const uniqueId = Date.now();
      await fillField(page, firstNameInput, "Test");
      await fillField(page, page.locator('#lastName'), "Admin");
      await fillField(page, page.locator('#email'), `admin-${uniqueId}@test.com`);
      await fillField(page, page.locator('#password'), "TestPass123!");
      await fillField(page, page.locator('#confirmPassword'), "TestPass123!");
      
      // Use ID selector for schoolName
      const schoolNameInput = page.locator('#schoolName');
      await expect(schoolNameInput).toBeVisible();
      await fillField(page, schoolNameInput, `School ${uniqueId}`);
      
      // Select School Type if visible (it's required for standalone)
      const schoolTypeSelect = page.locator('[id="schoolType"], [name="schoolType"]').first();
      if (await schoolTypeSelect.isVisible()) {
          await schoolTypeSelect.click();
          await page.getByRole("option", { name: /secondary/i }).first().click();
      } else {
           // Try by label if ID fails
           const typeLabel = page.getByLabel(/school type/i).first();
           if (await typeLabel.isVisible()) {
               await typeLabel.click();
               await page.getByRole("option", { name: /secondary/i }).first().click();
           }
      }
      
      // Country should default to KE or be required. 
      // Current implementation in SchoolAdminSignup.tsx defaults to empty string but likely has a selector.
      // Let's ensure a country is selected if the field is present.
      const countrySelect = page.locator('[id="country"], [name="country"]').first();
      if (await countrySelect.isVisible()) {
          // Check if it has a value, if not select Kenya
          const value = await countrySelect.textContent();
          if (!value || value.includes("Select country")) {
              await countrySelect.click();
              await page.getByRole("option", { name: /kenya/i }).click();
          }
      }

      await clickButton(page, page.getByRole("button", { name: /create account|continue/i }).first());
    });

    // 2. Verify Onboarding Start
    await test.step("Verify redirection to Onboarding", async () => {
      await waitForURLMatch(page, /\/onboarding\/school-admin/);
      // Use specific selector to avoid strict mode violation (h1 for main heading, not nav h3)
      await expect(page.getByRole('heading', { name: /Organization Basics/i, level: 1 })).toBeVisible({ timeout: 15000 });
    });

    // 3. Step 1: Organization Basics
    await test.step("Step 1: Organization Basics", async () => {
      // Fill in organization name with unique ID to avoid constraint violations
      const uniqueId = Date.now();
      const orgInput = page.getByLabel(/organization name/i).or(page.getByPlaceholder(/organization/i));
      await fillField(page, orgInput, `Test Organization ${uniqueId}`);
      
      // Select Country (Kenya)
      const countrySelect = page.locator('[id="countryPresetId"]').or(page.getByLabel(/country/i));
      await countrySelect.click();
      await page.getByRole("option", { name: /kenya/i }).click();

      // Submit Step 1
      await clickButton(page, page.getByRole("button", { name: 'Continue', exact: true }));
    });

    // 4. Step 2: Identity & Security (Previously Missing)
    await test.step("Step 2: Identity & Security", async () => {
      await expect(page.getByRole('heading', { name: /Secure Your Account/i })).toBeVisible();
      
      // Fill Password
      await fillField(page, page.locator('#password'), "TestPass123!");
      await fillField(page, page.locator('#confirmPassword'), "TestPass123!");
      
      // Submit
      await clickButton(page, page.getByRole("button", { name: /Set Password/i }));
    });

    // 5. Step 3: Branding (Renumbered)
    await test.step("Step 3: Branding", async () => {
      await expect(page.getByText(/Customize Your Branding/i)).toBeVisible();
      // Accept defaults and continue
      await clickButton(page, page.getByRole("button", { name: "Save & Continue", exact: true }));
    });

    // 6. Step 4: Group Configuration (Renumbered & Enhanced)
    await test.step("Step 4: Group Configuration", async () => {
      // Part 1: Count
      await expect(page.getByText(/Configure Your School Group/i)).toBeVisible();
      // Select Currency if not set or to ensure it's selected
      const currencySelect = page.getByRole("combobox").filter({ hasText: /KES/i }).or(page.getByRole("combobox")).first();
      if (await currencySelect.isVisible()) {
        await currencySelect.click();
        await page.getByRole("option", { name: /KES/i }).first().click();
      }

      // Default count is 1, just continue
      await clickButton(page, page.getByRole("button", { name: /Continue to School Details/i }));
      
      // Part 2: Details
      await expect(page.getByText(/School Details/i)).toBeVisible();
      
      // Fill School 1 Details (Required)
      await fillField(page, page.locator('input[name="schools.0.name"]'), "Test School 1");
      
      await fillField(page, page.locator('input[name="schools.0.principalName"]'), "Principal Test");
      await fillField(page, page.locator('input[name="schools.0.principalEmail"]'), "principal@test.com");
      await fillField(page, page.locator('input[name="schools.0.principalPhone"]'), "+254712345678");
      
      // Continue - The actual button in GroupConfigurationStep.tsx (line 519) is "Continue to Plan Selection"
      await clickButton(page, page.getByRole("button", { name: /Continue to Plan Selection/i }));
    });

    // 7. Step 5: Plans & Billing (Renumbered)
    await test.step("Step 5: Plans & Billing", async () => {
      await expect(page.getByText(/Choose Your Plan/i)).toBeVisible();
      
      // Select the first available plan card (e.g. Build Custom Plan or a specific plan)
      const firstPlanCard = page.locator('.grid > div').first();
      await firstPlanCard.click();
      
      // Click Continue
      await clickButton(page, page.getByRole("button", { name: "Continue", exact: true }));
    });

    // 8. Step 6: Integrations
    await test.step("Step 6: Integrations", async () => {
      await expect(page.getByRole("heading", { name: "Integrations", exact: true })).toBeVisible();
      // Skip
      await clickButton(page, page.getByRole("button", { name: /skip/i }));
    });

    // 9. Step 7: Data Import
    await test.step("Step 7: Data Import", async () => {
      await expect(page.getByRole("heading", { name: /Bulk Data Import/i })).toBeVisible();
      // Skip
      await clickButton(page, page.getByRole("button", { name: /skip/i }));
    });

    // 10. Step 8: Roles & Invites
    await test.step("Step 8: Roles & Invites", async () => {
      await expect(page.getByRole("heading", { name: /Invite Team/i })).toBeVisible();
      // Skip
      await clickButton(page, page.getByRole("button", { name: /skip/i }));
    });

    // 11. Step 9: Policies & Defaults
    await test.step("Step 9: Policies & Defaults", async () => {
      await expect(page.locator('h1').filter({ hasText: /Policies & Defaults/i })).toBeVisible();
      // Save defaults
      await clickButton(page, page.getByRole("button", { name: "Save & Continue", exact: true }));
    });

    // 12. Step 10: Communication Templates
    await test.step("Step 10: Communication Templates", async () => {
      await expect(page.locator('h1').filter({ hasText: /Templates/i })).toBeVisible();
      // Save defaults
      await clickButton(page, page.getByRole("button", { name: "Save & Continue", exact: true }));
    });

    // 13. Step 11: Academic Structure
    await test.step("Step 11: Academic Structure", async () => {
      // Allow h1 (layout) or h3 (card title)
      await expect(page.getByRole("heading", { name: /Academic Structure/i }).first()).toBeVisible();
      // Use Continue instead of Skip to properly complete the step (Skip may cause backend validation failure)
      await clickButton(page, page.getByRole("button", { name: "Continue", exact: true }));
    });

    // 14. Step 12: Complete
    await test.step("Step 12: Completion", async () => {
      // Use exact heading match
      await expect(page.getByRole("heading", { name: "Setup Complete!" })).toBeVisible();
      // Go to Dashboard
      await clickButton(page, page.getByRole("button", { name: /Dashboard/i }));
    });

    // 15. Verify Dashboard
    await test.step("Verify Dashboard Access", async () => {
      await waitForURLMatch(page, /\/dashboard/);
      await expect(page.getByText(/Dashboard/i).first()).toBeVisible();
    });
  });
});
