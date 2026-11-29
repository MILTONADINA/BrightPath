import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';

/**
 * Academic E2E Tests
 *
 * Covers grade entry, report card generation, and grade publishing flows.
 * Authenticated cases sign in through the production form. Missing role
 * credentials are reported as NOT VERIFIED rather than simulated in storage.
 */
test.describe('Academic Flow', () => {
  test.describe('Authenticated academic routes', () => {
    test.describe('teacher principal', () => {
      // skip-ledger: academic-S1
      test.skip(
        !authRequirements.teacher.available,
        authRequirements.teacher.notVerified,
      );

      // E2E-ACADEMIC-01: Teacher enters grades for an assessment
      test('teacher grade entry page renders without crashing', async ({ teacherPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));

        await page.goto('/teacher/grade-entry', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/teacher/grade-entry', /grade entry/i);

        expect(realPageErrors(errors)).toHaveLength(0);
      });

      // E2E-ACADEMIC-02: Teacher generates a report card
      test('report cards generator page renders without crashing', async ({ teacherPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));

        await page.goto('/grades/report-cards', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/grades/report-cards', /report cards generator/i);

        expect(realPageErrors(errors)).toHaveLength(0);
      });
    });

    test.describe('admin principal', () => {
      // skip-ledger: academic-S1
      test.skip(
        !authRequirements.admin.available,
        authRequirements.admin.notVerified,
      );

      // E2E-ACADEMIC-03: Principal/admin publishes grades
      test('grade verification page renders without crashing', async ({ adminPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));

        await page.goto('/grading/verification', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/grading/verification', /grade verification/i);

        expect(realPageErrors(errors)).toHaveLength(0);
      });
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
