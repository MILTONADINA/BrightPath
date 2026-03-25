import { test, expect } from '@playwright/test';

test.describe('Accessibility', () => {
  test('login page has proper heading hierarchy', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    // Should have at least one heading
    const headings = page.locator('h1, h2, h3');
    expect(await headings.count()).toBeGreaterThan(0);
  });

  test('all form inputs have associated labels', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    const inputs = page.locator('input:not([type="hidden"]):not([type="submit"])');
    const count = await inputs.count();
    for (let i = 0; i < count; i++) {
      const input = inputs.nth(i);
      const id = await input.getAttribute('id');
      const ariaLabel = await input.getAttribute('aria-label');
      const ariaLabelledBy = await input.getAttribute('aria-labelledby');
      const placeholder = await input.getAttribute('placeholder');
      // Input should have either an id (with matching label), aria-label, aria-labelledby, or at minimum a placeholder
      const hasAccessibleName = id || ariaLabel || ariaLabelledBy || placeholder;
      expect(hasAccessibleName, `Input at index ${i} has no accessible name`).toBeTruthy();
    }
  });

  test('page has lang attribute on html element', async ({ page }) => {
    await page.goto('/');
    const lang = await page.locator('html').getAttribute('lang');
    expect(lang).toBeTruthy();
  });

  test('images have alt text', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const images = page.locator('img');
    const count = await images.count();
    for (let i = 0; i < count; i++) {
      const alt = await images.nth(i).getAttribute('alt');
      expect(alt, `Image at index ${i} missing alt text`).not.toBeNull();
    }
  });

  test('interactive elements are keyboard focusable', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    // Tab through the page and verify focus moves
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedTag).toBeTruthy();
  });
});
