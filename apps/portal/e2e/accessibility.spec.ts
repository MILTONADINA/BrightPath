import { test, expect } from '@playwright/test';

test.describe('Accessibility', () => {
  test('login page has proper heading hierarchy', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    // The splash has its own h1; verify the rendered sign-in page instead.
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1, name: 'Welcome back' })
    ).toBeVisible();
    // Should have at least one heading
    const headings = page.locator('h1, h2, h3');
    expect(await headings.count()).toBeGreaterThan(0);
  });

  test('all form inputs have associated labels', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    const inputs = page.locator('input:not([type="hidden"]):not([type="submit"])');
    // Network idleness does not imply the lazy React form has mounted.
    await expect(inputs.first()).toBeVisible();
    expect(
      await inputs.count(),
      'The authentication form must render at least one user input'
    ).toBeGreaterThan(0);
    const unnamedInputs = page.locator(
      'input:not([type="hidden"]):not([type="submit"]):not([id]):not([aria-label]):not([aria-labelledby]):not([placeholder])'
    );
    // Preserve the product contract from the former per-input loop while
    // making the assertion unconditional when the page has no form controls.
    await expect(unnamedInputs).toHaveCount(0);
  });

  test('page has lang attribute on html element', async ({ page }) => {
    await page.goto('/');
    const lang = await page.locator('html').getAttribute('lang');
    expect(lang).toBeTruthy();
  });

  test('images have alt text', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Assert the violating set directly. This always executes even when the
    // page intentionally renders no images, while still failing for every
    // product image whose alt attribute is absent.
    await expect(page.locator('img:not([alt])')).toHaveCount(0);
  });

  test('interactive elements are keyboard focusable', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    // Tab through the page and verify focus moves
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedTag).toBeTruthy();
  });
});
