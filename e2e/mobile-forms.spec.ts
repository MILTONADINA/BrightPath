import { test, expect, devices } from '@playwright/test';
import { waitForDataLoad } from './helpers/test-data';

/**
 * Mobile Forms E2E Tests
 * Tests mobile responsiveness and form accessibility on iPhone 12
 * 
 * These tests verify actual mobile UI behavior - no authentication required
 * as they test the auth page itself and public pages.
 */

// Mobile device configuration
test.use({ ...devices['iPhone 12'] });

test.describe('Mobile Forms - Portrait Mode', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page, {
      heading: /Sign|Log|Auth/i
    });
  });

  test('should display login form correctly on mobile', async ({ page }) => {
    // Strict check - form must be visible
    const form = page.locator('form').first();
    await expect(form).toBeVisible({ timeout: 10000 });

    // Strict check - form width must not exceed viewport
    const formBox = await form.boundingBox();
    const viewport = page.viewportSize();

    expect(formBox).toBeTruthy();
    expect(viewport).toBeTruthy();
    
    if (formBox && viewport) {
      expect(formBox.width).toBeLessThanOrEqual(viewport.width);
    }
  });

  test('should stack form fields vertically on mobile', async ({ page }) => {
    const inputs = await page.locator('input[type="email"], input[type="password"], input[type="text"]').all();

    // Strict check - must have at least 2 inputs
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    
    const box1 = await inputs[0].boundingBox();
    const box2 = await inputs[1].boundingBox();

    expect(box1).toBeTruthy();
    expect(box2).toBeTruthy();
    
    if (box1 && box2) {
      // Strict check - second input must be below first (vertically stacked)
      expect(box2.y).toBeGreaterThan(box1.y);
    }
  });
});
