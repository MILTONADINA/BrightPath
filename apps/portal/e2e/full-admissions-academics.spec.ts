import type { Page } from '@playwright/test';
import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import {
  expectScreenNotReachable,
  findQueueRow,
  resolveAdmissionsFixtures,
  runTag,
  serverAnswerAfter,
} from './full-admissions-academics-helpers';

/**
 * Admissions, timetable, report cards, exports and transcripts: the staff
 * (school administrator) browser journeys, each read back from the server.
 * Same method as the other list A files: the real portal screen, the
 * screen's own answer after a reload, and the server's own response behind it.
 * Synthetic data only. One administrator sign-in for the whole file (the
 * backend charges a durable password-login budget per submitted identifier,
 * and every spec file starts a fresh worker), so every journey here reuses the
 * shared administrator session and no test signs in on its own.
 *
 * Behaviour comes from features/feature-04-admissions.md (queue, review,
 * decision screens; "Decision N recorded: ADMIT. Not an offer and not
 * enrolment."), feature-89 (timetable list B), feature-52 (exports), feature-90
 * (transcripts) and the FIRST_SCHOOL_PORTAL_V1 profile, which collects no
 * transcripts, GPA or competency records and disables report cards and exports.
 *
 * What the tree does today (read, not assumed):
 *   - No first-school role holds an admissions, timetable, report-card, export
 *     or transcript capability (backend/src/auth/role-grants/
 *     first-school-role.catalogue.ts ROLE_CAPABILITIES) and the administrator's
 *     route allowlist (hooks/useCapabilities/roles-admin.ts) lists no /admissions,
 *     /exports or /tertiary route. OWNER-GRANT-001 is undecided, so those
 *     screens are deny-by-default: group 1 asserts exactly that.
 *   - /scheduling/timetable-authoring is reachable and shows the release-profile
 *     gate (pages/timetable-release-profile.ts, TIMETABLE_RELEASE_PROFILE_ENABLED
 *     = false): "Not available in this release." and no authoring tabs.
 *
 * NOT_PROVEN (each is undecided or blocked; implemented deny-by-default):
 *   BP-ADMISSION-DECIDE-001 / BP-APPLICATION-REVIEW-001: the review and decision
 *     journey is written in full but cannot pass until OWNER-GRANT-001 names a
 *     holder and the profile admits the operations; it also needs a seeded
 *     SUBMITTED application (the applicant surface that creates one is a later
 *     profile, LB-08), so it is declared only when E2E_ADMISSIONS_APPLICATION_ID
 *     is supplied.
 *   BP-REPORT-CARD-ISSUE-001: whether a report card may be issued is disabled in
 *     the profile; the legacy generator screen is still mounted. Only "no file is
 *     handed to the browser" is asserted.
 *
 * Seed needs (non-secret, from the environment): E2E_ADMISSIONS_APPLICATION_ID,
 * E2E_REPORT_CARD_LEARNER_ID, E2E_REPORT_CARD_TERM_ID. seed/e2e-principals.mjs
 * writes none of them today.
 */
const FIXTURES = resolveAdmissionsFixtures(process.env);
const TAG = runTag();
const APPLICATION_ID = FIXTURES.E2E_ADMISSIONS_APPLICATION_ID;

async function openScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

declareListAJourney('admissions and academics deny-by-default', ['admin'], {}, () =>
  test.describe('admissions, exports, transcripts and timetable are deny-by-default for the administrator', () => {
    test('BP-ADMISSION-DECIDE-001 deny-by-default (OWNER-GRANT-001 undecided, no /admissions route in the administrator allowlist): the administrator never reaches the applications queue or the lead inbox', async ({
      adminPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await expectScreenNotReachable(page, '/admissions/applications', /^applications$/i);
      await expectScreenNotReachable(page, '/admissions/leads', /^leads$/i);
    });

    test('BP-EXPORT-001 deny-by-default (no V1 profile enables exports, OWNER-EXPORT-001): the administrator never reaches the exports screen', async ({
      adminPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await expectScreenNotReachable(page, '/exports', /^exports$/i);
    });

    test('BP-TRANSCRIPT-001 deny-by-default (the profile collects no transcripts): the administrator never reaches the transcript request queue', async ({
      adminPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await expectScreenNotReachable(page, '/tertiary/transcripts', /transcript/i);
    });

    test('BP-TIMETABLE-VIEW-001 list B gate: the administrator reaches the timetable page and it says "Not available in this release." with no authoring tab', async ({
      adminPage: page,
    }) => {
      await openScreen(page, '/scheduling/timetable-authoring', /^timetable$/i);
      await expect(page.getByRole('status').filter({ hasText: 'Not available in this release.' })).toBeVisible({
        timeout: 15_000,
      });
      for (const tab of [/drafts/i, /manage slots/i, /class/i, /teacher/i]) {
        await expect(page.getByRole('tab', { name: tab })).toHaveCount(0);
      }
      // Read back after a reload: the gate is the page's answer, not a transient state.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/scheduling/timetable-authoring', /^timetable$/i);
      await expect(page.getByText('Not available in this release.')).toBeVisible({ timeout: 15_000 });
    });
  })
);

declareListAJourney(
  'report cards generator',
  ['admin'],
  { E2E_REPORT_CARD_LEARNER_ID: FIXTURES.E2E_REPORT_CARD_LEARNER_ID, E2E_REPORT_CARD_TERM_ID: FIXTURES.E2E_REPORT_CARD_TERM_ID },
  () =>
    test.describe('report cards are disabled in the first profile', () => {
      test('NOT_PROVEN: BP-REPORT-CARD-ISSUE-001 report cards are disabled in FIRST_SCHOOL_PORTAL_V1 but the legacy generator screen is mounted. Proven here only: asking for a seeded learner\'s report card hands the browser no file and shows no success notice', async ({
        adminPage: page,
      }) => {
        await openScreen(page, '/grades/report-cards', /report cards generator/i);
        await page.getByPlaceholder('Enter student ID...').first().fill(FIXTURES.E2E_REPORT_CARD_LEARNER_ID);
        await page.getByPlaceholder('Enter term ID...').first().fill(FIXTURES.E2E_REPORT_CARD_TERM_ID);

        let downloaded = false;
        page.on('download', () => {
          downloaded = true;
        });
        const answer = await serverAnswerAfter(page, 'GET', /\/report-cards\/student\//, async () => {
          await page.getByRole('button', { name: /generate & download/i }).click();
        }).catch(() => null);
        // The server either never sees the request (the portal's own capability check refused it) or refuses it.
        if (answer) expect(answer.status, 'a disabled report card must not be issued').toBeGreaterThanOrEqual(400);
        await page.waitForTimeout(1_000);
        expect(downloaded, 'no report card file may reach the browser').toBe(false);
        await expect(page.getByText('Report card generated successfully')).toHaveCount(0);
      });
    })
);

declareListAJourney(
  'admissions staff review and decision',
  ['admin'],
  { E2E_ADMISSIONS_APPLICATION_ID: APPLICATION_ID },
  () =>
    test.describe('admissions staff journeys', () => {
      test.describe.configure({ mode: 'serial' });
      const queueRead = /\/admissions\/applications$/;

      test(`NOT_PROVEN: BP-APPLICATION-REVIEW-001 (OWNER-GRANT-001 undecided: no role holds the review capability and the operation is disabled). Journey: the reviewer opens the seeded application, records a no-conflict In-review review, and after a reload the server's queue lists it as UNDER_REVIEW`, async ({
        adminPage: page,
      }) => {
        await openScreen(page, `/admissions/applications/${APPLICATION_ID}/review`, /review and decision/i);
        await page.getByRole('radio', { name: 'In review' }).check();
        await page.getByRole('radio', { name: 'I have no conflict with this applicant' }).check();
        await page.getByRole('button', { name: 'Record review' }).click();
        await expect(page.getByText('Review recorded.')).toBeVisible({ timeout: 15_000 });

        const read = await serverAnswerAfter(page, 'GET', queueRead, async () => {
          await page.goto('/admissions/applications', { waitUntil: 'domcontentloaded' });
        });
        expect(read.status).toBe(200);
        expect(findQueueRow(read.body, APPLICATION_ID)?.state, 'server state after the review').toBe('UNDER_REVIEW');
        await expect(page.getByRole('table', { name: 'Applications' }).getByRole('row').filter({ hasText: APPLICATION_ID })).toContainText(
          'UNDER_REVIEW',
        );
      });

      test(`NOT_PROVEN: BP-ADMISSION-DECIDE-001 (same blockers; the decision capability is separate from review and the decision-maker must not be conflicted). Journey: the decision-maker records ADMIT with one reason ${TAG}, sees "Not an offer and not enrolment.", and after a reload the server's queue lists the application as DECIDED`, async ({
        adminPage: page,
      }) => {
        await openScreen(page, `/admissions/applications/${APPLICATION_ID}/review`, /review and decision/i);
        await page.getByRole('radio', { name: /^Admit/ }).check();
        await page.getByLabel('Reason 1').fill(`E2E ${TAG} meets the published criteria`);
        await page.getByRole('button', { name: 'Record decision' }).click();
        await expect(
          page.getByText(/Decision \d+ recorded: ADMIT\. Not an offer and not enrolment\./),
        ).toBeVisible({ timeout: 15_000 });

        const read = await serverAnswerAfter(page, 'GET', queueRead, async () => {
          await page.goto('/admissions/applications', { waitUntil: 'domcontentloaded' });
        });
        expect(read.status).toBe(200);
        expect(findQueueRow(read.body, APPLICATION_ID)?.state, 'server state after the decision').toBe('DECIDED');
        // A decision is not an offer and never enrolment: the application is not offered or enrolled by it.
        expect(findQueueRow(read.body, APPLICATION_ID)?.state).not.toBe('OFFERED');
      });
    })
);
