import type { Page } from '@playwright/test';
import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';

// Set E2E_BACKEND_URL (e.g. the staging API base) to run the backend-dependent
// enrolment tests. Unset, they skip with an explicit reason rather than
// pretending to be covered.
const BACKEND_AVAILABLE = Boolean(process.env.E2E_BACKEND_URL);
const NEEDS_BACKEND = 'NOT VERIFIED: requires a reachable backend — set E2E_BACKEND_URL to run';

async function assertAdminRoute(page: Page, route: string, heading: RegExp) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, route, heading);
  expect(realPageErrors(errors)).toHaveLength(0);
}

/**
 * Student Enrollment E2E Tests
 *
 * Covers protected student-management route access plus the add-student form's
 * entry and validation behavior. It deliberately does not label route-render
 * checks as completed create, edit, search, or import mutations. Protected-route
 * assertions use a real Supabase session established by the production sign-in
 * form. Missing admin credentials or backend access report NOT VERIFIED.
 */
test.describe('Student Enrollment Flow', () => {
  test.describe('authenticated admin routes', () => {
    // The admin screens below are admitted by the `admin` role label (roles-admin.ts), not by a grant. The
    // runner's E2E_ADMIN_* is the grant-only step-up administrator, whose home is /admin/role-grants, so those
    // screens use the seeded role-holder (auth-principals.ts `seededAdmin`). One gate covers both principals:
    // the group is NOT VERIFIED unless both are available.
    // skip-ledger: students-S1
    test.skip(
      !authRequirements.admin.available || !authRequirements.seededAdmin.available,
      authRequirements.admin.available ? authRequirements.seededAdmin.notVerified : authRequirements.admin.notVerified,
    );

    test('student list renders for a real admin session', async ({ adminPage }) => {
      await assertAdminRoute(adminPage, '/students', /student management|student totals unavailable/i);
    });

    test('enrollment manager renders for a real admin session', async ({ seededAdminPage }) => {
      await assertAdminRoute(seededAdminPage, '/admin/enrollments', /enrollment manager/i);
    });

    test('admin enrollment renders for a real admin session', async ({ seededAdminPage }) => {
      await assertAdminRoute(seededAdminPage, '/admin/enrollment', /^enrollment$/i);
    });

    test('student bulk import renders for a real admin session', async ({ seededAdminPage }) => {
      await assertAdminRoute(
        seededAdminPage,
        '/admin/student-import',
        /student bulk import|student totals unavailable/i,
      );
    });
  });

  // The public control proves /students remains protected.
  test('unauthenticated access to /students redirects away', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.context().clearCookies();

    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => new URL(page.url()).pathname).not.toBe('/students');
  });
});

// ----------------------------------------------------------------------
// Tests that require:
//   - an authenticated session     ← provided by auth.fixture.ts
//   - a tenant + organization for the configured admin principal
//   - a school under that tenant
//   - an `admin` user_role bound to that school's organization_id
//   - a reachable backend serving /students
//
// They run only when both the admin credential pair and E2E_BACKEND_URL are
// supplied. Either absent prerequisite is reported explicitly as NOT VERIFIED.
// ----------------------------------------------------------------------
test.describe('Student Enrollment Flow (authenticated backend)', () => {
  // skip-ledger: students-S1
  test.skip(!authRequirements.admin.available, authRequirements.admin.notVerified);
  // skip-ledger: students-S1
  test.skip(!BACKEND_AVAILABLE, NEEDS_BACKEND);

  test('add student button is visible on students page', async ({ adminPage: page }) => {
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(page, '/students', /student management/i);

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student"), a:has-text("Add Student")'
    );
    await expect(addButton.first()).toBeVisible({ timeout: 10000 });
  });

  test('student enrollment form renders required fields', async ({ adminPage: page }) => {
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(page, '/students', /student management/i);

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student")'
    );
    await addButton.first().click();

    const firstNameField = page.locator(
      'input[name="firstName"], input[name="first_name"], label:has-text("First Name") + input, label:has-text("First Name")'
    );
    const lastNameField = page.locator(
      'input[name="lastName"], input[name="last_name"], label:has-text("Last Name") + input, label:has-text("Last Name")'
    );

    await expect(firstNameField.first()).toBeVisible({ timeout: 10000 });
    await expect(lastNameField.first()).toBeVisible({ timeout: 10000 });
  });

  test('student enrollment form validates required fields', async ({ adminPage: page }) => {
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await page.goto('/students', { waitUntil: 'domcontentloaded' });
    await expectAuthenticatedView(page, '/students', /student management/i);

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student")'
    );
    await addButton.first().click();

    const submitButton = page.locator(
      'button[type="submit"], button:has-text("Save"), button:has-text("Submit"), button:has-text("Enroll")'
    );
    await submitButton.first().click();

    const validationError = page.locator(
      '.MuiFormHelperText-root, [role="alert"], [class*="error"], text=/required|invalid/i'
    );
    await expect(validationError.first()).toBeVisible({ timeout: 5000 });
  });
});
