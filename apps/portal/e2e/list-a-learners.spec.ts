import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectRouteDenied } from './full-commercial-platform.helpers';
import { expectAuthenticatedView } from './authenticated-view';
import { declareSessionRevocationJourney } from './list-a-sessions';
import { declareAssessmentJourneys } from './list-a-assessment';
import { declarePeopleJourneys } from './list-a-people';
import { declareAcademicSetupJourneys } from './list-a-academic';
import { captureAuditMutation, expectAuditSearchFindsMutation } from './list-a-audit';
import { declareUnsavedInputJourneys } from './list-a-unsaved-input';
import { expectPlatformGrantBackendDenied } from './list-a-role-backend';
import { freshWithdrawalEnrolment } from './withdrawal-fixture';
import {
  ROSTER_CREATION_CASES,
  ROSTER_CLASS_NOT_SAVED_NOTICE,
  ROSTER_LEARNER_ONLY_NOTICE,
  rosterJourneyInput,
} from './roster-journey-input';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys: learner records (LB-06-F01 Path 1
 * and feature 14 withdrawal). Real UI actions through the BFF; results are read
 * back through the UI. Synthetic data only: the learner number and name are
 * unique to the run and carry an E2E prefix.
 *
 *   E2E_ROSTER_PERIOD          academic period name offered on /students/roster-batch
 *   E2E_WITHDRAW_ENROLMENT_ID  local stack B synthetic template (may be consumed);
 *                            bootstrap a new learner/enrolment without altering it
 *
 * Row 51 creates learner records only; no seeded class is required. Both an
 * empty class slot and a synthetic, unresolved class hint are exercised. A
 * supplied class is advisory and is not saved. This is not proof of row 21
 * BP-ENROLMENT-CREATE-001: list-a-enrolment.ts separately authorizes a prerequisite,
 * places a fresh learner and reads the membership back through durable intent replay.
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
const ENROLMENT = listAFixture('E2E_WITHDRAW_ENROLMENT_ID');
const PLATFORM_GRANTEE = listAFixture('E2E_PLATFORM_GRANTEE_ID');
const RUN = Date.now().toString(36).toUpperCase();

declareListAJourney('roster batch', ['admin'], { E2E_ROSTER_PERIOD: PERIOD }, () =>
  test.describe('list A learner record journeys: roster batch', () => {
    for (const scenario of ROSTER_CREATION_CASES) {
      test(`BP-LEARNER-ONBOARD-BATCH-001: admin validates then commits ${scenario.label}; the learner reads back in the student list (creation only, not placement)`, async ({
        adminPage: page,
      }) => {
        const { learner, paste } = rosterJourneyInput(`${RUN}${scenario.key}`, scenario.classText);
        const learnerNumber = learner.learner_number;
        const lastName = learner.last_name;
        await page.goto('/students/roster-batch', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(
          page,
          '/students/roster-batch',
          /enter your existing roster/i
        );

        await page.getByRole('combobox', { name: 'Academic period' }).click();
        await page.getByRole('option', { name: PERIOD, exact: true }).click();
        await expect(page.getByText(ROSTER_LEARNER_ONLY_NOTICE, { exact: true })).toBeVisible();
        await page.getByLabel('Paste rows').fill(paste);
        await page.getByRole('button', { name: 'Add pasted rows' }).click();
        if (scenario.classText) {
          await expect(
            page.getByText(ROSTER_CLASS_NOT_SAVED_NOTICE, { exact: true })
          ).toBeVisible();
        } else {
          await expect(page.getByText('Fix these rows before validating')).toHaveCount(0);
        }

        // An advisory is not a blocking error, even when its class hint is unresolved.
        await expect(page.getByRole('button', { name: 'Validate', exact: true })).toBeEnabled();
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
        await expect(page.getByText(ROSTER_LEARNER_ONLY_NOTICE, { exact: true })).toBeVisible();

        // Use the screen's reset, not storage injection: the shared tab retains its resume pointer.
        await page.getByRole('button', { name: 'Start a new batch', exact: true }).click();
        await expect(page.getByRole('combobox', { name: 'Academic period' })).toBeVisible();

        // Read back: the committed learner is a real record of this school.
        await page.goto('/students', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/students', /student management/i);
        await page
          .getByPlaceholder('Search students by name, ID, or guardian...')
          .fill(learnerNumber);
        await expect(page.getByText(lastName).first()).toBeVisible({ timeout: 15_000 });
        await expectAuditSearchFindsMutation(page, mutation);
      });
    }
  })
);

declareListAJourney('withdrawal', ['admin'], { E2E_WITHDRAW_ENROLMENT_ID: ENROLMENT }, () =>
  test.describe('list A learner record journeys: withdrawal', () => {
    test('BP-PROGRESSION-WITHDRAW-001: admin withdraws one active enrolment from today with a reason; the recorded exit reads back after a reload', async ({
      adminPage: page,
    }) => {
      // Keep the shared sign-in and all server limits; only the consumed
      // synthetic learner/enrolment is replaced, never any rate-control state.
      const enrolment = freshWithdrawalEnrolment(ENROLMENT);
      const route = `/academic/enrollments/${enrolment}/withdraw`;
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

// List A role boundary for the school administrator (moved from list-a-role-boundaries.spec.ts): this file
// already signs the administrator in, so the boundary adds no sign-in to the login budget (harness.check.ts).
declareListAJourney('role boundary school administrator', ['admin', 'teacher'], { E2E_PLATFORM_GRANTEE_ID: PLATFORM_GRANTEE }, () =>
  test.describe('list A role boundaries: school administrator', () => {
    test('BP-GRANT-ISSUE-001 (platform scope; backend refusal and exact-grantee grant read-back; staging NOT_PROVEN):the school administrator is turned away from the platform access screen that only the platform operator holds', async ({
      adminSeparatePage: page,
      teacherPage,
    }) => {
      await expectPlatformGrantBackendDenied(page, teacherPage, PLATFORM_GRANTEE);
      await expectRouteDenied(page, '/platform-admin/platform-grants', /platform access/i);
    });
  })
);
