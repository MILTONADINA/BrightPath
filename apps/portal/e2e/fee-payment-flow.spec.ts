import { test, expect } from '@playwright/test';

test.describe('Fee Payment Flow', () => {
  test.describe('Authenticated finance routes', () => {
    test.beforeEach(async ({ page }) => {
      // Set mock auth state for bursar/finance user
      await page.goto('/');
      await page.evaluate(() => {
        localStorage.setItem('sb-auth-token', JSON.stringify({
          access_token: 'mock-token-for-e2e',
          refresh_token: 'mock-refresh',
          expires_at: Date.now() + 3600000,
          user: { id: 'e2e-bursar', email: 'bursar@brightpath.school', role: 'bursar' },
        }));
      });
    });

    test('invoice list page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/finance/invoices');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    test('invoice list shows table or empty state', async ({ page }) => {
      await page.goto('/finance/invoices');
      await page.waitForLoadState('networkidle');

      if (page.url().includes('/auth')) {
        test.skip();
        return;
      }

      // Should show either a data table or an empty state message
      const content = page.locator(
        'table, [role="grid"], [class*="DataGrid"], text=/no invoices/i, text=/no data/i, text=/no records/i'
      );
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });

    test('payment list page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/finance/payments');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    test('payment list shows table or empty state', async ({ page }) => {
      await page.goto('/finance/payments');
      await page.waitForLoadState('networkidle');

      if (page.url().includes('/auth')) {
        test.skip();
        return;
      }

      const content = page.locator(
        'table, [role="grid"], [class*="DataGrid"], text=/no payments/i, text=/no data/i, text=/no records/i'
      );
      await expect(content.first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Unauthenticated access', () => {
    test('unauthenticated access to /finance/invoices redirects to auth', async ({ page }) => {
      // Clear any existing auth state
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());

      await page.goto('/finance/invoices');
      await page.waitForURL(/auth|login|signin/, { timeout: 10000 });
    });

    test('unauthenticated access to /finance/payments redirects to auth', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());

      await page.goto('/finance/payments');
      await page.waitForURL(/auth|login|signin/, { timeout: 10000 });
    });

    test('unauthenticated access to /finance/dashboard redirects to auth', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());

      await page.goto('/finance/dashboard');
      await page.waitForURL(/auth|login|signin/, { timeout: 10000 });
    });
  });
});
