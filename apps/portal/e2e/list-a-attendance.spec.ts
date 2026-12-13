import { skipToursLikeAUser } from './list-a-tour';
import { declareAuditSearchJourney } from './list-a-audit';
import { declareSchoolReportJourney } from './list-a-report-view';
import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { expectRouteDenied } from './full-commercial-platform.helpers';
import { expectPolicyBackendDenied } from './list-a-role-backend';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys: daily attendance (LB-06-F16 portal
 * exception, online only). Every step is a real UI action through the BFF; the
 * persisted result is read back through the UI, never through a client SDK.
 *
 * The admin publishes a policy whose only configured session id is unique to
 * this run, so the teacher's session for today is always new and the run never
 * collides with a session committed by an earlier run. Synthetic data only.
 *
 * Preconditions on the local staging seed: the admin principal holds
 * BP-ATTENDANCE-POLICY-001 and the teacher principal holds the attendance
 * capabilities (first-school-role.catalogue.ts) for at least one cohort with
 * at least one enrolled learner.
 *
 * This file also declares the school audit search journey (list-a-audit.ts)
 * after its own: the backend charges a password-login budget per SUBMITTED
 * identifier (FR-002/FR-006, 5 per 900 s) and every spec file is a fresh worker
 * process with a fresh browser, so one file per journey group would sign the
 * administrator in once per file. Both journeys drive the administrator's
 * attendance policy, so they share this file's single sign-in. For the same
 * budget it then declares the school report projection journey
 * (list-a-report-view.ts), which opens the daily attendance projection.
 */
const SESSION_ID = `e2e-${Date.now().toString(36)}`;
/** A second configured session of the same policy, committed and then corrected (BP-ATTENDANCE-CORRECT-001). */
const CORRECTION_SESSION_ID = `${SESSION_ID}-c`;
const RUN = Date.now().toString(36);

declareListAJourney('attendance', ['admin', 'teacher'], {}, () =>
  test.describe.serial('list A attendance journeys', () => {
    test('BP-ATTENDANCE-POLICY-001: admin drafts and publishes a policy; the published version reads back as current', async ({
      adminPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await page.goto('/attendance/policy', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/attendance/policy', /attendance policy/i);

      await page.getByLabel('Configured sessions').fill(`${SESSION_ID}, ${CORRECTION_SESSION_ID}`);
      for (const status of ['Present', 'Absent', 'Excused']) {
        await page.getByRole('checkbox', { name: status }).check();
      }
      // BP-ATTENDANCE-CORRECT-001 refuses every correction unless the published policy names a window (no default).
      await page.getByLabel('Correction window (days, optional)').fill('7');
      await page.getByRole('button', { name: 'Save draft' }).click();

      const saved = page.getByRole('alert').filter({ hasText: /Draft version \d+ saved/ });
      await expect(saved).toBeVisible({ timeout: 15_000 });
      const draftNo = /Draft version (\d+) saved/.exec((await saved.textContent()) ?? '')?.[1];
      expect(draftNo, 'the success notice names the draft version').toBeTruthy();

      const draftRow = page.getByTestId(`policy-version-${draftNo}`);
      await expect(draftRow).toContainText(SESSION_ID);
      await expect(draftRow).toContainText('draft');
      await draftRow.getByRole('button', { name: 'Publish' }).click();
      await expect(
        page
          .getByRole('alert')
          .filter({ hasText: `Version ${draftNo} is now the published attendance policy.` })
      ).toBeVisible({ timeout: 15_000 });

      // Read back after a reload: the server now reports this version as current.
      await page.reload({ waitUntil: 'domcontentloaded' });
      const current = page.getByTestId('current-policy');
      await expect(current).toContainText(`Version ${draftNo}`, { timeout: 15_000 });
      await expect(current).toContainText(SESSION_ID);
      await expect(page.getByTestId(`policy-version-${draftNo}`)).toContainText('published');
    });

    test('BP-ATTENDANCE-SESSION-001 / BP-ATTENDANCE-CAPTURE-001 / BP-ATTENDANCE-COMMIT-001: teacher opens the configured session, marks every learner and commits once', async ({
      teacherPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await page.goto('/teacher/attendance/configured', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/teacher/attendance/configured', /mark attendance/i);
      await expect(page.getByTestId('no-policy')).toHaveCount(0);

      await page.getByRole('combobox', { name: 'Class' }).click();
      await page.getByRole('option').first().click();
      await page.getByRole('combobox', { name: 'Session' }).click();
      await page.getByRole('option', { name: SESSION_ID, exact: true }).click();
      await page.getByRole('button', { name: 'Open session' }).click();

      const roster = page.getByRole('list', { name: 'Session roster' });
      await expect(roster, 'the seeded cohort must have at least one learner').toBeVisible({
        timeout: 15_000,
      });
      const rows = roster.getByRole('listitem');
      const learners = await rows.count();
      expect(learners).toBeGreaterThan(0);
      // Every learner starts unmarked; there is no default and no mark-all.
      await expect(roster.getByText('Unmarked')).toHaveCount(learners);
      const commit = page.getByRole('button', { name: 'Commit attendance' });
      await expect(commit).toBeDisabled();

      for (let i = 0; i < learners; i += 1) {
        await rows
          .nth(i)
          .getByRole('button', { name: /^Present for / })
          .click();
      }
      await expect(page.getByTestId('marked-count')).toHaveText(
        `${learners} of ${learners} learners marked`
      );
      await commit.click();

      const success = page.getByTestId('commit-success');
      await expect(success).toContainText('Attendance committed. Effect id:', { timeout: 15_000 });
      await expect(success.locator('strong')).not.toBeEmpty();
    });

    test('BP-ATTENDANCE-PROJECTION-001: the committed session reads back closed with the committed marks after a reload', async ({
      teacherPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await page.goto('/teacher/attendance/configured', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/teacher/attendance/configured', /mark attendance/i);

      await page.getByRole('combobox', { name: 'Class' }).click();
      await page.getByRole('option').first().click();
      await page.getByRole('combobox', { name: 'Session' }).click();
      await page.getByRole('option', { name: SESSION_ID, exact: true }).click();
      await page.getByRole('button', { name: 'Open session' }).click();

      // Re-opening returns the one existing aggregate; it is committed, so the
      // projection shows it closed and every learner carries the committed mark.
      await expect(page.getByTestId('commit-closed')).toHaveText(
        'This session is already committed. Use a correction to change it.',
        { timeout: 15_000 }
      );
      const roster = page.getByRole('list', { name: 'Session roster' });
      const rows = roster.getByRole('listitem');
      const learners = await rows.count();
      expect(learners).toBeGreaterThan(0);
      await expect(roster.getByText('Unmarked')).toHaveCount(0);
      for (let i = 0; i < learners; i += 1) {
        await expect(rows.nth(i).getByRole('button', { name: /^Present for / })).toHaveAttribute(
          'aria-pressed',
          'true'
        );
      }
      await expect(page.getByRole('button', { name: 'Commit attendance' })).toHaveCount(0);
    });

    test('BP-ATTENDANCE-CORRECT-001: teacher corrects one committed mark with a reason; the server appends version 2 and the projection reads back the corrected status', async ({
      teacherPage: page,
    }) => {
      await skipToursLikeAUser(page);
      await page.goto('/teacher/attendance/configured', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/teacher/attendance/configured', /mark attendance/i);
      await page.getByRole('combobox', { name: 'Class' }).click();
      await page.getByRole('option').first().click();
      await page.getByRole('combobox', { name: 'Session' }).click();
      await page.getByRole('option', { name: CORRECTION_SESSION_ID, exact: true }).click();
      await page.getByRole('button', { name: 'Open session' }).click();

      const roster = page.getByRole('list', { name: 'Session roster' });
      await expect(roster).toBeVisible({ timeout: 15_000 });
      const rows = roster.getByRole('listitem');
      const learners = await rows.count();
      expect(learners).toBeGreaterThan(0);
      for (let i = 0; i < learners; i += 1) {
        await rows.nth(i).getByRole('button', { name: /^Present for / }).click();
      }
      await page.getByRole('button', { name: 'Commit attendance' }).click();
      await expect(page.getByTestId('commit-success')).toBeVisible({ timeout: 15_000 });

      // The committed marks are listed read-only; the first one is corrected, never edited.
      const committed = page.getByRole('region', { name: 'Committed marks' });
      const firstMark = committed.getByRole('listitem').first();
      await expect(firstMark.getByTestId('committed-mark-version')).toHaveText('Present, version 1');
      await firstMark.getByRole('button', { name: 'Correct with reason' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('combobox', { name: 'Corrected status' }).click();
      await page.getByRole('option', { name: 'Absent' }).click();
      await dialog.getByRole('textbox', { name: /Reason for correction/ }).fill(`E2E correction ${RUN}`);
      await dialog.getByRole('button', { name: 'Save correction' }).click();
      await expect(dialog.getByTestId('correction-committed')).toBeVisible({ timeout: 15_000 });
      await dialog.getByRole('button', { name: 'Close' }).click();
      // The row follows the server's CorrectionView: version 2, the corrected status.
      await expect(firstMark.getByTestId('committed-mark-version')).toHaveText('Absent, version 2');

      // Read back through the projection after a reload: the corrected learner is Absent.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByRole('combobox', { name: 'Class' }).click();
      await page.getByRole('option').first().click();
      await page.getByRole('combobox', { name: 'Session' }).click();
      await page.getByRole('option', { name: CORRECTION_SESSION_ID, exact: true }).click();
      await page.getByRole('button', { name: 'Open session' }).click();
      await expect(page.getByTestId('commit-closed')).toBeVisible({ timeout: 15_000 });
      await expect(
        roster.getByRole('listitem').getByRole('button', { name: /^Absent for /, pressed: true })
      ).toHaveCount(1);
    });
  })
);

// The administrator's audit search journey, in the sign-in this file already made (see the file docblock).
declareAuditSearchJourney();

// The administrator's school report projection journey (list A row 43), same sign-in.
declareSchoolReportJourney();

// Policy boundaries reuse this file's administrator observer and add no administrator sign-in.
declareListAJourney('role boundary teacher', ['teacher', 'admin'], {}, () =>
  test.describe('list A role boundaries: teacher', () => {
    test('BP-ATTENDANCE-POLICY-001 (backend refusal assertions added; staging NOT_PROVEN): the teacher is turned away from the attendance policy screen, the school access screen and the fee drafts screen', async ({
      teacherPage: page,
      adminPage,
    }) => {
      await expectPolicyBackendDenied(page, adminPage);
      await expectRouteDenied(page, '/attendance/policy', /attendance policy/i);
      await expectRouteDenied(page, '/admin/role-grants', /school access/i);
      await expectRouteDenied(page, '/finance/collection/fee-drafts', /fee drafts and versions/i);
      await expectRouteDenied(page, '/students/onboard', /add one learner/i);
    });
  })
);

declareListAJourney('role boundary platform operator', ['operator', 'admin'], {}, () =>
  test.describe('list A role boundaries: platform operator', () => {
    // No successful write or step-up is intended; reuse the shared operator session.
    test.use({ readOnlyJourneys: true });

    test('BP-ATTENDANCE-POLICY-001 (backend refusal assertions added; staging NOT_PROVEN): the platform operator is turned away from school screens: attendance policy, learner onboarding, teacher grade entry and fee drafts', async ({
      operatorPage: page,
      adminPage,
    }) => {
      await expectPolicyBackendDenied(page, adminPage);
      await expectRouteDenied(page, '/attendance/policy', /attendance policy/i);
      await expectRouteDenied(page, '/students/onboard', /add one learner/i);
      await expectRouteDenied(page, '/grades/class-entry', /grade entry/i);
      await expectRouteDenied(page, '/finance/collection/fee-drafts', /fee drafts and versions/i);
    });
  })
);
