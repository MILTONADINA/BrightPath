import { test, expect } from '@playwright/test';

/**
 * Notifications E2E Tests
 *
 * Covers email notifications, push notifications, and in-app notifications.
 * Without real Supabase auth, protected routes redirect. These smoke tests
 * verify the routes exist and the notification center/preferences pages mount.
 */
test.describe('Notifications Flow', () => {
  test.describe('Authenticated notifications routes', () => {
    test.beforeEach(async ({ page }) => {
      // Set mock auth state
      await page.goto('/');
      await page.evaluate(() => {
        localStorage.setItem('sb-auth-token', JSON.stringify({
          access_token: 'mock-token-for-e2e',
          refresh_token: 'mock-refresh',
          expires_at: Date.now() + 3600000,
          user: { id: 'e2e-user', email: 'user@example.com', role: 'school_admin' },
        }));
      });
    });

    // E2E-NOTIF-01: Email notification preferences
    test('notification preferences page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/settings/notifications');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    // E2E-NOTIF-02: Push notifications (system notifications dashboard)
    test('system notifications dashboard renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/admin/system-notifications');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    // E2E-NOTIF-03: In-app notification center
    test('notification center renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/notifications');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });
  });

  test.describe('Unauthenticated access', () => {
    test('unauthenticated access to /notifications redirects away', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());
      await page.context().clearCookies();

      await page.goto('/notifications');
      await page.waitForTimeout(3000);

      const finalUrl = page.url();
      expect(
        finalUrl,
        `Expected redirect away from /notifications, got: ${finalUrl}`,
      ).not.toContain('/notifications');
    });
  });
});
