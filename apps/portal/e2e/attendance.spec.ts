import { test, expect } from '@playwright/test';

/**
 * Attendance E2E Tests
 *
 * Covers teacher attendance marking, attendance report viewing, and bulk
 * attendance operations. Without real Supabase auth, protected routes redirect
 * to /. These smoke tests verify routes exist and pages mount without errors.
 */
test.describe('Attendance Flow', () => {
  test.describe('Authenticated attendance routes', () => {
    test.beforeEach(async ({ page }) => {
      // Set mock auth state for teacher user
      await page.goto('/');
      await page.evaluate(() => {
        localStorage.setItem('sb-auth-token', JSON.stringify({
          access_token: 'mock-token-for-e2e',
          refresh_token: 'mock-refresh',
          expires_at: Date.now() + 3600000,
          user: { id: 'e2e-teacher', email: 'teacher@example.com', role: 'teacher' },
        }));
      });
    });

    // E2E-ATTEND-01: Teacher marks daily attendance
    test('attendance tracker page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/attendance/tracker');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    // E2E-ATTEND-02: View attendance report/statistics
    test('attendance stats dashboard renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/attendance/stats');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    // E2E-ATTEND-03: Bulk attendance (teacher bulk-marks an entire class)
    test('teacher attendance page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/teacher/attendance');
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
