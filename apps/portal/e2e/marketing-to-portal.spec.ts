import { test, expect } from '@playwright/test';

test.describe('Marketing Site to Portal Flow', () => {
  test('marketing homepage loads without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);
  });

  test('marketing page has a Get Started CTA', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const cta = page.locator(
      'a:has-text("Get Started"), button:has-text("Get Started"), a:has-text("Start Free"), button:has-text("Start Free"), a:has-text("Try Free"), button:has-text("Sign Up")'
    );
    await expect(cta.first()).toBeVisible({ timeout: 10000 });
  });

  test('Get Started CTA links to auth or portal signup', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const cta = page.locator(
      'a:has-text("Get Started"), button:has-text("Get Started"), a:has-text("Start Free"), button:has-text("Start Free"), a:has-text("Try Free"), button:has-text("Sign Up")'
    );

    const firstCta = cta.first();
    await expect(firstCta).toBeVisible({ timeout: 10000 });

    // Check href attribute if it's a link
    const tagName = await firstCta.evaluate(el => el.tagName.toLowerCase());
    if (tagName === 'a') {
      const href = await firstCta.getAttribute('href');
      expect(href).toMatch(/auth|signup|register|app\.brightpath/i);
    } else {
      // If it's a button, click and verify navigation
      await firstCta.click();
      await page.waitForLoadState('networkidle');
      expect(page.url()).toMatch(/auth|signup|register|onboarding/i);
    }
  });

  test('clicking Get Started leads to a page with a login form', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const cta = page.locator(
      'a:has-text("Get Started"), button:has-text("Get Started"), a:has-text("Start Free"), button:has-text("Start Free"), a:has-text("Try Free"), button:has-text("Sign Up")'
    );

    await cta.first().click();
    await page.waitForLoadState('networkidle');

    // Verify an auth form renders (login or signup)
    const authForm = page.locator(
      'input[type="email"], input[name="email"], form, input[type="password"]'
    );
    await expect(authForm.first()).toBeVisible({ timeout: 10000 });
  });

  test('marketing page has navigation links', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Marketing site should have typical nav links
    const nav = page.locator('nav, [role="navigation"], header');
    await expect(nav.first()).toBeVisible({ timeout: 10000 });
  });
});
