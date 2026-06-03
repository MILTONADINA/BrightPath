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

  test('landing page has clear CTAs for signup or signin', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Landing page has 3 CTAs: Admin signup, Invitation, Sign In
    const cta = page.locator(
      'a:has-text("Set Up"), a:has-text("Sign In"), a:has-text("Invitation"), button:has-text("Set Up"), button:has-text("Sign In"), a:has-text("Get Started"), button:has-text("Get Started")'
    );
    await expect(cta.first()).toBeVisible({ timeout: 15000 });
  });

  test('Sign In button navigates to auth page', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const signIn = page.locator('button:has-text("Sign In"), a:has-text("Sign In"), a[href="/auth"]');
    await expect(signIn.first()).toBeVisible({ timeout: 15000 });

    await signIn.first().click();
    await page.waitForTimeout(2000);
    expect(page.url()).toContain('/auth');
  });

  test('clicking Sign In leads to a page with a login form', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const signIn = page.locator('button:has-text("Sign In"), a:has-text("Sign In"), a[href="/auth"]');
    await signIn.first().click();
    await page.waitForTimeout(2000);

    // Auth page should have email and password fields
    const authForm = page.locator('#email-login, #password, form');
    await expect(authForm.first()).toBeVisible({ timeout: 15000 });
  });

  test('landing page has visible content and links', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Landing page should have visible text content (headings, links, or cards)
    const content = page.locator('h1, h2, h3, [class*="Card"], [class*="MuiCard"], a[href]');
    await expect(content.first()).toBeVisible({ timeout: 15000 });
  });
});
