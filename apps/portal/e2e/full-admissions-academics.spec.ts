import type { Page } from '@playwright/test';
import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import {
  expectScreenNotReachable,
  expectRouteAbsentFromBuild,
  resolveAdmissionsFixtures,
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
 * E2E_REPORT_CARD_LEARNER_ID, E2E_REPORT_CARD_TERM_ID, written by
 * seed/e2e-principals-p7.mjs to e2e-fixtures.local.env (the environment still wins).
 *
 * Principal: the school administrator is `seededAdminPage`, seed.sh's role-holding administrator (SYNTH_ADMIN_*
 * read from the gitignored local accounts file by auth.fixture.ts; auth-principals.ts `seededAdmin`). It is never
 * E2E_ADMIN_*: the runner exports those as the invited step-up administrator, which holds a role GRANT but no
 * user_roles row, so the portal's role-label route allowlist refuses it before the screen a journey proves, and a
 * denial observed with it would prove nothing about the feature boundary.
 */
const FIXTURES = resolveAdmissionsFixtures({
  E2E_ADMISSIONS_APPLICATION_ID: listAFixture('E2E_ADMISSIONS_APPLICATION_ID'),
  E2E_REPORT_CARD_LEARNER_ID: listAFixture('E2E_REPORT_CARD_LEARNER_ID'),
  E2E_REPORT_CARD_TERM_ID: listAFixture('E2E_REPORT_CARD_TERM_ID'),
});
const APPLICATION_ID = FIXTURES.E2E_ADMISSIONS_APPLICATION_ID;

async function openScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

declareListAJourney('admissions and academics deny-by-default', ['seededAdmin'], {}, () =>
  test.describe('admissions, exports, transcripts and timetable are deny-by-default for the administrator', () => {
    test('BP-ADMISSION-DECIDE-001 deny-by-default (OWNER-GRANT-001 undecided, no /admissions route in the administrator allowlist): the administrator never reaches the applications queue or the lead inbox', async ({
      seededAdminPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await expectScreenNotReachable(page, '/admissions/applications', /^applications$/i);
      await expectScreenNotReachable(page, '/admissions/leads', /^leads$/i);
    });

    test('BP-EXPORT-001 deny-by-default (no V1 profile enables exports, OWNER-EXPORT-001): /exports is absent from the build, so the administrator gets the not-found page and never the exports screen', async ({
      seededAdminPage: page,
    }) => {
      // feature-52: "no uploads, downloads, attachments, exports ... all absent from the build"; the route module
      // (routes/exports.routes.ts) registers nothing while the cohort-export build gate is closed, so the denial is
      // the portal's catch-all not-found page on /exports, not a guard redirect or an Access Denied screen.
      await skipToursLikeAUser(page);
      await expectRouteAbsentFromBuild(page, '/exports', /^exports$/i, /\/exports(\/|$)/);
    });

    test('BP-TRANSCRIPT-001 deny-by-default (the profile collects no transcripts): the administrator never reaches the transcript request queue', async ({
      seededAdminPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await expectScreenNotReachable(page, '/tertiary/transcripts', /transcript/i);
    });

    test('BP-TIMETABLE-VIEW-001 list B gate: the administrator reaches the timetable page and it says "Not available in this release." with no authoring tab', async ({
      seededAdminPage: page,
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
  ['seededAdmin'],
  { E2E_REPORT_CARD_LEARNER_ID: FIXTURES.E2E_REPORT_CARD_LEARNER_ID, E2E_REPORT_CARD_TERM_ID: FIXTURES.E2E_REPORT_CARD_TERM_ID },
  () =>
    test.describe('report cards are disabled in the first profile', () => {
      test('NOT_PROVEN: BP-REPORT-CARD-ISSUE-001 report cards are disabled in FIRST_SCHOOL_PORTAL_V1 but the legacy generator screen is mounted. Proven here only: asking for a seeded learner\'s report card hands the browser no file and shows no success notice', async ({
        seededAdminPage: page,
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
  ['seededAdmin'],
  { E2E_ADMISSIONS_APPLICATION_ID: APPLICATION_ID },
  () =>
    test.describe('admissions staff journeys', () => {
      test.describe.configure({ mode: 'serial' });

      /**
       * Fail-closed proof shared by both journeys: the review screen of a seeded application never mounts for the
       * administrator, none of its controls or success notices appear, and no write to /admissions leaves the browser,
       * so the application's state cannot have changed.
       */
      async function expectReviewScreenFailsClosed(page: Page, controls: string[], notice: RegExp): Promise<void> {
        const writes: string[] = [];
        page.on('request', (request) => {
          if (request.method() !== 'GET' && /\/admissions\//.test(new URL(request.url()).pathname)) {
            writes.push(`${request.method()} ${new URL(request.url()).pathname}`);
          }
        });
        await skipToursLikeAUser(page);
        await expectScreenNotReachable(page, `/admissions/applications/${APPLICATION_ID}/review`, /review and decision/i);
        for (const control of controls) {
          await expect(page.getByRole('button', { name: control })).toHaveCount(0);
        }
        await expect(page.getByText(notice)).toHaveCount(0);
        // Read back after a reload: the refusal is the screen's stable answer, and nothing was written meanwhile.
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name: /review and decision/i })).toHaveCount(0);
        expect(writes, 'no admissions write may leave the browser').toEqual([]);
      }

      test(`NOT_PROVEN: BP-APPLICATION-REVIEW-001 (OWNER-GRANT-001 undecided: no role holds the review capability, and /admissions is not admitted in FIRST_SCHOOL_PORTAL_V1). Proven here only the fail-closed behaviour: the administrator never reaches the review screen, sees no "Record review" control or "Review recorded." notice, and sends no admissions write`, async ({
        seededAdminPage: page,
      }) => {
        await expectReviewScreenFailsClosed(page, ['Record review'], /review recorded\./i);
      });

      test(`NOT_PROVEN: BP-ADMISSION-DECIDE-001 (same blockers; the decision capability is separate from review and no role holds it). Proven here only the fail-closed behaviour: the administrator never reaches the decision screen, sees no "Record decision" control or "Decision N recorded" notice, and sends no admissions write`, async ({
        seededAdminPage: page,
      }) => {
        await expectReviewScreenFailsClosed(page, ['Record decision'], /Decision \d+ recorded/);
      });
    })
);
