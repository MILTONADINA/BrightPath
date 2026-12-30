import { randomBytes, randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { STEP_UP_JOURNEY_TIMEOUT_MS } from './list-a-step-up';
import {
  bffGetJson,
  bffPostJson,
  bodyNames,
  elevateRoleGrant,
  itemsOf,
  rowsOf,
  sessionOf,
  unwrap,
} from './list-p3-bff';

/**
 * P3 step 9 journey proofs: the GUARDIAN and PAYER journeys of
 * docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md ("Ordered build plan", step 9), plus
 * G-05/G-09 live disclosure (PR #717), G-10 guardian invitation (PR #718, OWNER-INVITE-001 amendment 2026-11-24)
 * and the S-01/S-02 learner self-view (PR #736; Q-07 delegated 2026-11-24, synthetic learner principal only).
 * A behaviour the specifications leave open is titled `NOT_PROVEN:` and asserts only what they do settle.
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
 * Order and independence. One worker runs the file in declaration order. The revoke journey CONSUMES the
 * guardian's one LIVE relationship, so the two pre-revoke observations are declared before it; they are independent
 * of each other and of the revoke, so they run in the default mode and a failure in one never hides the other. Only
 * the revoke and the proofs that read its outcome form one SERIAL group: if the revoke fails, the post-revoke proofs
 * are skipped instead of reporting a revoke that never happened. The payer, learner and invitation journeys share
 * no state with the guardian and are outside that group.
 *
 * Re-runnable. A revoked relationship stays as HISTORY (state revoked) on the learner; `BP_SEED_RESUME=grants node
 * seed/e2e-principals.mjs` re-establishes a new live one through POST /relationships before the next run (it skips a
 * live row and rewrites the fixtures). The revoke therefore acts on the one LIVE guardian relationship, named by the
 * server's own list, and asserts the history rows separately; it never assumes a pristine database.
 */
const GUARDIAN_LEARNER = listAFixture('E2E_GUARDIAN_LEARNER_ID');
const PAYER_LEARNER = listAFixture('E2E_PAYER_LEARNER_ID');
const SIBLING_LEARNER = listAFixture('E2E_SIBLING_LEAF_LEARNER_ID');
const CROSS_TENANT_LEARNER = listAFixture('E2E_CROSS_TENANT_LEARNER_ID');

/** Relationship states that still open the purpose (RelationshipRow OPEN_STATES minus the paused `disputed`). */
const LIVE_RELATIONSHIP_STATES = ['active', 'narrowed'];
/** The state chip each live state shows on the staff screen (identity-copy.ts STATE_LABEL). */
const STATE_CHIP: Readonly<Record<string, string>> = { active: 'Active', narrowed: 'Narrowed' };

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

const STUDENT_LEARNER = listAFixture('E2E_STUDENT_LEARNER_ID');
const INVITE_RELATIONSHIP = listAFixture('E2E_INVITE_GUARDIAN_RELATIONSHIP_ID');
const INVITE_LEARNER = listAFixture('E2E_INVITE_GUARDIAN_LEARNER_ID');
const INVITE_SCHOOL = listAFixture('E2E_INVITE_GUARDIAN_SCHOOL_ID');

/**
 * G-05 (FR-012, R12): the learner-scoped reads a guardian session reaches whose admission the PR #717 fix moved
 * onto the LIVE guardian relationship. Each one also still requires (class info) or ignores (ParentChildGuard) the
 * legacy student_guardians link, so after a revoke a refusal here can only come from the live relationship.
 */
const disclosurePaths = (learnerId: string) => [
  `/attendance/stats/student/${learnerId}`,
  `/attendance/student/${learnerId}/records`,
  `/parents/student/${learnerId}/class-info`,
];

/** The guardian relationships of a learner, from the staff read the relationships screen issues (keyset, <= 100). */
async function guardianRelationships(staff: Page, learnerId: string): Promise<Array<Record<string, unknown>>> {
  const listed = await bffGetJson(staff, `/learners/${learnerId}/relationships?limit=100`);
  expect(listed.status, 'staff read the learner relationships').toBe(200);
  return itemsOf(listed.json).filter((row) => row.purpose === 'guardian');
}

/** Loads every page of the relationships panel ("Load more"), so a row past the first page is on the screen. */
async function loadEveryRelationship(staff: Page): Promise<void> {
  const more = staff.getByRole('button', { name: 'Load more', exact: true });
  // The first page is on the screen before "Load more" can be judged absent.
  await expect(staff.getByRole('listitem').filter({ has: staff.locator('[id^="identity-relationship-"]') }).first()).toBeVisible({
    timeout: 15_000,
  });
  for (let page = 0; page < 20 && (await more.isVisible()); page += 1) {
    await more.click();
    // The next page has loaded once the button is gone (complete) or enabled again (more to load).
    await expect.poll(async () => !(await more.isVisible()) || (await more.isEnabled()), { timeout: 15_000 }).toBe(true);
  }
}

/** One relationship row of the staff screen, by the id the server sent (RelationshipRow: li labelled by its title). */
const relationshipRow = (staff: Page, relationshipId: string) =>
  staff.getByRole('listitem').filter({ has: staff.locator(`[id="identity-relationship-${relationshipId}"]`) });

/** The learner ids of the caller's live set (GET /relationships/me/learners: server-derived, no parent id). */
async function liveLearnerSet(page: Page): Promise<{ status: number; items: Array<Record<string, unknown>> }> {
  const answer = await bffGetJson(page, '/relationships/me/learners?limit=100');
  return { status: answer.status, items: itemsOf(answer.json) };
}

/**
 * Staff side of G-05: the LEGACY guardian -> learner link of `guardianUserId` is present (GET
 * /guardians/student/:id lists the learner's student_guardians records with their bound user_id). Asserted before
 * and after the revoke, so the post-revoke refusals are proven to happen WITH the legacy link still there.
 */
async function expectLegacyLink(staff: Page, learnerId: string, guardianUserId: string): Promise<void> {
  const route = `/learners/${learnerId}/relationships`;
  await staff.goto(route, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(staff, route, /learner relationships/i);
  const legacy = await bffGetJson(staff, `/guardians/student/${learnerId}`);
  expect(legacy.status, 'staff read the legacy guardian links of the learner').toBe(200);
  expect(
    rowsOf(legacy.json).some((row) => row.user_id === guardianUserId),
    "the legacy student_guardians link to this guardian's account is present",
  ).toBe(true);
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
  'P3 G-05 live disclosure before revoke',
  ['guardian', 'relationshipAdmin'],
  { E2E_GUARDIAN_LEARNER_ID: GUARDIAN_LEARNER },
  () =>
    test.describe('P3 guardian journeys: disclosure follows the live relationship', () => {
      test('P3 G-05 (PR #717): the live guardian relationship opens every learner-scoped disclosure path; the legacy link is also present', async ({
        guardianPage,
        relationshipAdminSeparatePage,
      }) => {
        await guardianPage.goto(HOME, { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(guardianPage, HOME, /parent dashboard/i);
        const { userId: guardianUserId } = await sessionOf(guardianPage);

        // The precondition the post-revoke proof needs: the legacy link exists, so it cannot be what later refuses.
        await expectLegacyLink(relationshipAdminSeparatePage, GUARDIAN_LEARNER, guardianUserId);

        // G-04 / FR-018: the server-derived live set names the learner once, with the guardian purpose.
        const live = await liveLearnerSet(guardianPage);
        expect(live.status, 'the guardian reads its own live learner set').toBe(200);
        const mine = live.items.filter((item) => item.learner_id === GUARDIAN_LEARNER);
        expect(mine, 'the live set names the learner exactly once').toHaveLength(1);
        expect(mine[0].purposes).toContain('guardian');

        // G-05: every disclosure path admits the learner while the relationship is live (so the refusals the
        // revoke journey and the next test assert are a change, not a path that was never open).
        for (const path of disclosurePaths(GUARDIAN_LEARNER)) {
          const answer = await bffGetJson(guardianPage, path);
          expect(answer.status, `${path} admits the live guardian`).toBe(200);
        }
      });
    }),
);

/**
 * The revoke and every proof that reads its outcome: ONE serial group, so a failed revoke skips the post-revoke
 * proofs instead of failing them for a revoke that never happened. Nothing outside this group depends on it.
 */
test.describe('P3 guardian journeys: revoke and its outcome', () => {
  test.describe.configure({ mode: 'serial' });

  declareListAJourney(
    'P3 G-04 revoked relationship',
    ['guardian', 'relationshipAdmin'],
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

          // The school administrator revokes the one LIVE guardian relationship in the staff screen (FR-011, G-02).
          // Earlier runs leave revoked rows as history, so the row is named by the server's own id, never by its purpose.
          const route = `/learners/${GUARDIAN_LEARNER}/relationships`;
          await relationshipAdminSeparatePage.goto(route, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(relationshipAdminSeparatePage, route, /learner relationships/i);
          const before = await guardianRelationships(relationshipAdminSeparatePage, GUARDIAN_LEARNER);
          const live = before.filter((row) => LIVE_RELATIONSHIP_STATES.includes(String(row.state)));
          expect(live, 'the learner has exactly one live guardian relationship to revoke (re-seed with BP_SEED_RESUME=grants)').toHaveLength(1);
          const liveId = String(live[0].id);
          const historyBefore = before.filter((row) => row.state === 'revoked').map((row) => String(row.id));

          await loadEveryRelationship(relationshipAdminSeparatePage);
          const row = relationshipRow(relationshipAdminSeparatePage, liveId);
          await expect(row).toHaveCount(1, { timeout: 15_000 });
          await expect(row).toContainText('guardian information');
          await expect(row.getByText(STATE_CHIP[String(live[0].state)], { exact: true })).toBeVisible();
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

          // History, on the screen: the revoked row stays, marked Revoked, with no action left on it.
          await expect(row.getByText('Revoked', { exact: true })).toBeVisible({ timeout: 15_000 });
          await expect(row.getByRole('button', { name: /^(Revoke|Narrow|Dispute):/ })).toHaveCount(0);
          // History, from the server: the same id is now revoked, every earlier history row is untouched and still
          // revoked, and no live guardian relationship is left for the learner.
          const after = await guardianRelationships(relationshipAdminSeparatePage, GUARDIAN_LEARNER);
          expect(after.find((r) => r.id === liveId)?.state, 'the revoked relationship is kept as history').toBe('revoked');
          for (const id of historyBefore) {
            expect(after.find((r) => r.id === id)?.state, 'an earlier revoked relationship stays revoked history').toBe('revoked');
          }
          expect(after.filter((r) => LIVE_RELATIONSHIP_STATES.includes(String(r.state)))).toHaveLength(0);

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
    'P3 G-05/G-09 legacy link after revoke',
    ['guardian', 'relationshipAdmin'],
    { E2E_GUARDIAN_LEARNER_ID: GUARDIAN_LEARNER },
    () =>
      test.describe('P3 guardian journeys: a legacy link never re-admits', () => {
        test('P3 G-05 (PR #717, R6, R12): after the revoke the surviving legacy link never re-admits the learner on any disclosure path', async ({
          guardianPage,
          relationshipAdminSeparatePage,
        }) => {
          await guardianPage.goto(HOME, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(guardianPage, HOME, /parent dashboard/i);
          const { userId: guardianUserId } = await sessionOf(guardianPage);

          // The revoke ended only the learner_relationships row: the legacy student_guardians link is still there.
          await expectLegacyLink(relationshipAdminSeparatePage, GUARDIAN_LEARNER, guardianUserId);

          // FR-012: the live set no longer names the learner, and neither does the screen built on it ...
          const live = await liveLearnerSet(guardianPage);
          expect(live.status).toBe(200);
          expect(live.items.filter((item) => item.learner_id === GUARDIAN_LEARNER)).toHaveLength(0);
          await expect(guardianPage.getByText(learnerHeading(GUARDIAN_LEARNER))).toHaveCount(0, { timeout: 30_000 });
          await expect(guardianPage.getByText('No children linked to your account')).toBeVisible({ timeout: 30_000 });

          // ... and each path the live relationship opened before now refuses the same session, legacy link or not
          // (R6: "Revoked custody removes relevant access despite an old enrollment consent box").
          for (const path of disclosurePaths(GUARDIAN_LEARNER)) {
            const answer = await bffGetJson(guardianPage, path);
            expect(answer.status, `${path} refuses the revoked guardian`).toBe(403);
          }
          // R12 also names grades and finance: with no live relationship left, both refuse the same session.
          for (const path of [`/finance/students/${GUARDIAN_LEARNER}/summary`, `/grades/student/${GUARDIAN_LEARNER}/stats`]) {
            const answer = await bffGetJson(guardianPage, path);
            expect(answer.status, `${path} stays refused`).toBe(403);
          }
          // A reload re-reads the live set; nothing cached re-admits the learner (FR-012 "any offline replay").
          await guardianPage.reload({ waitUntil: 'domcontentloaded' });
          await expect(guardianPage.getByText('No children linked to your account')).toBeVisible({ timeout: 30_000 });
          await expectLearnerScopedUrlRefused(guardianPage, GUARDIAN_LEARNER);
        });

        test('NOT_PROVEN: P3 G-09 (PR #717) the consent representative check after revoke - consent.scoped.* is granted to nobody (Q-09) and the age basis is UNKNOWN (Q-01), so the browser cannot reach that check; only the legacy consent reads are observed', async ({
          guardianPage,
        }) => {
          test.info().annotations.push({
            type: 'NOT_PROVEN',
            description:
              'G-09: consent-authority.helper.ts is reached only through /consents/scoped, whose grants are empty ' +
              '(consent-scope.capabilities.ts) and whose age basis resolves UNKNOWN (consent-age-basis.ts), so any ' +
              'refusal there is not attributable to the live relationship. Settled part asserted: R6 - no consent ' +
              'read or screen of the guardian names the revoked learner.',
          });
          // The legacy consent reads (lib/api/parent/consent.ts issues the first for ParentalConsentPage), made from
          // the guardian's own session on its home screen.
          await guardianPage.goto(HOME, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(guardianPage, HOME, /parent dashboard/i);
          const { userId: guardianUserId } = await sessionOf(guardianPage);
          for (const path of [`/parents/${guardianUserId}/consents`, `/parents/${guardianUserId}/consent-records`]) {
            const answer = await bffGetJson(guardianPage, path);
            test.info().annotations.push({ type: 'observed', description: `${path} answered ${answer.status}` });
            expect(bodyNames(answer.json, GUARDIAN_LEARNER), `${path} names no revoked learner`).toBe(false);
          }
          await expect(guardianPage.getByText(shortId(GUARDIAN_LEARNER))).toHaveCount(0);
        });
      }),
  );
});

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

declareListAJourney(
  'P3 S-01/S-02 learner self-view',
  ['learner'],
  {
    E2E_STUDENT_LEARNER_ID: STUDENT_LEARNER,
    E2E_SIBLING_LEAF_LEARNER_ID: SIBLING_LEARNER,
    E2E_CROSS_TENANT_LEARNER_ID: CROSS_TENANT_LEARNER,
  },
  () =>
    test.describe('P3 learner journeys: the own record only', () => {
      test('P3 S-01/S-02 (PR #736): the synthetic learner signs in and sees only their own record', async ({
        learnerPage: page,
      }) => {
        // S-01: /student/home greets the account only after `students.profile_id == session subject` returned a
        // record ("Student Home" is the no-record title), so the learner came from the session, not from an id.
        await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/student/home', /^Welcome back, .+!$/);
        const { userId } = await sessionOf(page);
        const self = await bffGetJson(page, `/students/by-profile/${userId}/with-enrollments`);
        expect(self.status, 'the profile-derived lookup answers for the caller').toBe(200);
        expect((unwrap(self.json) as { id?: unknown } | null)?.id, 'the caller resolves to the seeded learner').toBe(
          STUDENT_LEARNER,
        );

        // S-02, server side: the reads StudentAttendance and StudentFees issue admit the learner's own record ...
        for (const path of [
          `/attendance/stats/student/${STUDENT_LEARNER}`,
          `/attendance/student/${STUDENT_LEARNER}/records`,
          `/finance/students/${STUDENT_LEARNER}/summary`,
          `/finance/students/${STUDENT_LEARNER}/invoices`,
        ]) {
          const answer = await bffGetJson(page, path);
          expect(answer.status, `${path} admits the learner's own record`).toBe(200);
        }

        // ... and refuse, with no data, a sibling-leaf learner (R14) and another tenant's learner (R15).
        for (const other of [SIBLING_LEARNER, CROSS_TENANT_LEARNER]) {
          for (const path of [
            `/attendance/stats/student/${other}`,
            `/attendance/student/${other}/records`,
            `/finance/students/${other}/summary`,
            `/finance/students/${other}/invoices`,
          ]) {
            const answer = await bffGetJson(page, path);
            expect(answer.status, `${path} refuses another learner`).toBe(403);
            expect(summaryOf(answer.json), `${path} carries no fee summary`).toBeNull();
            expect(pageRows(answer.json), `${path} carries no rows`).toHaveLength(0);
          }
        }

        // The fee screen renders the own record; a staff learner URL is turned away.
        await page.goto('/student/fees', { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name: 'My Fees' })).toBeVisible({ timeout: 30_000 });
        await expectLearnerScopedUrlRefused(page, SIBLING_LEARNER);
      });

      test("P3 S-02 / Q-06 (feature-01 FR-014, R17): the learner's own grades stay hidden", async ({
        learnerPage: page,
      }) => {
        // R17: "no learner or guardian sees it through BrightPath in the first profile"; matrix step 8 keeps the
        // learner grade view absent until Q-06 decides a learner publication audience. Hidden means the grade read
        // StudentGrades issues (GET /grades/student/:id) discloses no grade row to the learner: refused, or empty.
        // An empty 200 is only as strong as the seed: it proves nothing hidden if no grade was ever published.
        await page.goto('/student/home', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/student/home', /^Welcome back, .+!$/);
        for (const path of [`/grades/student/${STUDENT_LEARNER}`, `/grades/student/${STUDENT_LEARNER}/stats`]) {
          const answer = await bffGetJson(page, path);
          test.info().annotations.push({ type: 'observed', description: `${path} answered ${answer.status}` });
          expect([200, 403, 404], `${path} answers a defined outcome`).toContain(answer.status);
          if (answer.status === 200) expect(rowsOf(answer.json), `${path} discloses no grade row`).toHaveLength(0);
        }
      });
    }),
);

/**
 * G-10 (OWNER-INVITE-001 amendment 2026-11-24, PR #718): the DTO requires `capability_ceiling_ref` for every
 * invitation, while the amendment says a guardian invitation "grants no role and names no role ceiling". No
 * specification names the value a guardian invitation carries, so this is the backend proof's own value
 * (backend/src/identity/identity-FR-020-G-10-guardian-invitation.spec.ts:88), never a role ceiling.
 */
const GUARDIAN_CEILING_REF = 'guardian-portal';

declareListAJourney(
  'P3 G-10 guardian invitation',
  ['relationshipAdmin'],
  {
    E2E_INVITE_GUARDIAN_RELATIONSHIP_ID: INVITE_RELATIONSHIP,
    E2E_INVITE_GUARDIAN_LEARNER_ID: INVITE_LEARNER,
    E2E_INVITE_GUARDIAN_SCHOOL_ID: INVITE_SCHOOL,
  },
  () =>
    test.describe('P3 guardian journeys: invitation bound to one live relationship', () => {
      test('NOT_PROVEN: P3 G-10 (BP-GUARDIAN-INVITE, PR #718) staff issue a guardian invitation bound to ONE live relationship; the invitee accepts once and sees exactly that learner - the ceiling reference a guardian invitation carries is unspecified', async ({
        relationshipAdminSeparatePage: staff,
        browser,
        baseURL,
      }) => {
        test.setTimeout(STEP_UP_JOURNEY_TIMEOUT_MS + 90_000);
        test.info().annotations.push({
          type: 'NOT_PROVEN',
          description:
            `capability_ceiling_ref=${GUARDIAN_CEILING_REF}: the amendment names no ceiling for a guardian ` +
            'invitation and the DTO requires one; every other step asserts the amended OWNER-INVITE-001 behaviour.',
        });

        // Precondition, from the server: the named relationship is ONE live guardian row whose party is a guardian
        // record (the amendment: an existing relationship, never one this ceremony creates).
        const route = `/learners/${INVITE_LEARNER}/relationships`;
        await staff.goto(route, { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(staff, route, /learner relationships/i);
        const listed = await bffGetJson(staff, `/learners/${INVITE_LEARNER}/relationships?limit=100`);
        expect(listed.status, 'staff read the learner relationships').toBe(200);
        const bound = itemsOf(listed.json).filter((row) => row.id === INVITE_RELATIONSHIP);
        expect(bound, 'the invitation names exactly one relationship of this learner').toHaveLength(1);
        expect(bound[0].purpose).toBe('guardian');
        expect(bound[0].party_type).toBe('guardian');
        expect(LIVE_RELATIONSHIP_STATES).toContain(bound[0].state);

        // Staff issue. No portal screen issues a guardian invitation (the "Invite staff" view has no purpose), so
        // the request is the same-origin BFF call the portal client makes, after the ROLE_GRANT step-up the issue
        // route requires (RecentReauthGuard, FR-025).
        const { csrf } = await sessionOf(staff);
        await elevateRoleGrant(staff, 'relationshipAdmin', csrf);
        const inviteeEmail = `synthetic.guardian-invitee.${Date.now().toString(36)}@example.org`;
        const issued = await bffPostJson(staff, '/identity/invitations', csrf, {
          intent_id: randomUUID(),
          organization_id: INVITE_SCHOOL,
          contact_email: inviteeEmail,
          capability_ceiling_ref: GUARDIAN_CEILING_REF,
          purpose: 'guardian',
          relationship_id: INVITE_RELATIONSHIP,
        });
        expect(issued.status, 'the guardian invitation is issued').toBe(201);
        const invitation = unwrap(issued.json) as {
          id?: unknown;
          state?: unknown;
          setup_link?: unknown;
        } | null;
        expect(invitation?.state).toBe('pending');
        expect(typeof invitation?.id).toBe('string');

        // The invitee opens the delivered setup link in their own browser: setup, sign-in and acceptance are the
        // portal's own ceremony (IdentityAcceptInvitationPage); its sign-ins are the ceremony's, the test adds none.
        // Owner ruling O10 (email off): the issuing response carries the one-time link (INV-SEC-218); nothing is
        // mailed or captured. Only the token in its fragment is used, and it is never logged.
        expect(typeof invitation?.setup_link, 'the issue answer carries the one-time link').toBe('string');
        const token = new URLSearchParams(new URL(String(invitation?.setup_link)).hash.slice(1)).get('t') ?? '';
        expect(token, 'the link carries a 64-hex token in its fragment').toMatch(/^[0-9a-f]{64}$/);
        const inviteeContext = await browser.newContext({ baseURL });
        try {
          const invitee = await inviteeContext.newPage();
          await invitee.goto(`/identity/accept#t=${token}&purpose=setup`, { waitUntil: 'domcontentloaded' });
          const password = `Bp9!${randomBytes(18).toString('base64url')}`;
          await invitee.locator('#accept-email').fill(inviteeEmail);
          await invitee.locator('#accept-password').fill(password);
          await invitee.locator('#accept-password-confirm').fill(password);
          await invitee.getByRole('button', { name: 'Set password & accept invitation' }).click();
          await expect
            .poll(() => new URL(invitee.url()).pathname, { timeout: 60_000 })
            .not.toBe('/identity/accept');

          // Acceptance bound the subject as that relationship's party and nothing else: the live set is exactly
          // that one learner, with the guardian purpose.
          const live = await liveLearnerSet(invitee);
          expect(live.status, 'the accepted guardian reads its own live learner set').toBe(200);
          expect(live.items.map((item) => item.learner_id), 'exactly the bound learner').toEqual([INVITE_LEARNER]);
          expect(live.items[0].purposes).toContain('guardian');
          for (const other of [SIBLING_LEARNER, CROSS_TENANT_LEARNER].filter(Boolean)) {
            expect(bodyNames(live.items, other), 'no other learner is in the set').toBe(false);
          }

          // FR-019: the single-use secret is spent; a replay from the same, now-bound subject is refused.
          const { csrf: inviteeCsrf } = await sessionOf(invitee);
          const replay = await bffPostJson(invitee, '/identity/invitations/accept', inviteeCsrf, {
            intent_id: randomUUID(),
            token,
          });
          expect(replay.status, 'a replayed invitation is refused').not.toBe(200);
          expect(unwrap(replay.json) ?? {}).not.toHaveProperty('grant_id');
        } finally {
          await inviteeContext.close();
        }
      });
    }),
);
