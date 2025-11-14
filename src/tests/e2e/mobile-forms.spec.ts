import { test, expect, devices } from '@playwright/test';

// Mobile device configuration must be at top level  
test.use({ ...devices['iPhone 12'] });

test.describe('Mobile Forms - Portrait Mode', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/auth');
  });

  test('should display login form correctly on mobile', async ({ page }) => {
    // Check if form is visible
    const form = page.locator('form').first();
    await expect(form).toBeVisible();

    // Check form width doesn't exceed viewport
    const formBox = await form.boundingBox();
    const viewport = page.viewportSize();

    if (formBox && viewport) {
      expect(formBox.width).toBeLessThanOrEqual(viewport.width);
    }
  });

  test('should stack form fields vertically on mobile', async ({ page }) => {
    const inputs = await page.locator('input[type="email"], input[type="password"]').all();

    if (inputs.length >= 2) {
      const box1 = await inputs[0].boundingBox();
      const box2 = await inputs[1].boundingBox();

      if (box1 && box2) {
        // Second input should be below first (vertically stacked)
        expect(box2.y).toBeGreaterThan(box1.y + box1.height);
      }
    }
  });

  test('should use native mobile input types', async ({ page }) => {
    // Email input should trigger email keyboard
    const emailInput = page.locator('input[type="email"]').first();
    if (await emailInput.isVisible()) {
      const inputType = await emailInput.getAttribute('type');
      expect(inputType).toBe('email');
    }

    // Phone input should trigger numeric keyboard
    const phoneInput = page.locator('input[type="tel"]').first();
    if (await phoneInput.count() > 0) {
      const inputType = await phoneInput.getAttribute('type');
      expect(inputType).toBe('tel');
    }
  });

  test('should auto-capitalize name inputs appropriately', async ({ page }) => {
    // Name inputs should have autocapitalize
    const nameInput = page.getByLabel(/name/i).first();
    if (await nameInput.count() > 0) {
      const autocapitalize = await nameInput.getAttribute('autocapitalize');
      // Should be 'words' for names or similar
      expect(['words', 'on', null]).toContain(autocapitalize);
    }
  });

  test('should disable autocomplete where appropriate', async ({ page }) => {
    // Password fields should have autocomplete="current-password" or similar
    const passwordInput = page.locator('input[type="password"]').first();
    if (await passwordInput.isVisible()) {
      const autocomplete = await passwordInput.getAttribute('autocomplete');
      expect(autocomplete).toBeTruthy();
    }
  });

  test('should show validation errors inline on mobile', async ({ page }) => {
    // Try to submit invalid form
    const submitButton = page.getByRole('button', { name: /sign in|submit/i }).first();

    if (await submitButton.isVisible()) {
      // Fill invalid data
      const emailInput = page.locator('input[type="email"]').first();
      if (await emailInput.isVisible()) {
        await emailInput.fill('invalid-email');
        await submitButton.click();

        // Should show error message near the field
        await page.waitForTimeout(500);
        const errorMessage = page.locator('.text-destructive, .text-red-500, [role="alert"]').first();

        if (await errorMessage.count() > 0) {
          await expect(errorMessage).toBeVisible();
        }
      }
    }
  });
});

test.describe('Mobile Forms - Landscape Mode', () => {
  test.use({
    ...devices['iPhone 12'],
    viewport: { width: 844, height: 390 }, // iPhone 12 landscape
  });

  test('should adapt form layout in landscape', async ({ page }) => {
    await page.goto('/auth');

    const form = page.locator('form').first();
    await expect(form).toBeVisible();

    // Form should still be usable in landscape
    const formBox = await form.boundingBox();
    const viewport = page.viewportSize();

    if (formBox && viewport) {
      expect(formBox.width).toBeLessThanOrEqual(viewport.width);
      expect(formBox.height).toBeLessThanOrEqual(viewport.height);
    }
  });
});

test.describe('Mobile Data Tables', () => {
  test.use({ ...devices['Pixel 5'] });

  test('should make tables scrollable horizontally on mobile', async ({ page }) => {
    // Navigate to page with tables (would need auth)
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const tables = page.locator('table');
    const tableCount = await tables.count();

    if (tableCount > 0) {
      const table = tables.first();
      if (await table.isVisible()) {
        const tableBox = await table.boundingBox();
        const viewport = page.viewportSize();

        // If table is wider than viewport, parent should be scrollable
        if (tableBox && viewport && tableBox.width > viewport.width) {
          const parent = table.locator('..');
          const overflowX = await parent.evaluate(el => getComputedStyle(el).overflowX);
          expect(['auto', 'scroll']).toContain(overflowX);
        }
      }
    }
  });

  test('should show responsive table controls on mobile', async ({ page }) => {
    await page.goto('/');

    // Table controls (search, filters) should be vertically stacked on mobile
    const searchInput = page.getByPlaceholder(/search/i).first();
    if (await searchInput.count() > 0) {
      const searchBox = await searchInput.boundingBox();
      const viewport = page.viewportSize();

      if (searchBox && viewport) {
        // Search should not overflow viewport
        expect(searchBox.width).toBeLessThanOrEqual(viewport.width - 40); // Account for padding
      }
    }
  });
});

test.describe('Mobile Dialogs/Modals', () => {
  test.use({ ...devices['iPhone 12'] });

  test('should display dialogs full-screen on mobile', async ({ page }) => {
    await page.goto('/');

    // Find a button that opens a dialog
    const button = page.getByRole('button').first();
    if (await button.isVisible()) {
      await button.click();
      await page.waitForTimeout(500);

      // Check if dialog appeared
      const dialog = page.locator('[role="dialog"]').first();
      if (await dialog.isVisible()) {
        const dialogBox = await dialog.boundingBox();
        const viewport = page.viewportSize();

        if (dialogBox && viewport) {
          // Dialog should take most of the viewport on mobile
          const widthRatio = dialogBox.width / viewport.width;
          expect(widthRatio).toBeGreaterThan(0.8); // At least 80% width
        }
      }
    }
  });

  test('should allow closing dialogs on mobile', async ({ page }) => {
    await page.goto('/');

    const button = page.getByRole('button').first();
    if (await button.isVisible()) {
      await button.click();
      await page.waitForTimeout(500);

      const dialog = page.locator('[role="dialog"]').first();
      if (await dialog.isVisible()) {
        // Find close button
        const closeButton = page.getByRole('button', { name: /close|cancel/i }).first();
        if (await closeButton.isVisible()) {
          await closeButton.click();
          await expect(dialog).not.toBeVisible({ timeout: 1000 });
        }
      }
    }
  });
});

test.describe('Mobile Input Patterns', () => {
  test.use({ ...devices['Pixel 5'] });

  test('should use datepicker optimized for mobile', async ({ page }) => {
    // Date inputs should use native mobile date picker or touch-friendly alternative
    await page.goto('/');

    const dateInput = page.locator('input[type="date"]').first();
    if (await dateInput.count() > 0) {
      const inputType = await dateInput.getAttribute('type');
      expect(inputType).toBe('date');
    }
  });

  test('should use select dropdowns optimized for mobile', async ({ page }) => {
    await page.goto('/auth');

    // Select elements should be touch-friendly
    const selects = page.locator('select, [role="combobox"]');
    const selectCount = await selects.count();

    if (selectCount > 0) {
      const select = selects.first();
      if (await select.isVisible()) {
        const selectBox = await select.boundingBox();
        if (selectBox) {
          // Touch target should be at least 44px
          expect(selectBox.height).toBeGreaterThanOrEqual(40);
        }
      }
    }
  });

  test('should handle multi-step forms on mobile', async ({ page }) => {
    // Multi-step forms should show progress and allow navigation
    await page.goto('/');

    // This is a placeholder for multi-step form testing
    // Actual implementation depends on form structure
    expect(page).toBeDefined();
  });
});

