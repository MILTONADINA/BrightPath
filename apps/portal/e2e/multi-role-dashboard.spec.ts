import type { Page } from '@playwright/test';
import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';
import { portalRouteInBuild } from '../src/routes/release-profile-routes';

// playwright.config.ts serves the `vite build` output (mode `production`) when
// E2E_SERVE_BUILD or E2E_REQUIRE_SERVICE_WORKER is true; otherwise it runs the
// Vite dev server (mode `development`).
const E2E_BUILD_MODE =
  process.env.E2E_SERVE_BUILD === 'true' || process.env.E2E_REQUIRE_SERVICE_WORKER === 'true'
    ? 'production'
    : 'development';

// The protected routes, each with the heading its role screen shows a real
// session (the dashboard tests below).
// The learner greeting is "Welcome back, <name>!"; the comma keeps it apart
// from the sign-in page's own "Welcome back" heading.
const ROLE_CONTENT_HEADING: Readonly<Record<string, RegExp>> = {
  '/admin/dashboard': /admin dashboard/i,
  '/teacher/home': /teacher dashboard/i,
  '/parent/home': /parent dashboard/i,
  '/student/home': /student home|welcome back,/i,
  '/finance/dashboard': /finance dashboard/i,
};

async function assertDashboard(page: Page, route: string, heading: RegExp) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, route, heading);
  expect(realPageErrors(errors)).toHaveLength(0);
}

test.describe('Multi-Role Dashboard Stability', () => {
  for (const [route, roleHeading] of Object.entries(ROLE_CONTENT_HEADING)) {
    // Which answer is correct depends on whether this build mounts the route.
    // A release build leaves /parent/* and /student/* out of
    // FIRST_SCHOOL_PORTAL_V1, and feature 13 says "Absent routes answer like
    // unknown routes (`404`)": the anonymous visitor gets the same not-found
    // page that every unknown path gets, never a sign-in redirect that would confirm
    // the route exists. Where the route is mounted, the guard sends the
    // anonymous visitor to sign-in. Either way no role content is shown.
    const absentFromBuild = !portalRouteInBuild(route, E2E_BUILD_MODE);
    test(`unauthenticated ${route} redirects gracefully`, async ({ page }) => {
      // ADR-005: "signed out" is the BFF's answer, not the absence of a
      // browser-held provider session. Gate [32] runs no backend (its preview
      // proxy turns /api into 500 = BFF unavailable), so the server's anonymous
      // answer is fulfilled here: 401 for the session status and every other
      // /api call a caller without a session makes.
      const statusChecks: string[] = [];
      const providerCalls: string[] = [];
      page.on('request', (request) => {
        if (/\/auth\/v1\/|supabase\.(?:co|in)\//.test(request.url())) providerCalls.push(request.url());
      });
      await page.route(/\/api\/v1\//, (fulfilled) => {
        if (/\/api\/v1\/auth\/web-session\/status(?:\?|$)/.test(fulfilled.request().url())) {
          statusChecks.push(fulfilled.request().url());
        }
        return fulfilled.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'AUTH.SESSION.ABSENT' }),
        });
      });
      await page.goto('/');
      await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
      await page.context().clearCookies();
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      if (absentFromBuild) {
        // Same answer as navigation.spec's unknown-route test, on the typed path.
        await expect(page.getByRole('heading', { name: '404', exact: true })).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText('Page not found', { exact: true })).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(new URL(page.url()).pathname, 'an absent route is not redirected to sign-in').toBe(route);
        await expect(page.locator('#password'), 'no sign-in form on an absent route').toHaveCount(0);
      } else {
        // 15 s like the not-found branch: a Vite dev server compiles each lazy route chunk on first request.
        await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBe('/auth');
        // The redirect was decided by the server's session answer, never by the provider.
        expect(statusChecks.length, 'the portal must ask the BFF whether a session exists').toBeGreaterThan(0);
      }
      await expect(page.getByRole('heading', { name: roleHeading }), 'no role content for an anonymous visitor').toHaveCount(0);
      expect(providerCalls, 'the portal must never call the identity provider').toEqual([]);
    });
  }

  test.describe('admin dashboard', () => {
    // The role-holding seeded administrator (user_roles label `admin`), never E2E_ADMIN_*: the runner's
    // E2E_ADMIN_* is the invited step-up administrator, a grant-only principal whose home is
    // /admin/role-grants (feature 21 FR-019, OWNER-GRANT-001 Option A). auth-principals.ts `seededAdmin`.
    // skip-ledger: users-S1
    test.skip(!authRequirements.seededAdmin.available, authRequirements.seededAdmin.notVerified);
    test('renders for a real admin session', async ({ seededAdminPage }) => {
      await assertDashboard(seededAdminPage, '/admin/dashboard', /admin dashboard/i);
    });
  });

  test.describe('teacher dashboard', () => {
    // skip-ledger: users-S1
    test.skip(!authRequirements.teacher.available, authRequirements.teacher.notVerified);
    test('renders for a real teacher session', async ({ teacherPage }) => {
      await assertDashboard(teacherPage, '/teacher/home', /teacher dashboard/i);
    });
  });

  test.describe('parent dashboard', () => {
    // skip-ledger: users-S1
    test.skip(!authRequirements.parent.available, authRequirements.parent.notVerified);
    test('renders for a real parent session', async ({ parentPage }) => {
      await assertDashboard(parentPage, '/parent/home', /parent dashboard/i);
    });
  });

  test.describe('student dashboard', () => {
    // skip-ledger: users-S1
    test.skip(!authRequirements.student.available, authRequirements.student.notVerified);
    test('renders for a real student session', async ({ studentPage }) => {
      await assertDashboard(studentPage, '/student/home', /student home|welcome back/i);
    });
  });

  test.describe('finance dashboard', () => {
    // skip-ledger: users-S1
    test.skip(!authRequirements.finance.available, authRequirements.finance.notVerified);
    test('renders for a real finance session', async ({ financePage }) => {
      await assertDashboard(financePage, '/finance/dashboard', /finance dashboard/i);
    });
  });
});
