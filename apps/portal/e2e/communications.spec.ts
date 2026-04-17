import { test, expect } from '@playwright/test';

/**
 * Communications E2E Tests
 *
 * Covers teacher-parent messaging and school broadcasts (announcements/SMS).
 * Without real Supabase auth, protected routes redirect. These smoke tests
 * verify that messaging and broadcast routes mount without runtime errors.
 */
test.describe('Communications Flow', () => {
  test.describe('Authenticated communications routes', () => {
    test.beforeEach(async ({ page }) => {
      // Set mock auth state for teacher (teacher-parent messaging)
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

    // E2E-COMMS-01: Teacher-parent messaging (inbox + teacher messages)
    test('teacher messages page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/teacher/messages');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    // E2E-COMMS-02: School-wide broadcast (announcements/SMS broadcast)
    test('announcements broadcast page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/communication/announcements');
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
    test('unauthenticated access to /communication redirects away', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());
      await page.context().clearCookies();

      await page.goto('/communication');
      await page.waitForTimeout(3000);

      const finalUrl = page.url();
      const pathname = new URL(finalUrl).pathname;
      const isRedirectedAway = pathname !== '/communication' && pathname !== '/communication/';
      expect(
        isRedirectedAway,
        `Expected redirect away from /communication, got: ${finalUrl}`,
      ).toBe(true);
    });
  });
});
