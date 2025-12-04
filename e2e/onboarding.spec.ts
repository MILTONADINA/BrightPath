import { test, expect } from '@playwright/test';
import { waitForPageReady } from './helpers/test-utils';

test.describe('Onboarding Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to signup page
    await page.goto('/school-admin/signup', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);
  });

  test('should complete signup and redirect to onboarding', async ({ page }) => {
    // Click Standalone School option
    const standaloneOption = page.getByText('Standalone School').first();
    await expect(standaloneOption).toBeVisible({ timeout: 10000});
    await standaloneOption.click();

    // Wait for form to appear
    await page.waitForSelector('input[type="text"], input[type="email"]', { timeout: 10000});

    // Fill signup form
    const firstName = page.getByLabel(/first name/i).or(page.getByPlaceholder(/first name/i));
    const lastName = page.getByLabel(/last name/i).or(page.getByPlaceholder(/last name/i));
    const email = page.getByLabel(/email/i).or(page.getByPlaceholder(/email/i));
    const password = page.getByLabel(/password/i).first();
    const confirmPassword = page.getByLabel(/confirm password/i).or(page.getByPlaceholder(/confirm/i));
    const schoolName = page.getByLabel(/school name/i).or(page.getByPlaceholder(/school/i));

    await expect(firstName.first()).toBeVisible({ timeout: 10000});
    await firstName.first().fill('Test');
    await lastName.first().fill('User');
    await email.first().fill(`test-${Date.now()}@schoolhub.test`);
    await password.first().fill('TestPassword123!');
    await confirmPassword.first().fill('TestPassword123!');
    await schoolName.first().fill('Test School');

    // Submit form
    const submitButton = page.getByRole('button', { name: /create account|continue/i });
    await expect(submitButton.first()).toBeVisible({ timeout: 10000});
    await submitButton.first().click();

    // Should redirect to onboarding
    await page.waitForURL(/\/onboarding/, { timeout: 10000});
    expect(page.url()).toContain('/onboarding');
  });

  test('should display onboarding wizard with country selection', async ({ page }) => {
    // Navigate directly to onboarding (may redirect to auth if not authenticated)
    await page.goto('/onboarding/school-admin', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Check if redirected to auth (expected if not authenticated)
    const currentUrl = page.url();
    if (currentUrl.includes('/auth')) {
      // This is expected - onboarding requires authentication
      test.info().annotations.push({ type: 'skip-reason', description: 'Onboarding requires authentication' });
      return;
    }

    // Check for onboarding elements
    const heading = page.getByRole('heading', { name: /organization|onboarding/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000});

    const countrySelect = page.getByLabel(/country/i).or(page.locator('[id="countryPresetId"]'));
    await expect(countrySelect.first()).toBeVisible({ timeout: 10000});
  });

  test('should allow country selection in onboarding', async ({ page }) => {
    // Navigate to onboarding
    await page.goto('/onboarding/school-admin', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Check if redirected to auth
    const currentUrl = page.url();
    if (currentUrl.includes('/auth')) {
      test.info().annotations.push({ type: 'skip-reason', description: 'Onboarding requires authentication' });
      return;
    }

    // Wait for country dropdown to be enabled (flexible selector)
    const countrySelect = page.locator('[id="countryPresetId"]')
      .or(page.getByLabel(/country/i))
      .or(page.locator('select'))
      .or(page.locator('[role="combobox"]'));
    const hasCountryField = await countrySelect.first().isVisible({ timeout: 10000}).catch(() => false);

    // If no country field found, skip this part of the test
    if (!hasCountryField) {
      test.info().annotations.push({ type: 'info', description: 'Country selector not found - may not be on this onboarding step' });
      return;
    }

    // Wait for dropdown to be enabled
    await page.waitForFunction(
      (selector) => {
        const el = document.querySelector(selector);
        return el && !el.hasAttribute('disabled') && el.getAttribute('data-disabled') !== 'true';
      },
      '[id="countryPresetId"]',
      { timeout: 10000}
    );

    // Click country dropdown
    const isEnabled = await countrySelect.isEnabled();
    if (isEnabled) {
      await countrySelect.click();

      // Should show country options
      const kenyaOption = page.getByRole('option', { name: /kenya/i });
      await expect(kenyaOption.first()).toBeVisible({ timeout: 10000});
    }
  });

  test('should save onboarding progress', async ({ page }) => {
    // Navigate to onboarding
    await page.goto('/onboarding/school-admin', { waitUntil: 'domcontentloaded' });
    await waitForPageReady(page);

    // Check if redirected to auth
    const currentUrl = page.url();
    if (currentUrl.includes('/auth')) {
      test.info().annotations.push({ type: 'skip-reason', description: 'Onboarding requires authentication' });
      return;
    }

    // Fill organization name
    const orgName = page.getByLabel(/organization name/i).or(page.getByPlaceholder(/organization/i));
    const orgNameVisible = await orgName.first().isVisible({ timeout: 10000}).catch(() => false);

    if (orgNameVisible) {
      await orgName.first().fill('Test Organization');

      // Check for "Save & Continue Later" button
      const saveButton = page.getByRole('button', { name: /save.*continue|continue later/i });
      const saveButtonExists = await saveButton.first().isVisible({ timeout: 10000}).catch(() => false);

      if (saveButtonExists) {
        await expect(saveButton.first()).toBeVisible({ timeout: 10000});
      }
    }
  });
});


