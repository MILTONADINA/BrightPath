import { expect, test } from '@playwright/test';
import { defineRoleSuite, type RoleConfig } from './suite';
import { acct, call, getData, getLocal, loginViaPortal, tokenFor } from './support';
import { invoiceNumberOf } from '../seed/names';

const cfg: RoleConfig = {
  role: 'student',
  allowed: [{ path: '/student/home', text: /Welcome back, E2E Student A/ }, { path: '/student/grades', text: /My Grades/ }, { path: '/student/attendance', text: /My Attendance/ }, { path: '/student/timetable', text: /My Timetable/ }, { path: '/student/fees', text: /My Fees/, data: new RegExp(invoiceNumberOf('A', 's1')) }, { path: '/student/announcements', text: /Announcements/ }],
  uiRefused: ['/admin/dashboard', '/finance/dashboard', '/parent/home'],
};

defineRoleSuite(cfg);

// Anonymous callers: nothing of this role's area is reachable without a session.
test.describe(`role ${cfg.role} without a session`, () => {
  test('[refused] API without a bearer token is 401', async ({ request }) => {
    const res = await request.get(`${getLocal().backendUrl}/api/v1/students`);
    expect(res.status()).toBe(401);
  });

  test(`[refused] UI ${cfg.allowed[0].path} without a session leaves the page`, async ({ page }) => {
    await page.goto(cfg.allowed[0].path, { waitUntil: 'domcontentloaded' });
    await expect
      .poll(() => new URL(page.url()).pathname, { timeout: 40_000 })
      .toMatch(/^\/(auth.*)?$/);
    await expect(page.locator('body')).not.toContainText(cfg.allowed[0].text ?? /e2e/i);
  });
});

/**
 * P3 matrix step 8 (docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md, rows S-01/S-02,
 * "Ordered build plan" step 8): the learner signs in, sees only their OWN attendance and fees, and the same
 * session is refused another learner's record.
 *
 * The seed (apps/portal/e2e/seed-roles.ts) binds ONE student account per tenant to the primary learner of that
 * tenant's school s1, so the caller's own record is `tenants.A.schools.s1.studentId`. The two scope boundaries
 * are real rows of the same stack:
 *   - `tenants.A.schools.s2.studentId`  a SIBLING leaf of the caller's own tenant (R14),
 *   - `tenants.B.schools.s1.studentId`  another tenant's learner (R15 / INV-TENANCY-012).
 * Both carry a seeded invoice, so a refused read is proved to return NO data rather than an empty-looking page.
 *
 * The learner is resolved server-side from `students.profile_id == the session subject` (ParentChildGuard /
 * FinanceStudentRecordGuard); no id the test sends can create that binding, which is exactly what the refusals
 * below assert. The API calls use a bearer token of the same account the UI signs in with - no cookie or token
 * is replayed into another principal's session.
 */
test.describe(`role ${cfg.role}: the learner self-view (P3 S-01/S-02)`, () => {
  /** A JSON body parsed for assertions; a refusal that is not JSON still fails the status assertion first. */
  const parsed = (text: string): unknown => {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return null;
    }
  };

  test('P3 S-01/S-02: the student signs in and sees only their own attendance and fees', async ({ page, request }) => {
    const student = acct('A', 'student');
    const own = getData().tenants.A.schools.s1;

    await loginViaPortal(page, student);

    // S-01: the portal resolved the learner from the session, not from anything the test supplied. The home
    // screen greets the signed-in student only after `students.profile_id == profile.id` returned their record.
    await expect(page).not.toHaveURL(/\/auth/);
    await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/Welcome back, E2E Student A/)).toBeVisible({ timeout: 30_000 });

    const token = await tokenFor(request, student);

    // S-02, server side: the learner's OWN reads are admitted (the identity comes from the session, not the id).
    const ownAttendance = await call(request, token, 'GET', `/attendance/stats/student/${own.studentId}`);
    expect(ownAttendance.status, ownAttendance.text.slice(0, 200)).toBe(200);
    const records = await call(request, token, 'GET', `/attendance/student/${own.studentId}/records`);
    expect(records.status, records.text.slice(0, 200)).toBe(200);
    const ownSummary = await call(request, token, 'GET', `/finance/students/${own.studentId}/summary`);
    expect(ownSummary.status, ownSummary.text.slice(0, 200)).toBe(200);
    const ownInvoices = await call(request, token, 'GET', `/finance/students/${own.studentId}/invoices`);
    expect(ownInvoices.status, ownInvoices.text.slice(0, 200)).toBe(200);
    expect(ownInvoices.text, "the learner's own invoice is readable").toContain(invoiceNumberOf('A', 's1'));

    // The fee screen shows the learner's own seeded invoice. (The attendance SCREEN is covered by the role
    // suite's own route test, which pins BUG-05; its server reads are proved above.)
    await page.goto('/student/fees', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'My Fees' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(invoiceNumberOf('A', 's1')).first()).toBeVisible();
  });

  test("P3 S-01/S-02 (R14/R15): another learner's attendance and fees are refused, with no data", async ({ request }) => {
    const student = acct('A', 'student');
    const siblingLeaf = getData().tenants.A.schools.s2;
    const crossTenant = getData().tenants.B.schools.s1;
    const token = await tokenFor(request, student);

    const refused: Array<{ label: string; learnerId: string; invoice: string }> = [
      { label: 'a sibling-leaf learner', learnerId: siblingLeaf.studentId, invoice: invoiceNumberOf('A', 's2') },
      { label: 'a cross-tenant learner', learnerId: crossTenant.studentId, invoice: invoiceNumberOf('B', 's1') },
    ];

    for (const target of refused) {
      // S-02/R14: the attendance reads the student screens issue.
      const stats = await call(request, token, 'GET', `/attendance/stats/student/${target.learnerId}`);
      expect(stats.status, `${target.label}: attendance stats`).toBe(403);
      expect(parsed(stats.text)).not.toHaveProperty('attendanceRate');

      const records = await call(request, token, 'GET', `/attendance/student/${target.learnerId}/records`);
      expect(records.status, `${target.label}: attendance records`).toBe(403);

      // S-02/R14: the fee reads StudentFees issues, refused rather than answered with an empty page.
      const summary = await call(request, token, 'GET', `/finance/students/${target.learnerId}/summary`);
      expect(summary.status, `${target.label}: fee summary`).toBe(403);
      expect(parsed(summary.text)).not.toHaveProperty('summary');

      const invoices = await call(request, token, 'GET', `/finance/students/${target.learnerId}/invoices`);
      expect(invoices.status, `${target.label}: invoices`).toBe(403);
      expect(invoices.text, `${target.label}: no invoice data`).not.toContain(target.invoice);
    }

    // R15: even the profile-derived lookup the fee and attendance screens use to resolve the learner answers
    // "no student record" for another tenant's profile id - a client-supplied profile id opens nothing.
    const foreignProfile = await call(
      request,
      token,
      'GET',
      `/students/by-profile/${acct('B', 'student').userId}/with-enrollments`,
    );
    expect(foreignProfile.status, foreignProfile.text.slice(0, 200)).toBe(200);
    expect(parsed(foreignProfile.text), 'no student record for a foreign profile id').toBeNull();
  });
});
