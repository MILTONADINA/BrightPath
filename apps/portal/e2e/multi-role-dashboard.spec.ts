import type { Page } from '@playwright/test';
import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';

async function assertDashboard(page: Page, route: string, heading: RegExp) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, route, heading);
  expect(realPageErrors(errors)).toHaveLength(0);
}

test.describe('Multi-Role Dashboard Stability', () => {
  const protectedRoutes = [
    '/admin/dashboard',
    '/teacher/home',
    '/parent/home',
    '/student/home',
    '/finance/dashboard',
  ];

  for (const route of protectedRoutes) {
    test(`unauthenticated ${route} redirects gracefully`, async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
      await page.context().clearCookies();
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect.poll(() => new URL(page.url()).pathname).not.toBe(route);
    });
  }

  test.describe('admin dashboard', () => {
    test.skip(!authRequirements.admin.available, authRequirements.admin.notVerified);
    test('renders for a real admin session', async ({ adminPage }) => {
      await assertDashboard(adminPage, '/admin/dashboard', /admin dashboard/i);
    });
  });

  test.describe('teacher dashboard', () => {
    test.skip(!authRequirements.teacher.available, authRequirements.teacher.notVerified);
    test('renders for a real teacher session', async ({ teacherPage }) => {
      await assertDashboard(teacherPage, '/teacher/home', /teacher dashboard/i);
    });
  });

  test.describe('parent dashboard', () => {
    test.skip(!authRequirements.parent.available, authRequirements.parent.notVerified);
    test('renders for a real parent session', async ({ parentPage }) => {
      await assertDashboard(parentPage, '/parent/home', /parent dashboard/i);
    });
  });

  test.describe('student dashboard', () => {
    test.skip(!authRequirements.student.available, authRequirements.student.notVerified);
    test('renders for a real student session', async ({ studentPage }) => {
      await assertDashboard(studentPage, '/student/home', /student home|welcome back/i);
    });
  });

  test.describe('finance dashboard', () => {
    test.skip(!authRequirements.finance.available, authRequirements.finance.notVerified);
    test('renders for a real finance session', async ({ financePage }) => {
      await assertDashboard(financePage, '/finance/dashboard', /finance dashboard/i);
    });
  });
});
