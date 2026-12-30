import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';

/**
 * Notifications E2E Tests
 *
 * Covers email notifications, push notifications, and in-app notifications.
 * Authenticated cases use a real admin principal and prove each protected view
 * mounted before evaluating runtime errors.
 */
test.describe('Notifications Flow', () => {
  test.describe('Authenticated notifications routes', () => {
    // skip-ledger: users-S1
    test.skip(!authRequirements.admin.available, authRequirements.admin.notVerified);

    // E2E-NOTIF-01: Email notification preferences
    test('notification preferences page renders without crashing', async ({ adminPage: page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/settings/notifications', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/settings/notifications', /notification preferences/i);

      expect(realPageErrors(errors)).toHaveLength(0);
    });

    // E2E-NOTIF-02: Push notifications (system notifications dashboard)
    test('system notifications dashboard renders without crashing', async ({ adminPage: page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/admin/system-notifications', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/admin/system-notifications', /system notifications/i);

      expect(realPageErrors(errors)).toHaveLength(0);
    });

    // E2E-NOTIF-03: In-app notification center
    test('notification center renders without crashing', async ({ adminPage: page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/notifications', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/notifications', /notification center/i);

      expect(realPageErrors(errors)).toHaveLength(0);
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
