import { test, expect } from '@playwright/test';

/**
 * Academic E2E Tests
 *
 * Covers grade entry, report card generation, and grade publishing flows.
 * Without real Supabase auth, protected routes redirect to /. These smoke
 * tests verify the routes exist and the pages mount without runtime errors.
 */
test.describe('Academic Flow', () => {
  test.describe('Authenticated academic routes', () => {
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

    // E2E-ACADEMIC-01: Teacher enters grades for an assessment
    test('teacher grade entry page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/teacher/grade-entry');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    // E2E-ACADEMIC-02: Admin/teacher generates a report card
    test('report cards generator page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/grades/report-cards');
      await page.waitForLoadState('networkidle');

      const realErrors = errors.filter(e =>
        !e.includes('ResizeObserver') &&
        !e.includes('Loading chunk') &&
        !e.includes('Failed to fetch')
      );
      expect(realErrors).toHaveLength(0);
    });

    // E2E-ACADEMIC-03: Principal/admin publishes grades (grade verification gate)
    test('grade verification page renders without crashing', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto('/grading/verification');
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
    test('unauthenticated access to /teacher/grade-entry redirects away', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => localStorage.clear());
      await page.context().clearCookies();

      await page.goto('/teacher/grade-entry');
      await page.waitForTimeout(3000);

      const finalUrl = page.url();
      expect(
        finalUrl,
        `Expected redirect away from /teacher/grade-entry, got: ${finalUrl}`,
      ).not.toContain('/teacher/grade-entry');
    });
  });
});
