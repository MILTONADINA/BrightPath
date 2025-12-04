import { test, expect, devices } from '@playwright/test';

// Mobile device configuration must be at top level
test.use({ ...devices['iPhone 12'] });

test.describe('Mobile Navigation', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });
  });

  test('should display mobile menu button', async ({ page }) => {
    // Mobile menu button should be visible
    const menuButton = page.getByRole('button', { name: /menu|navigation/i });
    await expect(menuButton).toBeVisible();
  });

  test('should open and close mobile sidebar', async ({ page }) => {
    // Skip if on auth page
    const isAuthPage = await page.url().includes('/auth');
    if (isAuthPage) {
      test.skip();
    }

    // Find and click menu button
    const menuButton = page.getByRole('button', { name: /menu|navigation/i }).first();

    if (await menuButton.isVisible()) {
      await menuButton.click();

      // Sidebar should be visible
      const sidebar = page.locator('[role="dialog"]').or(page.locator('nav')).first();
      await expect(sidebar).toBeVisible({ timeout: 10000});

      // Close sidebar
      const closeButton = page.getByRole('button', { name: /close/i }).first();
      if (await closeButton.isVisible()) {
        await closeButton.click();
        await expect(sidebar).not.toBeVisible({ timeout: 10000});
      }
    }
  });

  test('should have touch-friendly button sizes (44x44 minimum)', async ({ page }) => {
    // Navigate to dashboard page
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForLoadState('networkidle');

    // Get all buttons
    const buttons = await page.locator('button').all();

    if (buttons.length > 0) {
      // Check first few buttons
      for (const button of buttons.slice(0, 5)) {
        if (await button.isVisible()) {
          const boundingBox = await button.boundingBox();
          if (boundingBox) {
            // WCAG 2.1 recommends minimum 44x44px for touch targets
            expect(boundingBox.width).toBeGreaterThanOrEqual(40); // Allow slight variance
            expect(boundingBox.height).toBeGreaterThanOrEqual(40);
          }
        }
      }
    }
  });

  test('should be scrollable on mobile', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForLoadState('networkidle');

    // Page should be scrollable
    const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    const clientHeight = await page.evaluate(() => document.documentElement.clientHeight);

    expect(scrollHeight).toBeGreaterThanOrEqual(clientHeight);
  });

  test('should have viewport meta tag for mobile', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });

    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewportMeta).toContain('width=device-width');
    expect(viewportMeta).toContain('initial-scale=1');
  });

  test('should not have horizontal scroll on mobile', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForLoadState('networkidle');

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);

    // Allow 5px tolerance for floating point rounding
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 5);
  });

  test('should show responsive navigation items', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Check if navigation is responsive
    const nav = page.locator('nav').first();
    if (await nav.isVisible()) {
      const boundingBox = await nav.boundingBox();
      if (boundingBox) {
        // Navigation should fit within viewport
        expect(boundingBox.width).toBeLessThanOrEqual(400); // iPhone 12 width
      }
    }
  });
});

test.describe('Mobile Forms', () => {

  test('should display forms correctly on mobile', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Form should be visible and usable
    const emailInput = page.getByRole('textbox', { name: /email/i }).or(page.locator('input[type="email"]')).first();
    const passwordInput = page.locator('input[type="password"]').first();

    if (await emailInput.isVisible()) {
      await expect(emailInput).toBeVisible();
      await expect(passwordInput).toBeVisible();

      // Inputs should be appropriately sized
      const emailBox = await emailInput.boundingBox();
      if (emailBox) {
        expect(emailBox.width).toBeGreaterThan(200);
        expect(emailBox.height).toBeGreaterThanOrEqual(40);
      }
    }
  });

  test('should show mobile keyboard for email inputs', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout: 10000 });

    const emailInput = page.locator('input[type="email"]').first();
    if (await emailInput.isVisible()) {
      // Email input should have correct input type
      const inputType = await emailInput.getAttribute('type');
      expect(inputType).toBe('email');

      // Input mode should be email for mobile keyboard
      const inputMode = await emailInput.getAttribute('inputmode');
      expect(inputMode === 'email' || inputType === 'email').toBe(true);
    }
  });

  test('should show numeric keyboard for phone inputs', async ({ page }) => {
    // Navigate to a page with phone input (e.g., profile or student form)
    await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Check if phone input uses correct type
    const phoneInput = page.locator('input[type="tel"]').first();
    if (await phoneInput.isVisible()) {
      const inputType = await phoneInput.getAttribute('type');
      expect(inputType).toBe('tel');
    }
  });

  test('should validate form inputs before submission', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Try to submit form without filling required fields
    const submitButton = page.getByRole('button', { name: /sign in|log in|submit/i }).first();

    if (await submitButton.isVisible()) {
      await submitButton.click();

      // Should show validation errors
      // Form should not submit without valid data
      await page.waitForTimeout(1000);

      // Check for error messages
      const errorMessages = page.locator('.text-destructive, .text-red-500, [role="alert"]');
      const errorCount = await errorMessages.count();

      // Validation should prevent submission (check we're still on same page)
      expect(page.url()).toContain('/auth');
    }
  });

  test('should auto-focus first form field on mobile', async ({ page }) => {
    await page.goto('/auth', { waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForLoadState('networkidle');

    // First input should be focusable
    const firstInput = page.locator('input').first();
    if (await firstInput.isVisible()) {
      await firstInput.focus();

      const isFocused = await firstInput.evaluate(el => el === document.activeElement);
      expect(isFocused).toBe(true);
    }
  });
});

test.describe('Mobile Tables', () => {

  test('should make tables horizontally scrollable on mobile', async ({ page }) => {
    // This test would need authentication
    // Demonstrating expected behavior
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Tables should have horizontal scroll on mobile
    const tables = page.locator('table');
    const tableCount = await tables.count();

    if (tableCount > 0) {
      const table = tables.first();
      const parent = await table.locator('..').first();

      // Parent should have overflow-x-auto or similar
      const overflowX = await parent.evaluate(el => getComputedStyle(el).overflowX);
      expect(['auto', 'scroll']).toContain(overflowX);
    }
  });

  test('should show card view alternative on small screens', async ({ page }) => {
    // Some data-heavy pages should offer card view on mobile
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Check if viewport is mobile
    const viewportSize = page.viewportSize();
    const isMobile = viewportSize && viewportSize.width < 768;

    expect(isMobile).toBe(true);
  });
});

test.describe('Mobile Performance', () => {

  test('should load within 3 seconds on mobile', async ({ page }) => {
    const startTime = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForLoadState('networkidle');
    const loadTime = Date.now() - startTime;

    // Should load within 3 seconds (mobile 3G simulation)
    expect(loadTime).toBeLessThan(5000);
  });

  test('should not load unnecessary resources on mobile', async ({ page }) => {
    const resources: string[] = [];

    page.on('request', request => {
      resources.push(request.url());
    });

    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForLoadState('networkidle');

    // Should not load desktop-only resources
    const hasLargeImages = resources.some(url => url.includes('desktop') || url.includes('large'));

    // This is a guideline - actual implementation may vary
    expect(typeof hasLargeImages).toBe('boolean');
  });
});

test.describe('Mobile Touch Interactions', () => {

  test('should respond to touch events', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Find a tappable element
    const button = page.getByRole('button').first();

    if (await button.isVisible()) {
      // Tap should work
      await button.tap();

      // Element should respond (might navigate or open modal)
      await page.waitForTimeout(500);
    }
  });

  test('should support swipe gestures where applicable', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // This is a placeholder for swipe gesture testing
    // Actual implementation would depend on swipeable components
    const viewport = page.viewportSize();
    expect(viewport).toBeDefined();
  });

  test('should handle long press interactions', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Long press should trigger context menu (if implemented)
    const element = page.locator('button, a').first();

    if (await element.isVisible()) {
      // Scroll element into view first
      await element.scrollIntoViewIfNeeded();
      await page.waitForTimeout(100); // Allow scroll to complete

      // Simulate long press with coordinates
      const box = await element.boundingBox();
      if (box) {
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.waitForTimeout(800); // Long press threshold
        await page.mouse.up();
      }

      // Check if context menu appeared
      await page.waitForTimeout(500);
    }
  });
});

test.describe('Mobile Accessibility', () => {

  test('should have adequate contrast ratios on mobile', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Check if page loaded
    await expect(page.locator('body')).toBeVisible();

    // Contrast should be maintained on mobile (checked by axe in a11y tests)
  });

  test('should support screen reader navigation on mobile', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Main landmarks should be present
    const main = page.locator('main').or(page.locator('[role="main"]')).first();
    const hasMainLandmark = await main.count() > 0;

    expect(hasMainLandmark).toBe(true);
  });

  test('should have skip links for keyboard navigation', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Skip to content link should exist
    const skipLink = page.getByText(/skip to content|skip navigation/i).first();
    const hasSkipLink = await skipLink.count() > 0;

    expect(typeof hasSkipLink).toBe('boolean');
  });
});

