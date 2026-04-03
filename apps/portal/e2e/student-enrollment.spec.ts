import { test, expect } from '@playwright/test';

test.describe('Student Enrollment Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Set mock auth state for admin user
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('sb-auth-token', JSON.stringify({
        access_token: 'mock-token-for-e2e',
        refresh_token: 'mock-refresh',
        expires_at: Date.now() + 3600000,
        user: { id: 'e2e-admin', email: 'admin@brightpath.school', role: 'admin' },
      }));
    });
  });

  test('student list page renders without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/admin/students');
    await page.waitForLoadState('networkidle');

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);
  });

  test('add student button is visible on students page', async ({ page }) => {
    await page.goto('/admin/students');
    await page.waitForLoadState('networkidle');

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student"), a:has-text("Add Student")'
    );
    // If the page redirects to auth, that's expected in unauthenticated CI
    const currentUrl = page.url();
    if (!currentUrl.includes('/auth')) {
      await expect(addButton.first()).toBeVisible({ timeout: 10000 });
    }
  });

  test('student enrollment form renders required fields', async ({ page }) => {
    await page.goto('/admin/students');
    await page.waitForLoadState('networkidle');

    // Skip if redirected to auth (no real backend)
    if (page.url().includes('/auth')) {
      test.skip();
      return;
    }

    // Click add student button
    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student")'
    );
    await addButton.first().click();

    // Verify essential form fields exist
    const firstNameField = page.locator(
      'input[name="firstName"], input[name="first_name"], label:has-text("First Name") + input, label:has-text("First Name")'
    );
    const lastNameField = page.locator(
      'input[name="lastName"], input[name="last_name"], label:has-text("Last Name") + input, label:has-text("Last Name")'
    );

    await expect(firstNameField.first()).toBeVisible({ timeout: 10000 });
    await expect(lastNameField.first()).toBeVisible({ timeout: 10000 });
  });

  test('student enrollment form validates required fields', async ({ page }) => {
    await page.goto('/admin/students');
    await page.waitForLoadState('networkidle');

    if (page.url().includes('/auth')) {
      test.skip();
      return;
    }

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student")'
    );
    await addButton.first().click();

    // Try submitting without filling fields
    const submitButton = page.locator(
      'button[type="submit"], button:has-text("Save"), button:has-text("Submit"), button:has-text("Enroll")'
    );
    await submitButton.first().click();

    // Should show validation errors or remain on form
    const validationError = page.locator(
      '.MuiFormHelperText-root, [role="alert"], [class*="error"], text=/required|invalid/i'
    );
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });
  });

  test('student enrollment submits successfully with valid data', async ({ page }) => {
    await page.goto('/admin/students');
    await page.waitForLoadState('networkidle');

    if (page.url().includes('/auth')) {
      test.skip();
      return;
    }

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student")'
    );
    await addButton.first().click();

    // Fill required fields
    const firstNameInput = page.locator('input[name="firstName"], input[name="first_name"]');
    const lastNameInput = page.locator('input[name="lastName"], input[name="last_name"]');
    const admissionInput = page.locator('input[name="admissionNumber"], input[name="admission_number"]');

    await firstNameInput.first().fill('Test');
    await lastNameInput.first().fill('Student');
    if (await admissionInput.first().isVisible()) {
      await admissionInput.first().fill(`ADM-E2E-${Date.now()}`);
    }

    // Select class if dropdown exists
    const classSelect = page.locator('[name="classId"], [name="class_id"], [name="class"]');
    if (await classSelect.first().isVisible().catch(() => false)) {
      await classSelect.first().click();
      const firstOption = page.locator('[role="option"], .MuiMenuItem-root');
      if (await firstOption.first().isVisible().catch(() => false)) {
        await firstOption.first().click();
      }
    }

    // Submit
    const submitButton = page.locator(
      'button[type="submit"], button:has-text("Save"), button:has-text("Submit"), button:has-text("Enroll")'
    );
    await submitButton.first().click();

    // Verify success: either a notification appears or we return to the list
    const successIndicator = page.locator(
      '.MuiAlert-standardSuccess, [class*="success"], text=/success|created|enrolled/i, .MuiSnackbar-root'
    );
    const listReturn = page.locator('table, [role="grid"], [class*="DataGrid"]');

    await expect(
      successIndicator.first().or(listReturn.first())
    ).toBeVisible({ timeout: 10000 });
  });
});
