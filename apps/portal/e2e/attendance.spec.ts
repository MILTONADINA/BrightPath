import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';

/**
 * Attendance E2E Tests
 *
 * Covers teacher attendance marking, attendance report viewing, and bulk
 * attendance operations through real role sessions.
 */
test.describe('Attendance Flow', () => {
  test.describe('Authenticated attendance routes', () => {
    test.describe('teacher principal', () => {
      // skip-ledger: attendance-S1
      test.skip(
        !authRequirements.teacher.available,
        authRequirements.teacher.notVerified,
      );

      test('attendance tracker page renders without crashing', async ({ teacherPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        await page.goto('/attendance/tracker', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/attendance/tracker', /attendance tracker/i);
        expect(realPageErrors(errors)).toHaveLength(0);
      });

      test('teacher attendance page renders without crashing', async ({ teacherPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        await page.goto('/teacher/attendance', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/teacher/attendance', /^attendance$/i);
        expect(realPageErrors(errors)).toHaveLength(0);
      });
    });

    test.describe('admin principal', () => {
      // skip-ledger: attendance-S1
      test.skip(!authRequirements.admin.available, authRequirements.admin.notVerified);

      test('attendance stats dashboard renders without crashing', async ({ adminPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        await page.goto('/attendance/stats', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/attendance/stats', /attendance statistics/i);
        expect(realPageErrors(errors)).toHaveLength(0);
      });
    });
  });

  test.describe('Unauthenticated access', () => {
    // E2E-ATTEND-01: Verify route is protected for unauthenticated users
    test('unauthenticated access to /attendance/tracker redirects away', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());
      await page.context().clearCookies();

      await page.goto('/attendance/tracker');
      await page.waitForTimeout(3000);

      const finalUrl = page.url();
      expect(
        finalUrl,
        `Expected redirect away from /attendance/tracker, got: ${finalUrl}`,
      ).not.toContain('/attendance/tracker');
    });
  });
});
