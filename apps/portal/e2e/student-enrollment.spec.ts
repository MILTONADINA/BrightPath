import { test, expect } from '@playwright/test';
import { test as authTest } from './auth.fixture';

// Set E2E_BACKEND_URL (e.g. the staging API base) to run the backend-dependent
// enrolment tests. Unset, they skip with an explicit reason rather than
// pretending to be covered.
const BACKEND_AVAILABLE = Boolean(process.env.E2E_BACKEND_URL);
const NEEDS_BACKEND = 'requires a reachable backend — set E2E_BACKEND_URL to run';

/**
 * Student Enrollment E2E Tests
 *
 * Covers E2E-STUDENT-01..04 journeys:
 *  - 01: Add student (enrollment form)
 *  - 02: Edit student (student details page)
 *  - 03: Bulk import (student import wizard)
 *  - 04: Search students (students list)
 *
 * Without real Supabase auth, mock localStorage tokens do not grant access
 * to protected routes. Interactive form tests are skipped. The page render
 * tests verify routes exist and pages mount without runtime errors.
 */
test.describe('Student Enrollment Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Set mock auth state for admin user
    // Note: This does NOT actually authenticate with Supabase —
    // the app will still redirect to / for protected routes.
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('sb-auth-token', JSON.stringify({
        access_token: 'mock-token-for-e2e',
        refresh_token: 'mock-refresh',
        expires_at: Date.now() + 3600000,
        user: { id: 'e2e-admin', email: 'admin@example.com', role: 'admin' },
      }));
    });
  });

  // E2E-STUDENT-04: Search / list students
  test('student list page renders without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await page.goto('/students', { waitUntil: 'domcontentloaded' });

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);
  });

  // E2E-STUDENT-01: Add student — enrollment manager page
  test('enrollment manager page renders without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/admin/enrollments');
    await page.waitForLoadState('networkidle');

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);
  });

  // E2E-STUDENT-02: Edit student — admin enrollment page
  test('admin enrollment page renders without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/admin/enrollment');
    await page.waitForLoadState('networkidle');

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);
  });

  // E2E-STUDENT-03: Bulk student import
  test('student bulk import page renders without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/admin/student-import');
    await page.waitForLoadState('networkidle');

    const realErrors = errors.filter(e =>
      !e.includes('ResizeObserver') &&
      !e.includes('Loading chunk') &&
      !e.includes('Failed to fetch')
    );
    expect(realErrors).toHaveLength(0);
  });

  // E2E-STUDENT-04: Unauthenticated /students is protected
  test('unauthenticated access to /students redirects away', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.context().clearCookies();

    await page.goto('/students');
    await page.waitForTimeout(3000);

    const finalUrl = page.url();
    const pathname = new URL(finalUrl).pathname;
    const isRedirectedAway = pathname !== '/students' && pathname !== '/students/';
    expect(
      isRedirectedAway,
      `Expected redirect away from /students, got: ${finalUrl}`,
    ).toBe(true);
  });

  test('student enrollment submits successfully with valid data', async ({ page }) => {
    test.skip(!BACKEND_AVAILABLE, NEEDS_BACKEND);
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await page.goto('/students', { waitUntil: 'domcontentloaded' });

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student")'
    );
    await addButton.first().click();

    const firstNameInput = page.locator('input[name="firstName"], input[name="first_name"]');
    const lastNameInput = page.locator('input[name="lastName"], input[name="last_name"]');
    const admissionInput = page.locator('input[name="admissionNumber"], input[name="admission_number"]');

    await firstNameInput.first().fill('Test');
    await lastNameInput.first().fill('Student');
    if (await admissionInput.first().isVisible()) {
      await admissionInput.first().fill(`ADM-E2E-${Date.now()}`);
    }

    const classSelect = page.locator('[name="classId"], [name="class_id"], [name="class"]');
    if (await classSelect.first().isVisible().catch(() => false)) {
      await classSelect.first().click();
      const firstOption = page.locator('[role="option"], .MuiMenuItem-root');
      if (await firstOption.first().isVisible().catch(() => false)) {
        await firstOption.first().click();
      }
    }

    const submitButton = page.locator(
      'button[type="submit"], button:has-text("Save"), button:has-text("Submit"), button:has-text("Enroll")'
    );
    await submitButton.first().click();

    const successIndicator = page.locator(
      '.MuiAlert-standardSuccess, [class*="success"], text=/success|created|enrolled/i, .MuiSnackbar-root'
    );
    const listReturn = page.locator('table, [role="grid"], [class*="DataGrid"]');

    await expect(
      successIndicator.first().or(listReturn.first())
    ).toBeVisible({ timeout: 10000 });
  });
});



// ----------------------------------------------------------------------
// Tests that require:
//   - an authenticated session     ← provided by auth.fixture.ts
//   - a tenant + organization      ← seeded for miltonadina@gmail.com
//   - a school under that tenant   ← seeded (BrightPath HQ Primary)
//   - an `admin` user_role bound to that school's organization_id
//   - a reachable backend serving /students
//
// All the app-data prerequisites are in place. These were `.skip`ped because
// /students renders a "Failed to load dashboard statistics" error component
// when its backend call fails — there is no "Add Student" button to find.
//
// The skips used to be UNCONDITIONAL and their stated unblock condition was
// "the moment Render is unsuspended" — Render was decommissioned (the backend
// moved to Vercel), so that condition could never arrive and the tests were
// permanently dead while reporting as "skipped", which reads as green.
//
// They are now gated on E2E_BACKEND_URL: set it and they RUN; leave it unset
// and they skip with a reason that says what is actually missing. That turns a
// silent permanent skip into an explicit, satisfiable prerequisite.
// ----------------------------------------------------------------------
authTest.describe('Student Enrollment Flow (authenticated)', () => {
  authTest('add student button is visible on students page', async ({ authedPage: page }) => {
    authTest.skip(!BACKEND_AVAILABLE, NEEDS_BACKEND);
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await page.goto('/students', { waitUntil: 'domcontentloaded' });

    const addButton = page.locator(
      'button:has-text("Add Student"), button:has-text("New Student"), button:has-text("Enroll Student"), a:has-text("Add Student")'
    );
    await expect(addButton.first()).toBeVisible({ timeout: 10000 });
  });

  authTest('student enrollment form renders required fields', async ({ authedPage: page }) => {
    authTest.skip(!BACKEND_AVAILABLE, NEEDS_BACKEND);
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await page.goto('/students', { waitUntil: 'domcontentloaded' });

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

  authTest('student enrollment form validates required fields', async ({ authedPage: page }) => {
    authTest.skip(!BACKEND_AVAILABLE, NEEDS_BACKEND);
    // Use domcontentloaded — the page issues a long-poll to /students that
    // never resolves while the backend is unreachable, so 'networkidle'
    // would time out the test even when the UI itself is fully rendered.
    await page.goto('/students', { waitUntil: 'domcontentloaded' });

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
