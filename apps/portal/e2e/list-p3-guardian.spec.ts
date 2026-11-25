import type { Page } from '@playwright/test';
import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';

/**
 * P3 step 9 journey proofs: the GUARDIAN and PAYER journeys of
 * docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md ("Ordered build plan", step 9).
 * The learner journey is deliberately absent: it is blocked on owner question Q-07.
 *
 * Both journeys run against the synthetic principals deploy/selfhost/seed/e2e-principals.mjs seeds:
 * synthetic.guardian@example.org holds ONE live `guardian` relationship to a seeded learner of leaf school A,
 * synthetic.payer@example.org ONE live `payer` relationship (never a guardian one) to the same learner. The
 * relationships are created only through POST /relationships, as seed.sh's school administrator; the sibling-leaf
 * learner and the cross-tenant learner the seed also writes carry none, so reaching either one is a failure.
 *
 * Every seeded value below is non-secret (ids only), written by that seed to the gitignored
 * deploy/selfhost/e2e-fixtures.local.env. Which learner is live is read back from the relationship rows, so a
 * refused or revoked relationship drops the value and the journey reports itself NOT VERIFIED instead of acting
 * on stale state.
 *
 * Two refusal shapes are asserted, never just the absence of a crash:
 *   - the portal's own access control turns a learner-scoped URL it will not serve into a redirect away, and
 *   - the same signed-in browser session is refused (403) by the learner-scoped BFF reads the parent screens
 *     issue (fee summary/invoices, attendance stats, grade stats) for a learner the live set does not name.
 * The BFF reads are made by a same-origin fetch inside the page, which carries the page's own `__Host-bp_session` cookie: no
 * credential is read, stored or replayed by the test.
 *
 * The file runs SERIAL because the revoke journey CONSUMES the guardian's one relationship: the "sees only their
 * live learner" proof must observe it first. A re-run needs the relationship again; `BP_SEED_RESUME=grants
 * node seed/e2e-principals.mjs` re-establishes it through POST /relationships (it skips a live row and rewrites
 * the fixtures), so the consumed value is never guessed.
 */
test.describe.configure({ mode: 'serial' });
const GUARDIAN_LEARNER = listAFixture('E2E_GUARDIAN_LEARNER_ID');
const PAYER_LEARNER = listAFixture('E2E_PAYER_LEARNER_ID');
const SIBLING_LEARNER = listAFixture('E2E_SIBLING_LEAF_LEARNER_ID');
const CROSS_TENANT_LEARNER = listAFixture('E2E_CROSS_TENANT_LEARNER_ID');

/** The page names a learner by the id the server sent, never by a name it invented (ParentLearnerPicker). */
const shortId = (learnerId: string) => learnerId.slice(0, 8);
const learnerHeading = (learnerId: string) => `Learner ${shortId(learnerId)}`;
const HOME = '/parent/home';

/**
 * One BFF read from the page's own session; the portal's base is same-origin /api/v1. The read runs inside the
 * browser (same-origin fetch, the session cookie the portal itself sends), so it trusts the staging certificate the
 * browser was launched with; Playwright's Node-side request context does not, and refuses the local CA.
 */
async function bffGet(page: Page, path: string): Promise<{ status: number; json: unknown }> {
  return page.evaluate(async (url) => {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    let json: unknown = null;
    try {
      json = JSON.parse(await response.text());
    } catch {
      json = null;
    }
    return { status: response.status, json };
  }, `/api/v1${path}`);
}

/** The rows of a paged BFF body (the backend may envelope the page once or twice). */
function pageRows(json: unknown): Array<Record<string, unknown>> {
  const data = (json as { data?: unknown } | null)?.data;
  const list = Array.isArray(data) ? data : (data as { data?: unknown } | undefined)?.data;
  return Array.isArray(list) ? list.filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null) : [];
}

/** The learner summary a fee read carries (StudentFinancialSummaryResponseDto), however the envelope is nested. */
function summaryOf(json: unknown): { currencies: unknown; balance: unknown } | null {
  let node: unknown = json;
  for (let depth = 0; depth < 3; depth += 1) {
    if (typeof node !== 'object' || node === null) return null;
    const summary = (node as { summary?: unknown }).summary;
    if (typeof summary === 'object' && summary !== null) return summary as { currencies: unknown; balance: unknown };
    node = (node as { data?: unknown }).data;
  }
  return null;
}

/** A learner-scoped URL the portal serves to staff only: a guardian who types it is turned away. */
async function expectLearnerScopedUrlRefused(page: Page, learnerId: string): Promise<void> {
  const refused = `/learners/${learnerId}/relationships`;
  await page.goto(refused, { waitUntil: 'domcontentloaded' });
  await expect
    .poll(() => new URL(page.url()).pathname, { timeout: 15_000 })
    .not.toBe(refused);
  await expect(page.getByRole('heading', { name: /learner relationships/i })).toHaveCount(0);
}

declareListAJourney(
  'P3 G-04/G-06 guardian live learner set',
  ['guardian'],
  {
    E2E_GUARDIAN_LEARNER_ID: GUARDIAN_LEARNER,
    E2E_SIBLING_LEAF_LEARNER_ID: SIBLING_LEARNER,
    E2E_CROSS_TENANT_LEARNER_ID: CROSS_TENANT_LEARNER,
  },
  () =>
    test.describe('P3 guardian journeys: the live learner set', () => {
      test('P3 G-04/G-06 (BP-GUARDIAN-LINK-001): the guardian signs in and sees only their live learner', async ({
        guardianPage: page,
      }) => {
        await page.goto(HOME, { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, HOME, /parent dashboard/i);

        // G-04: the live set and purposes only, named by the id the server sent.
        await expect(page.getByText(learnerHeading(GUARDIAN_LEARNER)).first()).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText('Guardian', { exact: true }).first()).toBeVisible();
        await expect(page.getByText(/^Learner [0-9a-f]{8}$/)).toHaveCount(1);

        // The sibling-leaf learner and the cross-tenant learner are not in the set, so they are not on the screen.
        for (const unlinked of [SIBLING_LEARNER, CROSS_TENANT_LEARNER]) {
          await expect(page.getByText(shortId(unlinked))).toHaveCount(0);
        }

        // G-06 / P-02: the one purpose projects attendance and never fees.
        await expect(page.getByText('Attendance is not shared with you')).toHaveCount(0);
        await expect(page.getByText('Fees are not shared with you').first()).toBeVisible();

        // G-06, server side: the linked learner's attendance is answered for this session ...
        const linkedAttendance = await bffGet(page, `/attendance/stats/student/${GUARDIAN_LEARNER}`);
        expect(linkedAttendance.status, 'the guardian reads attendance for its own learner').toBe(200);

        // ... and a learner the relationship does not name is refused, not merely absent from the page.
        const siblingAttendance = await bffGet(page, `/attendance/stats/student/${SIBLING_LEARNER}`);
        expect(siblingAttendance.status, 'a sibling-leaf learner is refused').toBe(403);
        const crossTenantFees = await bffGet(page, `/finance/students/${CROSS_TENANT_LEARNER}/summary`);
        expect(crossTenantFees.status, 'a cross-tenant learner is refused').toBe(403);
        expect(crossTenantFees.json ?? {}).not.toHaveProperty('summary');

        await expectLearnerScopedUrlRefused(page, SIBLING_LEARNER);
        await expectLearnerScopedUrlRefused(page, CROSS_TENANT_LEARNER);
      });
    }),
);

declareListAJourney(
  'P3 G-04 revoked relationship',
  ['guardian', 'admin'],
  { E2E_GUARDIAN_LEARNER_ID: GUARDIAN_LEARNER },
  () =>
    test.describe('P3 guardian journeys: revoke', () => {
      test('P3 G-04 revoke: the guardian loses the learner immediately after staff revoke the relationship', async ({
        guardianPage,
        relationshipAdminSeparatePage,
      }) => {
        // Before: the learner is really there (a 0-learner set would make the post-revoke assertion vacuous).
        await guardianPage.goto(HOME, { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(guardianPage, HOME, /parent dashboard/i);
        await expect(guardianPage.getByText(learnerHeading(GUARDIAN_LEARNER)).first()).toBeVisible({ timeout: 30_000 });

        // The school administrator revokes the one relationship in the staff screen (FR-011, G-02).
        const route = `/learners/${GUARDIAN_LEARNER}/relationships`;
        await relationshipAdminSeparatePage.goto(route, { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(relationshipAdminSeparatePage, route, /learner relationships/i);
        const row = relationshipAdminSeparatePage.getByRole('listitem').filter({ hasText: 'guardian information' });
        await expect(row).toHaveCount(1);
        // Accessible name is "Revoke: <purpose>, <person>"; the row's own buttons are scoped, never a page-wide one.
        await row.getByRole('button', { name: /^Revoke:/ }).click();
        const dialog = relationshipAdminSeparatePage.getByRole('dialog', { name: 'Revoke this relationship' });
        await expect(dialog).toContainText('Their other access is unchanged');
        await dialog.getByRole('button', { name: 'Revoke' }).click();
        await expect(
          relationshipAdminSeparatePage.getByText(
            "This person can no longer see this learner's guardian information. Their other access is unchanged.",
          ),
        ).toBeVisible({ timeout: 15_000 });

        // FR-012: the guardian's NEXT load re-reads the live set and no longer carries the learner.
        await guardianPage.reload({ waitUntil: 'domcontentloaded' });
        await expect(guardianPage.getByText(/^Learner [0-9a-f]{8}$/)).toHaveCount(0, { timeout: 30_000 });
        await expect(guardianPage.getByText('No children linked to your account')).toBeVisible({ timeout: 30_000 });

        // And the learner-scoped read is now refused for the same session, not just hidden.
        const revokedAttendance = await bffGet(guardianPage, `/attendance/stats/student/${GUARDIAN_LEARNER}`);
        expect(revokedAttendance.status, 'a revoked relationship is refused on the next read').toBe(403);
      });
    }),
);

declareListAJourney(
  'P3 P-02 payer delegated obligations',
  ['payer'],
  { E2E_PAYER_LEARNER_ID: PAYER_LEARNER, E2E_SIBLING_LEAF_LEARNER_ID: SIBLING_LEARNER },
  () =>
    test.describe('P3 payer journeys: delegated obligations only', () => {
      test('P3 P-02: a non-guardian payer sees only delegated invoices', async ({ payerPage: page }) => {
        // Order: the server boundary first, then the screen, so a failure says which half it was.
        //
        // A screen failure that reads "Failed to load dashboard" is not a fee-authority failure: ParentHome also
        // issues an undecorated GET /grades/student/:id/stats, whose ParentChildGuard admits only a legacy-linked
        // guardian (backend/src/common/guards/parent-child.guard.ts isParentLinkedToStudent) and so refuses a
        // payer; that refusal is wired into the page's critical error state. The payer's delegated obligations are
        // therefore proven on the exact reads its fee screens issue, and the card assertions below assert the P-02
        // requirement the screen must meet.
        await page.goto(HOME, { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, HOME, /parent dashboard/i);

        // P-02, server side: the delegated invoices are readable for this session ...
        const summary = await bffGet(page, `/finance/students/${PAYER_LEARNER}/summary`);
        expect(summary.status, 'the payer reads the delegated fee summary').toBe(200);
        const payerSummary = summaryOf(summary.json);
        expect(payerSummary, 'the fee summary carries its per-currency totals').not.toBeNull();
        expect(Array.isArray(payerSummary?.currencies), 'the delegated invoices name at least one currency').toBe(true);
        expect((payerSummary?.currencies as unknown[]).length).toBeGreaterThan(0);
        const invoices = await bffGet(page, `/finance/students/${PAYER_LEARNER}/invoices`);
        expect(invoices.status, 'the payer reads the delegated invoices').toBe(200);
        const rows = pageRows(invoices.json);
        expect(rows.length, 'the seeded learner holds at least one delegated invoice').toBeGreaterThan(0);
        for (const row of rows) expect(row.invoice_number, 'a real invoice row, not a placeholder').toBeTruthy();

        // ... and the same reads for the sibling-leaf learner are refused: delegation is learner-specific (FR-021).
        const siblingInvoices = await bffGet(page, `/finance/students/${SIBLING_LEARNER}/invoices`);
        expect(siblingInvoices.status, 'a payer read of an undelegated learner is refused').toBe(403);
        expect(pageRows(siblingInvoices.json)).toHaveLength(0);

        // P-02 / R4-R7: a payer purpose opens no attendance and no grades.
        const attendance = await bffGet(page, `/attendance/stats/student/${PAYER_LEARNER}`);
        expect(attendance.status, 'a payer reads no attendance').toBe(403);
        const grades = await bffGet(page, `/grades/student/${PAYER_LEARNER}/stats`);
        expect(grades.status, 'a payer reads no grades').toBe(403);

        // The screen: the delegated learner with its payer purpose, its fee summary, and nothing else shared.
        await expect(page.getByText(learnerHeading(PAYER_LEARNER)).first()).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText('Payer', { exact: true }).first()).toBeVisible();
        await expect(page.getByText('Fees are not shared with you')).toHaveCount(0);
        await expect(page.getByText('Outstanding balance').first()).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText('Attendance is not shared with you').first()).toBeVisible();
        await expect(page.getByText('No grades available yet').first()).toBeVisible();

        await expectLearnerScopedUrlRefused(page, SIBLING_LEARNER);
      });
    }),
);
