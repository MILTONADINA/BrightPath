import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import { bffGet, commFixture, declareCommunicationJourney, localInput, rowsOf } from './full-communication.helpers';

/**
 * P7 #48 communication journeys (features/feature-09 communication, safety and moderation; feature-15 US-15.5
 * announcements and message versions). Authored, not run: they need the staging stack (test-mode build).
 *
 * What the specs DECIDE and what they do not:
 *  - FR-001 BP-ANNOUNCEMENT-001 / BP-MESSAGE-EDIT-001 / BP-MESSAGE-RETRACT-001 (feature-15) are decided and are
 *    role-gated (admin, principal, teacher); they need the portal built with VITE_COMMS_VERSIONS_ENABLED=true and
 *    the announcement/message operations admitted (feature-15 FR-018, LB-07-COMMS).
 *  - FR-024 (feature-09): every report, block, preference, moderation and emergency act needs an explicit
 *    capability; the grant source is undecided (OWNER-GRANT-001, communication/outbox/comm-capability-grants.ts
 *    denies all) and GET /communication/capabilities is not built. The decided half, deny by default, is asserted;
 *    every positive path is titled NOT_PROVEN.
 *
 * Sign-in budget (5 per 900 s per identifier): the file is SERIAL and uses only the shared-session fixtures, so it
 * costs at most one sign-in each for admin, teacher and guardian.
 */
test.describe.configure({ mode: 'serial' });

const MESSAGE_ID = commFixture('E2E_COMM_MESSAGE_ID');
const HOME_ANNOUNCEMENTS = '/communication/announcement-versions';
const run = Date.now().toString(36);
const TITLE = `E2E notice ${run}`;
const BODY = `Synthetic announcement ${run}`;
const CORRECTED = `Corrected announcement ${run}`;
let announcementId = '';

declareCommunicationJourney('announcement lifecycle (admin)', ['admin'], {}, () =>
  test.describe('communication: announcements by staff', () => {
    test('FR-001 BP-ANNOUNCEMENT-001: the administrator publishes one ordinary announcement; the server holds version 1', async ({
      adminPage: page,
    }) => {
      await page.goto(HOME_ANNOUNCEMENTS, { waitUntil: 'domcontentloaded' });
      await skipToursLikeAUser(page);
      await expectAuthenticatedView(page, HOME_ANNOUNCEMENTS, /announcements and messages/i);
      await expect(
        page.getByText('Announcements and message editing are not enabled for your school.'),
        'the portal build must set VITE_COMMS_VERSIONS_ENABLED=true',
      ).toHaveCount(0);

      await page.getByLabel('Title').first().fill(TITLE);
      await page.getByLabel('Announcement', { exact: true }).fill(BODY);
      await page.getByLabel('Effective from').fill(localInput(new Date(Date.now() - 60_000)));
      await page.getByRole('button', { name: 'Publish', exact: true }).click();

      const notice = page.getByRole('alert').filter({ hasText: 'Published as version 1.' });
      await expect(notice).toBeVisible({ timeout: 15_000 });
      const found = /Announcement ID:\s*([0-9a-f-]{36})/i.exec((await notice.textContent()) ?? '');
      expect(found, 'the success notice names the announcement id').not.toBeNull();
      announcementId = found?.[1] ?? '';
      // No emergency privilege, recipient list or priority is offered (FR-001).
      await expect(page.getByText('It never carries emergency priority.')).toBeVisible();

      const read = await bffGet(page, `/announcements/${announcementId}/versions`);
      expect(read.status, 'the author reads the version history back').toBe(200);
      const rows = rowsOf(read.json);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ version: 1, kind: 'PUBLISH', title: TITLE, audience_ref: 'all' });
    });

    test('FR-001 BP-ANNOUNCEMENT-001: a correction appends version 2 and a withdrawal version 3; version 1 stays', async ({
      adminPage: page,
    }) => {
      expect(announcementId, 'the publish journey ran first').not.toBe('');
      await page.goto(HOME_ANNOUNCEMENTS, { waitUntil: 'domcontentloaded' });
      await skipToursLikeAUser(page);
      await expectAuthenticatedView(page, HOME_ANNOUNCEMENTS, /announcements and messages/i);
      await page.getByLabel('Announcement ID').fill(announcementId);
      await page.getByRole('button', { name: 'Open history' }).click();
      const dialog = page.getByRole('dialog', { name: 'Announcement history' });

      await dialog.getByRole('button', { name: 'Correct' }).click();
      await dialog.getByLabel('Corrected announcement').fill(CORRECTED);
      await dialog.getByRole('button', { name: 'Save correction' }).click();
      await expect(dialog.getByText('Corrected. This is now version 2.')).toBeVisible({ timeout: 15_000 });

      await dialog.getByRole('button', { name: 'Withdraw', exact: true }).click();
      await dialog.getByRole('button', { name: 'Confirm withdraw' }).click();
      await expect(dialog.getByText('Withdrawn. This is now version 3.')).toBeVisible({ timeout: 15_000 });

      const rows = rowsOf((await bffGet(page, `/announcements/${announcementId}/versions`)).json);
      expect(rows.map((r) => r.version).sort()).toEqual([1, 2, 3]);
      expect(rows.find((r) => r.version === 1)).toMatchObject({ kind: 'PUBLISH', title: TITLE });
      expect(rows.find((r) => r.version === 3)).toMatchObject({ kind: 'WITHDRAWAL' });
    });
  }),
);

declareCommunicationJourney('message edit history and retraction (teacher)', ['teacher'], { E2E_COMM_MESSAGE_ID: MESSAGE_ID }, () =>
  test.describe('communication: a teacher retracts their own message', () => {
    test('FR-013 BP-MESSAGE-EDIT-001 FR-014 BP-MESSAGE-RETRACT-001: the author sees the original version and retracts; the server keeps both', async ({
      teacherPage: page,
    }) => {
      await page.goto(HOME_ANNOUNCEMENTS, { waitUntil: 'domcontentloaded' });
      await skipToursLikeAUser(page);
      await expectAuthenticatedView(page, HOME_ANNOUNCEMENTS, /announcements and messages/i);
      await page.getByLabel('Message ID').fill(MESSAGE_ID);

      await page.getByRole('button', { name: 'Edit history' }).click();
      const history = page.getByRole('dialog', { name: 'Message history' });
      await expect(history).toBeVisible();
      await history.getByRole('button', { name: 'Close' }).click();

      await page.getByRole('button', { name: 'Retract', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Retract this message?' });
      await dialog.getByRole('button', { name: 'Retract', exact: true }).click();
      await expect(dialog.getByText(/Message retracted\.|This message was already retracted\./)).toBeVisible({
        timeout: 15_000,
      });

      const kinds = rowsOf((await bffGet(page, `/messages/${MESSAGE_ID}/versions`)).json).map((r) => r.kind);
      expect(kinds, 'retraction appends a version, it never deletes the original').toEqual(
        expect.arrayContaining(['ORIGINAL', 'RETRACTION']),
      );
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
      await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBeTruthy();
      await expect(page.getByRole('region', { name: 'Cases' })).toHaveCount(0);
      await expect(page.getByRole('tab', { name: /^(Triage|Decisions|Restrictions|Appeals|Restorations)$/ })).toHaveCount(0);
    });

    test('FR-007 BP-COMMS-MODERATE-001 FR-010 BP-COMMS-MODERATION-RESTRICT-001 NOT_PROVEN (the grant source for triage, decide and restrict is undecided: OWNER-GRANT-001)', async ({
      teacherPage: page,
    }) => {
      // What IS true today: the operation is refused, never silently allowed.
      await page.goto('/teacher/messages', { waitUntil: 'domcontentloaded' });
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
        await expect(page.getByRole('heading', { name: /^(Moderation|Emergency console)$/ })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);
      }
      const cases = await bffGet(page, '/communication/moderation/cases?limit=25');
      expect(cases.status, 'a guardian never holds a moderation grant').toBe(403);
    });

    test('FR-012 BP-COMMS-PREFERENCE-001 NOT_PROVEN (setting a preference needs communication.preference.set; the grant source is undecided: OWNER-GRANT-001)', async ({
      guardianPage: page,
    }) => {
      await page.goto('/communication/preferences', { waitUntil: 'domcontentloaded' });
      const read = await bffGet(page, '/communication/preferences');
      // The read route needs a person_ref query (DTO validation answers 400 without it) and its own-person check
      // answers 403; only the write path needs the preference.set grant. A 200 here means this test must be rewritten.
      expect([400, 403]).toContain(read.status);
    });

    test('FR-016 BP-COMMS-REPORT-001 FR-001 BP-COMMS-BLOCK-001 NOT_PROVEN (report and block need seeded conversations, a message from another participant and a grant; none is decided)', async ({
      guardianPage: page,
    }) => {
      await page.goto('/parent/messages', { waitUntil: 'domcontentloaded' });
      const report = await bffGet(page, '/communication/message-reports/00000000-0000-4000-8000-000000000000');
      expect([403, 404]).toContain(report.status);
    });
  }),
);

declareCommunicationJourney('emergency and provider outcome (admin)', ['admin'], {}, () =>
  test.describe('communication: emergency console and delivery status', () => {
    test('FR-003 BP-COMMS-EMERGENCY-001 NOT_PROVEN (emergency stays unavailable until the profile proves authority, two-person confirmation and a rehearsed manual fallback; owner-gated)', async ({
      adminPage: page,
    }) => {
      await page.goto('/communication/emergency', { waitUntil: 'domcontentloaded' });
      // Ordinary announcements carry no emergency path (FR-003): the compose form says so and has no priority field.
      await page.goto(HOME_ANNOUNCEMENTS, { waitUntil: 'domcontentloaded' });
      await expect(page.getByLabel(/priority/i)).toHaveCount(0);
    });

    test('FR-013 BP-COMMS-PROVIDER-CHANNEL-001 FR-014 BP-COMMS-READ-ACK-001 NOT_PROVEN (no provider is admitted in the first-school profile: OWNER-PROVIDER-001; accepted, pushed and read cannot be exercised)', async ({
      adminPage: page,
    }) => {
      const status = await bffGet(page, '/communication/delivery/00000000-0000-4000-8000-000000000000');
      expect([403, 404]).toContain(status.status);
    });
  }),
);
