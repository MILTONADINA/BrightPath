import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { declareSessionRevocationJourney } from './list-a-sessions';
import { declareAssessmentJourneys } from './list-a-assessment';
import { declarePeopleJourneys } from './list-a-people';
import { declareAcademicSetupJourneys } from './list-a-academic';
import { captureAuditMutation, expectAuditSearchFindsMutation } from './list-a-audit';
import { declareUnsavedInputJourneys } from './list-a-unsaved-input';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys: learner records (LB-06-F01 Path 1
 * and feature 14 withdrawal). Real UI actions through the BFF; results are read
 * back through the UI. Synthetic data only: the learner number and name are
 * unique to the run and carry an E2E prefix.
 *
 *   E2E_ROSTER_PERIOD          academic period name offered on /students/roster-batch
 *   E2E_ROSTER_CLASS           class name or code of that period (has a grade level)
 *   E2E_WITHDRAW_ENROLMENT_ID  an ACTIVE synthetic enrolment, fresh for every run
 *
 * The portal has no navigation into the withdraw screen; it is reached by its
 * route with the enrolment id, exactly as a deep link would.
 *
 * This file also declares the named-principal session revocation journey
 * (list-a-sessions.ts) after its own: one worker process is one browser and one
 * sign-in per principal, and the administrator's sign-in budget (FR-002/FR-006,
 * 5 per identifier per 900 s) has no room for a spec file per administrator
 * journey. Both journeys administer one person's record, so they share it.
 * For the same budget it then declares the administrator's assessment policy
 * and definition journeys (list-a-assessment.ts), the academic record the
 * learner's grades are made under.
 * For the same budget it declares the people journeys (list-a-people.ts: staff
 * invitation issue and revoke, single-learner onboarding) before the session
 * revocation, so the first invitation is the session's first ROLE_GRANT step-up.
 * For the same budget it last declares the academic setup journeys
 * (list-a-academic.ts: calendar, level, subject, cohort, assignment).
 */
const PERIOD = listAFixture('E2E_ROSTER_PERIOD');
const CLASS = listAFixture('E2E_ROSTER_CLASS');
const ENROLMENT = listAFixture('E2E_WITHDRAW_ENROLMENT_ID');
const RUN = Date.now().toString(36).toUpperCase();

declareListAJourney(
  'roster batch',
  ['admin'],
  { E2E_ROSTER_PERIOD: PERIOD, E2E_ROSTER_CLASS: CLASS },
  () =>
    test.describe('list A learner record journeys: roster batch', () => {
      test('BP-LEARNER-ONBOARD-BATCH-001 / BP-ENROLMENT-CREATE-001: admin validates then commits a typed roster row; the learner reads back in the student list', async ({
        adminPage: page,
      }) => {
        const learnerNumber = `E2E-${RUN}`;
        const lastName = `Roster${RUN}`;
        await page.goto('/students/roster-batch', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(
          page,
          '/students/roster-batch',
          /enter your existing roster/i
        );

        await page.getByRole('combobox', { name: 'Academic period' }).click();
        await page.getByRole('option', { name: PERIOD, exact: true }).click();
        await page.getByLabel('Paste rows').fill(`${learnerNumber},E2E,${lastName},${CLASS}`);
        await page.getByRole('button', { name: 'Add pasted rows' }).click();
        await expect(page.getByText('Fix these rows before validating')).toHaveCount(0);

        await page.getByRole('button', { name: 'Validate', exact: true }).click();
        await expect(
          page.getByText('Validation finished. Nothing has been saved yet.')
        ).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText('1 ready to save, 0 need attention.')).toBeVisible();

        const mutation = await captureAuditMutation(page, 'learner-commit', () =>
          page.getByRole('button', { name: 'Commit', exact: true }).click()
        );
        await expect(page.getByText('1 learner was saved.')).toBeVisible({ timeout: 60_000 });
        const outcome = page.getByTestId('roster-outcome-row-0');
        await expect(outcome).toContainText(learnerNumber);
        await expect(outcome).toContainText('Committed');

        // Read back: the committed learner is a real record of this school.
        await page.goto('/students', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/students', /student management/i);
        await page
          .getByPlaceholder('Search students by name, ID, or guardian...')
          .fill(learnerNumber);
        await expect(page.getByText(lastName).first()).toBeVisible({ timeout: 15_000 });
        await expectAuditSearchFindsMutation(page, mutation);
      });
    })
);

declareListAJourney('withdrawal', ['admin'], { E2E_WITHDRAW_ENROLMENT_ID: ENROLMENT }, () =>
  test.describe('list A learner record journeys: withdrawal', () => {
    test('BP-PROGRESSION-WITHDRAW-001: admin withdraws one active enrolment from today with a reason; the recorded exit reads back after a reload', async ({
      adminPage: page,
    }) => {
      const route = `/academic/enrollments/${ENROLMENT}/withdraw`;
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, route, /withdraw learner/i);

      // The effective date defaults to today on the school calendar.
      await expect(page.getByLabel(/^Effective date \(school time, /)).not.toHaveValue('');
      await page.getByLabel('Reason details (optional)').fill('Synthetic E2E withdrawal');
      await page.getByRole('button', { name: 'Withdraw learner' }).click();

      const confirm = page.getByRole('dialog', { name: 'Confirm withdrawal' });
      await expect(confirm).toContainText('Fees, grades and records are kept.');
      await confirm.getByRole('button', { name: 'Confirm withdrawal' }).click();

      const result = page.getByRole('heading', { name: 'Learner withdrawn' });
      await expect(result).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Reason: Voluntary withdrawal')).toBeVisible();

      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { name: 'Learner withdrawn' })).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.getByRole('button', { name: 'Withdraw learner' })).toHaveCount(0);
    });
  })
);

// The administrator's people journeys (list A rows 10, 12 and 50), in the same sign-in.
declareUnsavedInputJourneys('admin');
declarePeopleJourneys();

// The administrator's named-principal session revocation journey, in the sign-in this file already made.
declareSessionRevocationJourney();

// The administrator's assessment policy and definition journeys (list A rows 20 and 29), same sign-in.
declareAssessmentJourneys();

// The administrator's academic setup journeys (list A rows 15-19), same sign-in.
declareAcademicSetupJourneys();
