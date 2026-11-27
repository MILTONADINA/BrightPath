import type { Page } from '@playwright/test';
import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import {
  bffRead,
  CLINICAL_KEY,
  errorCodeOf,
  expectTurnedAway,
  isRefusedWithoutData,
  isReleaseDisabled,
  keysMatching,
  UNUSED_ID,
  WELFARE_KEY,
} from './full-school-ops-a-helpers';
import { ADMIN_HOME, expectSentHome, TEACHER_HOME } from './not-proven-refusal';

/**
 * P7 #48 (full school operations, part A): the boarding, clinic and counselling journeys.
 *
 * Specs: features/feature-06-boarding.md, feature-07-clinical.md, feature-10-counseling.md.
 * All three are FULL_SCOPE_PROPOSAL_UNAPPROVED rows: none is in FIRST_SCHOOL_PORTAL_V1, so the specs
 * (FR-010 boarding, FR-009 clinical and counselling, BP-RELEASE-AC-001) require NO reachable success
 * path and a typed denial at the server. The journeys here therefore prove the REFUSAL side of each
 * privacy rule through the signed-in browser session, never a success path:
 *   - clinical: every clinical read answers 404 RELEASE.OPERATION.DISABLED for every seeded role, the
 *     clinical portal routes are absent, and a general learner profile carries no clinical content;
 *   - counselling: every counselling read answers 404 RELEASE.OPERATION.DISABLED for every seeded role,
 *     INCLUDING the school administrator (FR-001: ordinary administrators cannot read case notes), and
 *     the counselling screens are not shown (feature-10 Screen Requirements), so their URLs send the user home;
 *   - boarding: a role outside the boarding audience is refused the dashboard and the welfare read, a
 *     staff role without the welfare capability is refused the welfare read, and the dormitory dashboard
 *     carries no welfare, health or conduct field.
 *
 * Seeded values (all non-secret ids): E2E_GUARDIAN_LEARNER_ID (list-a-fixtures.ts) is a learner of leaf
 * school A. E2E_BOARDING_DORMITORY_ID is seeded by seed/e2e-principals-p7.mjs (the environment wins).
 *
 * Only GET reads are issued from the page (the session cookie is the page's own). The write operations
 * (placement, roll call, leave, departure, handover, return, welfare event, encounter, order,
 * administration, referral, note, disclosure) are not driven: a write needs the portal's in-memory CSRF
 * proof, so a write refused for a missing proof would not prove the authorization boundary.
 *
 * NOT_PROVEN items are listed in the tests titled NOT_PROVEN below; each asserts only the current fail-closed
 * behaviour its title names (none is skipped), never a success path.
 *
 * Principals: the staff journeys use `seededAdminPage`, seed.sh's role-holding school administrator (SYNTH_ADMIN_*
 * read from the local accounts file by auth.fixture.ts, never E2E_ADMIN_*, which names the invited step-up
 * administrator: a role grant and no user_roles row, so role-label-gated routes would refuse it for the wrong
 * reason); the other roles are seed.sh's teacher and finance preparer, the synthetic P3 guardian and E2E_STUDENT_*.
 */
const LEARNER = listAFixture('E2E_GUARDIAN_LEARNER_ID');
const DORMITORY = listAFixture('E2E_BOARDING_DORMITORY_ID');

const CLINICAL_READS = [
  '/clinical/encounters',
  `/clinical/encounters/${UNUSED_ID}`,
  '/clinical/medication-orders',
  `/clinical/medication-orders/${UNUSED_ID}`,
  '/clinic-visits',
];

const COUNSELING_READS = [
  '/counseling/referrals/mine',
  `/counseling/cases/${UNUSED_ID}`,
  `/counseling/cases/${UNUSED_ID}/notes`,
  `/counseling/cases/${UNUSED_ID}/safeguarding-holds`,
  `/counseling/students/${UNUSED_ID}/history`,
];

async function expectEveryReadDisabled(page: Page, paths: string[], who: string): Promise<void> {
  for (const path of paths) {
    const read = await bffRead(page, path);
    expect(isReleaseDisabled(read), `${who} GET ${path} -> ${read.status} ${errorCodeOf(read.json) ?? '(no code)'}`).toBe(true);
  }
}

declareListAJourney('Feature 07 FR-009 clinical operations have no success path', ['seededAdmin', 'teacher', 'finance', 'guardian', 'student'], {}, () =>
  test.describe('Clinical: no reachable success path for any role', () => {
    test('FR-009 BP-RELEASE-AC-001: the school administrator is answered the typed release denial', async ({ seededAdminPage }) => {
      await expectEveryReadDisabled(seededAdminPage, CLINICAL_READS, 'admin');
    });
    test('FR-009 BP-RELEASE-AC-001: a teacher is answered the typed release denial', async ({ teacherPage }) => {
      await expectEveryReadDisabled(teacherPage, CLINICAL_READS, 'teacher');
    });
    test('FR-009 / FR-008 BP-HEALTH-BILLING-001: finance staff cannot reach clinical content', async ({ financePage }) => {
      await expectEveryReadDisabled(financePage, CLINICAL_READS, 'finance');
    });
    test('FR-009 BP-RELEASE-AC-001: a guardian is answered the typed release denial', async ({ guardianPage }) => {
      await expectEveryReadDisabled(guardianPage, CLINICAL_READS, 'guardian');
    });
    test('FR-009 BP-RELEASE-AC-001: a learner is answered the typed release denial', async ({ studentPage }) => {
      await expectEveryReadDisabled(studentPage, CLINICAL_READS, 'student');
    });

    test('FR-009: the clinical portal routes are absent, not merely hidden', async ({ seededAdminPage: page }) => {
      for (const route of ['/nurse/clinical/encounters', `/nurse/clinical/encounters/${UNUSED_ID}`, '/nurse/clinical/medication-orders/new']) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        // No clinical screen heading renders: the route table has no such route in this build.
        await expect(page.getByRole('heading', { name: /encounter|medication/i })).toHaveCount(0);
        await expect(page.getByRole('button', { name: /record (encounter|administration)|new (order|encounter)/i })).toHaveCount(0);
      }
    });
  }),
);

declareListAJourney(
  'Feature 07 FR-001/FR-002 general learner profile carries no clinical content',
  ['seededAdmin'],
  { E2E_GUARDIAN_LEARNER_ID: LEARNER },
  () =>
    test.describe('Clinical: the general learner profile', () => {
      test('FR-001 FR-002 BP-CLINICAL-CARE-BOUNDARY-001: GET /students/:id exposes no diagnosis, medication or clinical field', async ({
        seededAdminPage: page,
      }) => {
        const read = await bffRead(page, `/students/${LEARNER}`);
        // The read must succeed, otherwise "no clinical key" would hold vacuously on an error body.
        expect(read.status, 'the administrator reads the seeded learner profile').toBe(200);
        expect(keysMatching(read.json, CLINICAL_KEY), 'clinical key names on the general profile').toEqual([]);
      });
    }),
);

declareListAJourney('Feature 10 FR-009 counselling operations have no success path', ['seededAdmin', 'teacher', 'finance', 'guardian', 'student'], {}, () =>
  test.describe('Counselling: confidential case data is refused to every role', () => {
    test('FR-001 FR-009 BP-COUNSEL-CASE-NOTE-001: the school administrator cannot read case notes or holds', async ({ seededAdminPage }) => {
      await expectEveryReadDisabled(seededAdminPage, COUNSELING_READS, 'admin');
    });
    test('FR-002 FR-009 BP-COUNSEL-REFERRAL-001: a teacher (referrer) gets no case content, only the typed denial', async ({ teacherPage }) => {
      await expectEveryReadDisabled(teacherPage, COUNSELING_READS, 'teacher');
    });
    test('FR-002 FR-007 BP-COUNSEL-CASE-PRIVACY-001: finance staff are refused', async ({ financePage }) => {
      await expectEveryReadDisabled(financePage, COUNSELING_READS, 'finance');
    });
    test('FR-002 FR-007 BP-COUNSEL-CASE-PRIVACY-001: a guardian is refused', async ({ guardianPage }) => {
      await expectEveryReadDisabled(guardianPage, COUNSELING_READS, 'guardian');
    });
    test('FR-002 FR-007 BP-COUNSEL-CASE-PRIVACY-001: a learner is refused', async ({ studentPage }) => {
      await expectEveryReadDisabled(studentPage, COUNSELING_READS, 'student');
    });

    // feature-10 Screen Requirements: "No screen is shown unless the operation is enabled by the release profile and
    // the principal holds the capability." FR-009: until a profile enables counselling, "its routes, navigation, SDK
    // operations and jobs MUST be absent from the production artifact". No profile enables it and no role route
    // allowlist owns /portal/counseling, so ProtectedRoute sends the user to their home before any counselling read.
    test('FR-001 FR-009 BP-COUNSEL-CASE-NOTE-001: the case screen is not shown to the administrator (feature 10: no screen unless the release profile enables the operation and the principal holds the capability); the case URL sends them to the admin home with no case tab or content', async ({
      seededAdminPage: page,
    }) => {
      await expectSentHome(page, `/portal/counseling/cases/${UNUSED_ID}`, ADMIN_HOME, /case workspace|counsel/i);
      for (const tab of ['Notes', 'Support plan', 'Disclosures', 'Safeguarding']) {
        await expect(page.getByRole('tab', { name: tab })).toHaveCount(0);
      }
    });

    test('FR-002 FR-009 BP-COUNSEL-REFERRAL-001: My referrals is not shown to the teacher in this profile (feature 10: no screen unless the release profile enables the operation); the teacher lands on the teacher home with no notes column or risk label', async ({
      teacherPage: page,
    }) => {
      await expectSentHome(page, '/portal/counseling/referrals/mine', TEACHER_HOME, /my referrals/i);
      await expect(page.getByRole('columnheader', { name: /notes?|risk/i })).toHaveCount(0);
    });

    test('NOT_PROVEN: BP-COUNSEL-DISCLOSE-001 BP-COUNSEL-SAFEGUARDING-EVIDENCE-001 BP-COUNSEL-SUPPORT-PLAN-001 write paths (no counsellor principal is seeded and the profile admits no operation, so no capability-holder success path exists; refusals of writes need the in-memory CSRF proof). Proven here only: the screens a write starts from are not shown, so the administrator is sent home from the received-disclosures screen and offered no disclosure decision', async ({
      seededAdminPage: page,
    }) => {
      await expectSentHome(page, '/portal/counseling/disclosures/received', ADMIN_HOME, /disclosure/i);
      await expect(page.getByRole('button', { name: /approve|reject|decide|place hold|share plan/i })).toHaveCount(0);
    });
  }),
);

declareListAJourney(
  'Feature 06 FR-009 boarding welfare data is restricted to its audience',
  ['finance', 'guardian', 'student', 'teacher'],
  { E2E_GUARDIAN_LEARNER_ID: LEARNER },
  () =>
    test.describe('Boarding: roles outside the audience are refused', () => {
      const welfareRead = `/boarding/welfare-events?learner_id=${LEARNER}`;
      const dashboardRead = `/boarding/dormitories/${UNUSED_ID}/dashboard`;

      test('FR-009 BP-BOARDING-WELFARE-001: finance staff are refused the welfare read and the dashboard', async ({ financePage: page }) => {
        for (const path of [welfareRead, dashboardRead, '/boarding/reconciliation-items']) {
          const read = await bffRead(page, path);
          expect(isRefusedWithoutData(read), `finance GET ${path} -> ${read.status}`).toBe(true);
        }
      });
      test('FR-009 BP-BOARDING-WELFARE-001: a guardian is refused the welfare read and the dashboard', async ({ guardianPage: page }) => {
        for (const path of [welfareRead, dashboardRead, '/boarding/reconciliation-items']) {
          const read = await bffRead(page, path);
          expect(isRefusedWithoutData(read), `guardian GET ${path} -> ${read.status}`).toBe(true);
        }
      });
      test('FR-009 BP-BOARDING-WELFARE-001: a learner is refused the welfare read and the dashboard', async ({ studentPage: page }) => {
        for (const path of [welfareRead, dashboardRead, '/boarding/reconciliation-items']) {
          const read = await bffRead(page, path);
          expect(isRefusedWithoutData(read), `student GET ${path} -> ${read.status}`).toBe(true);
        }
      });
      test('FR-009 BP-BOARDING-WELFARE-001: a teacher without the welfare capability is refused the welfare read', async ({ teacherPage: page }) => {
        // The role list is only a prefilter (boarding-welfare-event.controller.ts): the capability for the learner decides.
        const read = await bffRead(page, welfareRead);
        expect(isRefusedWithoutData(read), `teacher GET welfare-events -> ${read.status}`).toBe(true);
      });

      // feature-06 Screen Requirements, Welfare: "restricted screen visible only to the welfare capability; never linked
      // from the dashboard"; FR-010: no boarding operation has a reachable success path in FIRST_SCHOOL_PORTAL_V1.
      test('FR-009 FR-010 BP-BOARDING-WELFARE-001: the restricted welfare screen (feature 06: visible only to the welfare capability) is not shown to a teacher without the capability; the teacher lands on the teacher home and no welfare event renders', async ({
        teacherPage: page,
      }) => {
        await expectSentHome(page, '/boarding/welfare', TEACHER_HOME, /welfare support \(restricted\)/i);
        await expect(page.getByLabel('Learner ID')).toHaveCount(0);
        await expect(page.getByRole('listitem').filter({ hasText: /welfare|support event/i })).toHaveCount(0);
      });

      test('NOT_PROVEN: BP-BOARDING-WELFARE-001 exact status of an outsider welfare read (feature-06 API table says 404 for any caller outside the audience, the controller documents 403 "no welfare capability"; this spec asserts only that the read is refused with no data). Proven here only: the welfare read of finance staff is refused with no data, whichever of the two statuses answers', async ({
        financePage: page,
      }) => {
        const read = await bffRead(page, welfareRead);
        expect(isRefusedWithoutData(read), `finance GET welfare-events -> ${read.status}`).toBe(true);
      });
    }),
);

declareListAJourney(
  'Feature 06 FR-001/FR-009 dormitory dashboard exposes counts and statuses only',
  ['seededAdmin'],
  { E2E_BOARDING_DORMITORY_ID: DORMITORY },
  () =>
    test.describe('Boarding: the dormitory dashboard', () => {
      test('FR-001 FR-009 BP-BOARDING-CUSTODY-001: the dashboard carries no welfare, health, conduct or counselling field', async ({ seededAdminPage: page }) => {
        const read = await bffRead(page, `/boarding/dormitories/${DORMITORY}/dashboard`);
        expect(read.status, 'the dashboard answers for the seeded dormitory (otherwise the key check is vacuous)').toBe(200);
        expect(keysMatching(read.json, WELFARE_KEY), 'welfare-like key names on the dashboard').toEqual([]);
      });

      test('NOT_PROVEN: BP-BOARDING-CUSTODY-001 dormitory dashboard screen content (FR-010: no boarding operation is in FIRST_SCHOOL_PORTAL_V1, so no role route allowlist or grant binding owns /boarding and the screen has no reachable success path). Proven here only the fail-closed path a user takes: the boarding overview that links each dormitory dashboard, and the dashboard URL itself, turn the administrator away without the dashboard, its notice or a welfare link', async ({ seededAdminPage: page }) => {
        // A user reaches the dashboard from the boarding overview (/boarding, BoardingDashboard): its "Dormitory
        // custody dashboards" list (CustodyNavLinks) links /boarding/dormitories/:id/dashboard by dormitory name.
        // RBACRoute admits a route only when a role allowlist (hooks/useCapabilities/roles-*.ts) or an admitted grant
        // binding (navOperationBindings.ts) owns it; none owns /boarding, so both answers are the refusal.
        for (const route of ['/boarding', `/boarding/dormitories/${DORMITORY}/dashboard`]) {
          await page.goto(route, { waitUntil: 'domcontentloaded' });
          await expectTurnedAway(page, route);
          await expect(page.getByRole('navigation', { name: 'Boarding custody' })).toHaveCount(0);
          await expect(page.getByRole('heading', { name: /dormitory custody dashboard/i })).toHaveCount(0);
          await expect(page.getByText(/supports, and does not replace, your physical safeguarding procedure/i)).toHaveCount(0);
          await expect(page.getByRole('link', { name: /welfare/i })).toHaveCount(0);
        }
      });
    }),
);

declareListAJourney('Feature 06 FR-010 boarding custody transitions have no reachable success path', ['seededAdmin'], {}, () =>
  test.describe('Boarding custody transitions: not proven in the browser', () => {
    // FR-010: "While the release profile does not enable a boarding operation ..., the operation MUST have no
    // reachable success path: routes, navigation and jobs are absent or answer a typed denial at the server". Each
    // transition is proven here only through the fail-closed path a user takes: its screen turns the administrator away.
    const reasons: ReadonlyArray<readonly [string, string, string]> = [
      ['BP-BOARDING-PLACE-001', 'placement needs a seeded placement reviewer, bed and eligible learner; no such seed row or principal exists', '/boarding/placements'],
      ['BP-BOARDING-OCCUPANCY-001', 'occupancy needs seeded placements and observations and the writes need the in-memory CSRF proof', '/boarding/occupancy'],
      ['BP-BOARDING-ROLL-CALL-001', 'roll call needs a seeded house parent (warden or matron) principal and a versioned roster', '/boarding/roll-call'],
      ['BP-BOARDING-LEAVE-APPROVE-001', 'leave decision needs a seeded approver, leave request and custody snapshot', '/boarding/leave'],
      ['BP-BOARDING-DEPART-001 BP-BOARDING-HANDOVER-001 BP-BOARDING-RETURN-001', 'the three transitions need an approved leave, an authorized recipient and a house parent principal', '/boarding/transitions'],
    ];
    for (const [ids, why, route] of reasons) {
      test(`NOT_PROVEN: ${ids} ${why}. Proven here only: ${route} turns the administrator away (FR-010) and the screen offers no transition control`, async ({
        seededAdminPage: page,
      }) => {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await expectTurnedAway(page, route);
        await expect(page.getByRole('button', { name: /^(place|record|approve|depart|hand over|return|submit)/i })).toHaveCount(0);
      });
    }
  }),
);
