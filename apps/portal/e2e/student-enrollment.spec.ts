import type { Page } from '@playwright/test';
import { authRequirements, test, expect } from './auth.fixture';
import { expectAuthenticatedView, realPageErrors } from './authenticated-view';

/** Readiness is the protected screen's real same-origin read, not an unused environment boolean. */
async function openStudentFormTarget(page: Page) {
  const ready = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      new URL(response.url()).pathname === '/api/v1/students'
  );
  await page.goto('/students', { waitUntil: 'domcontentloaded' });
  const response = await ready;
  expect(response.status(), 'the authenticated student target must be ready').toBe(200);
  await expectAuthenticatedView(page, '/students', /student management/i);
}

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
      authRequirements.admin.available
        ? authRequirements.seededAdmin.notVerified
        : authRequirements.admin.notVerified
    );

    test('student list renders for a real admin session', async ({ adminPage }) => {
      await assertAdminRoute(
        adminPage,
        '/students',
        /student management|student totals unavailable/i
      );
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
        /student bulk import|student totals unavailable/i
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
// The principal gate stays genuine; each form test checks the actual student read.
// ----------------------------------------------------------------------
test.describe('Student Enrollment Flow (authenticated backend)', () => {
  // skip-ledger: students-S1
  test.skip(!authRequirements.admin.available, authRequirements.admin.notVerified);

  test('add student button is visible on students page', async ({ adminPage: page }) => {
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await openStudentFormTarget(page);

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student"), a:has-text("Add Student")'
    );
    await expect(addButton.first()).toBeVisible({ timeout: 10000 });
  });

  test('student enrollment form renders required fields', async ({ adminPage: page }) => {
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await openStudentFormTarget(page);

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student")'
    );
    await addButton.first().click();

    const dialog = page.getByRole('dialog', { name: 'Add New Student' });
    // StudentDialog captures a full name and admission number, not separate name fields.
    await expect(dialog.getByRole('textbox', { name: 'Full Name', exact: false })).toBeVisible();
    await expect(
      dialog.getByRole('textbox', { name: 'Admission Number', exact: false })
    ).toBeVisible();
  });

  test('student enrollment form validates required fields', async ({ adminPage: page }) => {
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await openStudentFormTarget(page);

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student")'
    );
    await addButton.first().click();

    const dialog = page.getByRole('dialog', { name: 'Add New Student' });
    await dialog.getByRole('button', { name: 'Create Student', exact: true }).click();
    // The form uses native required constraints: browsers show a validation bubble, not an alert node.
    const fullName = dialog.getByRole('textbox', { name: 'Full Name', exact: false });
    await expect(fullName).toHaveAttribute('required', '');
    await expect(fullName).toBeFocused();
    expect(await fullName.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(
      true
    );
    await expect(dialog).toBeVisible();
  });
});
