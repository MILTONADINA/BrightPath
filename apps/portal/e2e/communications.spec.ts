import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';

/**
 * Communications E2E Tests
 *
 * Covers teacher-parent messaging and school broadcasts (announcements/SMS).
 * Authenticated cases use real role credentials and prove the target view
 * mounted before evaluating runtime errors.
 */
test.describe('Communications Flow', () => {
  test.describe('Authenticated communications routes', () => {
    test.describe('teacher principal', () => {
      // skip-ledger: users-S1
      test.skip(!authRequirements.teacher.available, authRequirements.teacher.notVerified);

      test('teacher messages page renders without crashing', async ({ teacherPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        await page.goto('/teacher/messages', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/teacher/messages', /send messages/i);
        expect(realPageErrors(errors)).toHaveLength(0);
      });
    });

    test.describe('admin principal', () => {
      // skip-ledger: users-S1
      test.skip(!authRequirements.admin.available, authRequirements.admin.notVerified);

      test('announcements broadcast page renders without crashing', async ({ adminPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        await page.goto('/communication/announcements', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/communication/announcements', /^announcements$/i);
        expect(realPageErrors(errors)).toHaveLength(0);
      });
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
