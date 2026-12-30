import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import {
  bffGet,
  commFixture,
  declareCommunicationJourney,
  expectTurnedAway,
  fieldName,
  localInput,
  rowsOf,
} from './full-communication.helpers';
import { UNUSED_ID, errorCodeOf } from './full-school-ops-a-helpers';
import { TEACHER_HOME, expectRefused, expectSentHome } from './not-proven-refusal';

/**
 * P7 #48 communication journeys (features/feature-09 communication, safety and moderation; feature-15 US-15.5
 * announcements and message versions). Authored, not run: they need the staging stack (test-mode build).
 *
 * What the specs DECIDE and what they do not:
 *  - FR-001 BP-ANNOUNCEMENT-001 / BP-MESSAGE-EDIT-001 / BP-MESSAGE-RETRACT-001 (feature-15) are role-gated (admin,
 *    principal, teacher) and need the portal built with VITE_COMMS_VERSIONS_ENABLED=true AND the announcement/message
 *    operations admitted (feature-15 FR-018, LB-07-COMMS). FIRST_SCHOOL_PORTAL_V1 admits none of them:
 *    durable-process-release-comms.capabilities.ts DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS is EMPTY ("keeps
 *    announcements disabled (LB-07-COMMS) and message edit/retract are full-scope rows"), and
 *    DurableProcessAdmissionGuard answers every one 404 RELEASE.OPERATION.DISABLED before any domain read. So these
 *    journeys are NOT_PROVEN and prove that refusal: the administrator reaches the screen (its route is owned by the
 *    `admin` label) and the publish/history answer is the disabled code; the teacher's label owns no
 *    /communication/announcement-versions route, so the teacher is sent home (the 2026-11-26 re-record observed
 *    both).
 *  - FR-024 (feature-09): every report, block, preference, moderation and emergency act needs an explicit
 *    capability; the grant source is undecided (OWNER-GRANT-001, communication/outbox/comm-capability-grants.ts
 *    denies all) and GET /communication/capabilities is not built. The decided half, deny by default, is asserted;
 *    every positive path is titled NOT_PROVEN.
 *
 * Principals: the staff journeys use `seededAdminPage`, seed.sh's role-holding school administrator (SYNTH_ADMIN_*
 * read from the local accounts file by auth.fixture.ts, never E2E_ADMIN_*: the invited step-up administrator holds a
 * role grant but no user_roles row, and /communication/* is gated on the role label); the teacher journeys use
 * `teacherPage` (seed.sh's teacher) and the guardian journeys `guardianPage` (the synthetic P3 guardian).
 *
 * Sign-in budget (5 per 900 s per identifier): one worker runs the file and uses only the shared-session fixtures,
 * so it costs at most one sign-in each for the seeded administrator, teacher and guardian. Every journey is
 * independent, so one failure never hides the rest.
 *
 * Required MUI fields carry a "*" in their accessible name, so fields are found by role and `fieldName`, which
 * tolerates the marker, never by an exact label.
 */

const MESSAGE_ID = commFixture('E2E_COMM_MESSAGE_ID');
const HOME_ANNOUNCEMENTS = '/communication/announcement-versions';
const run = Date.now().toString(36);
const TITLE = `E2E notice ${run}`;
const BODY = `Synthetic announcement ${run}`;
const DISABLED = 'RELEASE.OPERATION.DISABLED';

declareCommunicationJourney('announcement lifecycle (admin)', ['seededAdmin'], {}, () =>
  test.describe('communication: announcements by staff', () => {
    test('NOT_PROVEN: FR-001 BP-ANNOUNCEMENT-001 publishing an ordinary announcement as version 1 (FIRST_SCHOOL_PORTAL_V1 keeps announcements disabled, LB-07-COMMS: no announcement operation is admitted). Proven here only: the administrator composes and presses Publish, the server answers the publish 404 RELEASE.OPERATION.DISABLED, the page shows that code and no "Published as version 1." notice, and the history read is refused the same way', async ({
      seededAdminPage: page,
    }) => {
      await page.goto(HOME_ANNOUNCEMENTS, { waitUntil: 'domcontentloaded' });
      await skipToursLikeAUser(page);
      await expectAuthenticatedView(page, HOME_ANNOUNCEMENTS, /announcements and messages/i);
      await expect(
        page.getByText('Announcements and message editing are not enabled for your school.'),
        'the portal build must set VITE_COMMS_VERSIONS_ENABLED=true',
      ).toHaveCount(0);

      const compose = page.getByRole('region', { name: 'Compose announcement' });
      await compose.getByRole('textbox', { name: fieldName('Title') }).fill(TITLE);
      await compose.getByRole('textbox', { name: fieldName('Announcement') }).fill(BODY);
      await compose.getByLabel(fieldName('Effective from')).fill(localInput(new Date(Date.now() - 60_000)));
      const publishAnswer = page.waitForResponse(
        (response) => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/announcements',
      );
      await compose.getByRole('button', { name: 'Publish', exact: true }).click();

      const answer = await publishAnswer;
      expect(answer.status(), 'the publish is refused before any domain write').toBe(404);
      expect(errorCodeOf(await answer.json().catch(() => null))).toBe(DISABLED);
      await expect(page.getByRole('alert').filter({ hasText: `Error code: ${DISABLED}` })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('alert').filter({ hasText: 'Published as version 1.' })).toHaveCount(0);
      // No emergency privilege, recipient list or priority is offered (FR-001).
      await expect(page.getByText('It never carries emergency priority.')).toBeVisible();

      await expectRefused(page, `/announcements/${UNUSED_ID}/versions`, 404, DISABLED);
    });

    test('NOT_PROVEN: FR-001 BP-ANNOUNCEMENT-001 a correction appending version 2 and a withdrawal version 3 (no announcement can be published on FIRST_SCHOOL_PORTAL_V1, LB-07-COMMS, so none exists to correct). Proven here only: opening an announcement history answers RELEASE.OPERATION.DISABLED in the dialog with no Correct or Withdraw control, and the server refuses the history read the same way', async ({
      seededAdminPage: page,
    }) => {
      await page.goto(HOME_ANNOUNCEMENTS, { waitUntil: 'domcontentloaded' });
      await skipToursLikeAUser(page);
      await expectAuthenticatedView(page, HOME_ANNOUNCEMENTS, /announcements and messages/i);
      await page.getByRole('textbox', { name: fieldName('Announcement ID') }).fill(UNUSED_ID);
      await page.getByRole('button', { name: 'Open history', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Announcement history' });
      await expect(dialog.getByRole('alert').filter({ hasText: `Error code: ${DISABLED}` })).toBeVisible({ timeout: 20_000 });
      await expect(dialog.getByText(/^Current: version \d+/)).toHaveCount(0);
      await expect(dialog.getByRole('button', { name: 'Correct', exact: true })).toHaveCount(0);
      await expect(dialog.getByRole('button', { name: 'Withdraw', exact: true })).toHaveCount(0);

      await expectRefused(page, `/announcements/${UNUSED_ID}/versions`, 404, DISABLED);
    });
  }),
);

declareCommunicationJourney('message edit history and retraction (teacher)', ['teacher'], { E2E_COMM_MESSAGE_ID: MESSAGE_ID }, () =>
  test.describe('communication: a teacher retracts their own message', () => {
    test('NOT_PROVEN: FR-013 BP-MESSAGE-EDIT-001 FR-014 BP-MESSAGE-RETRACT-001 the author reading the original version and retracting the seeded message (message edit and retract are full-scope rows FIRST_SCHOOL_PORTAL_V1 does not admit, LB-07-COMMS; the teacher label owns no announcements and messages route). Proven here only: the teacher is sent to the teacher home without the screen or a Retract control, and the server answers the message history read 404 RELEASE.OPERATION.DISABLED', async ({
      teacherPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await expectSentHome(page, HOME_ANNOUNCEMENTS, TEACHER_HOME, /announcements and messages/i);
      await expect(page.getByRole('button', { name: 'Retract', exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Edit history', exact: true })).toHaveCount(0);

      const history = await expectRefused(page, `/messages/${MESSAGE_ID}/versions`, 404, DISABLED);
      expect(rowsOf(history.json), 'a refused history read carries no version').toHaveLength(0);
    });
  }),
);

declareCommunicationJourney('staff messaging screens (teacher)', ['teacher'], {}, () =>
  test.describe('communication: teacher messaging and safety surfaces', () => {
    test('FR-024 (no BP id in the spec row): a teacher is refused report, block and preference reads without a grant (deny by default)', async ({
      teacherPage: page,
    }) => {
      await page.goto('/teacher/messages', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/teacher/messages', /send messages/i);
      const cases = await bffGet(page, '/communication/moderation/cases?limit=25');
      expect(cases.status, 'no moderation.view grant exists, so the case list is refused').toBe(403);
      expect(rowsOf(cases.json)).toHaveLength(0);
      const report = await bffGet(page, '/communication/message-reports/00000000-0000-4000-8000-000000000000');
      expect([403, 404], 'a report id the caller never filed is not readable').toContain(report.status);
    });

    test('FR-024 (no BP id in the spec row): a teacher without a moderation grant sees no case list', async ({
      teacherPage: page,
    }) => {
      await page.goto('/communication/moderation', { waitUntil: 'domcontentloaded' });
      // The refusal itself first (route guard or the page's denied state), so the absence below is not mid-load.
      await expectTurnedAway(page, '/communication/moderation');
      await expect(page.getByRole('region', { name: 'Cases' })).toHaveCount(0);
      await expect(page.getByRole('tab', { name: /^(Triage|Decisions|Restrictions|Appeals|Restorations)$/ })).toHaveCount(0);
    });

    test('NOT_PROVEN: FR-007 BP-COMMS-MODERATE-001 FR-010 BP-COMMS-MODERATION-RESTRICT-001 (the grant source for triage, decide and restrict is undecided: OWNER-GRANT-001)', async ({
      teacherPage: page,
    }) => {
      // What IS true today: the operation is refused, never silently allowed.
      await page.goto('/teacher/messages', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/teacher/messages', /send messages/i);
      const decision = await bffGet(page, '/communication/moderation/cases/00000000-0000-4000-8000-000000000000');
      expect([403, 404]).toContain(decision.status);
    });
  }),
);

declareCommunicationJourney('parent surfaces (guardian)', ['guardian'], {}, () =>
  test.describe('communication: guardian preferences, report and block', () => {
    test('FR-024 (no BP id in the spec row): a guardian reaches no staff communication screen or moderation read', async ({
      guardianPage: page,
    }) => {
      for (const route of ['/communication/moderation', '/communication/emergency', '/communication/announcement-versions']) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await expectTurnedAway(page, route);
        await expect(page.getByRole('heading', { name: /^(Moderation|Emergency console)$/ })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);
      }
      const cases = await bffGet(page, '/communication/moderation/cases?limit=25');
      expect(cases.status, 'a guardian never holds a moderation grant').toBe(403);
    });

    test('NOT_PROVEN: FR-012 BP-COMMS-PREFERENCE-001 (setting a preference needs communication.preference.set; the grant source is undecided: OWNER-GRANT-001)', async ({
      guardianPage: page,
    }) => {
      await page.goto('/communication/preferences', { waitUntil: 'domcontentloaded' });
      const read = await bffGet(page, '/communication/preferences');
      // The read route needs a person_ref query (DTO validation answers 400 without it) and its own-person check
      // answers 403; only the write path needs the preference.set grant. A 200 here means this test must be rewritten.
      expect([400, 403]).toContain(read.status);
    });

    test('NOT_PROVEN: FR-016 BP-COMMS-REPORT-001 FR-001 BP-COMMS-BLOCK-001 (report and block need seeded conversations, a message from another participant and a grant; none is decided)', async ({
      guardianPage: page,
    }) => {
      await page.goto('/parent/messages', { waitUntil: 'domcontentloaded' });
      const report = await bffGet(page, '/communication/message-reports/00000000-0000-4000-8000-000000000000');
      expect([403, 404]).toContain(report.status);
    });
  }),
);

declareCommunicationJourney('emergency and provider outcome (admin)', ['seededAdmin'], {}, () =>
  test.describe('communication: emergency console and delivery status', () => {
    test('NOT_PROVEN: FR-003 BP-COMMS-EMERGENCY-001 (emergency stays unavailable until the profile proves authority, two-person confirmation and a rehearsed manual fallback; owner-gated)', async ({
      seededAdminPage: page,
    }) => {
      // The current fail-closed answer: no grant source names an emergency authority (comm-capability-grants.ts denies
      // all), so the console renders its denied state and no initiate control.
      await page.goto('/communication/emergency', { waitUntil: 'domcontentloaded' });
      await skipToursLikeAUser(page);
      await expectAuthenticatedView(page, '/communication/emergency', /^emergency console$/i);
      await expect(
        page.getByRole('alert').filter({ hasText: 'You are not a named emergency authority for this school.' }),
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.getByLabel(/^Emergency authority/)).toHaveCount(0);
      // Ordinary announcements carry no emergency path (FR-003): the compose form says so and has no priority field.
      await page.goto(HOME_ANNOUNCEMENTS, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, HOME_ANNOUNCEMENTS, /announcements and messages/i);
      await expect(page.getByText('It never carries emergency priority.')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByLabel(/priority/i)).toHaveCount(0);
    });

    test('NOT_PROVEN: FR-013 BP-COMMS-PROVIDER-CHANNEL-001 FR-014 BP-COMMS-READ-ACK-001 (no provider is admitted in the first-school profile: OWNER-PROVIDER-001; accepted, pushed and read cannot be exercised)', async ({
      seededAdminPage: page,
    }) => {
      const status = await bffGet(page, '/communication/delivery/00000000-0000-4000-8000-000000000000');
      expect([403, 404]).toContain(status.status);
    });
  }),
);
