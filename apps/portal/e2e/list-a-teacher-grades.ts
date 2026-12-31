import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import type { Page } from '@playwright/test';
import { skipToursLikeAUser } from './list-a-tour';
import { captureAuditMutation, expectAuditSearchFindsMutation } from './list-a-audit';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys of the teacher: versioned grade draft
 * and submission (BP-GRADE-DRAFT-001, BP-GRADE-SUBMIT-001).
 *
 * Portal control: /grades/class-entry (GradeEntry -> GradeLifecycleEntry),
 * now offered to the teacher role. Each learner's score is saved as a DRAFT
 * version, then the whole cohort is submitted for review; nothing reads
 * "published". The read-back reloads the page and reopens the assessment, so
 * the states shown come from the server.
 *
 *   E2E_TEACHER_GRADE_ASSESSMENT_ID   an assessment of one of the teacher's
 *                                     classes, maximum at least 1, with no
 *                                     grade version yet (fresh for every run)
 *
 * Not a spec file: list-a-grades.spec.ts declares this journey FIRST and the
 * grade review journey after it in one serial file, because the review
 * consumes this submission.
 */
const ASSESSMENT_ID = listAFixture('E2E_TEACHER_GRADE_ASSESSMENT_ID');

async function openAssessment(page: Page) {
  // /grades/* auto-starts the grades onboarding tour for a fresh browser; its backdrop blocks the list.
  await skipToursLikeAUser(page);
  await page.goto('/grades/class-entry', { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, '/grades/class-entry', /grade entry/i);
  // FR-022: the assessment is opened from the teacher's own list, page by page.
  await expect(page.getByRole('list', { name: 'Your assessments' })).toBeVisible({ timeout: 15_000 });
  const open = page.locator(`button[data-assessment-id="${ASSESSMENT_ID}"]`);
  const more = page.getByRole('button', { name: 'Load more' });
  while ((await open.count()) === 0 && (await more.count()) > 0) {
    await more.click();
    await expect(page.getByRole('button', { name: 'Load more', disabled: true })).toHaveCount(0);
  }
  await open.click();
  const table = page.getByRole('table', { name: 'Grade drafts' });
  await expect(table, 'the seeded assessment must have a roster').toBeVisible({ timeout: 15_000 });
  return table;
}

/** Declares the teacher draft and submission journey (called by list-a-grades.spec.ts before the review). */
export function declareTeacherGradeJourney(): void {
  declareListAJourney(
    'teacher grade draft and submission',
    ['teacher', 'admin'],
    { E2E_TEACHER_GRADE_ASSESSMENT_ID: ASSESSMENT_ID },
    () =>
      test.describe.serial('list A teacher grade draft and submission journeys', () => {
        test('BP-GRADE-DRAFT-001: the teacher saves a draft score for every learner; each reads back as a pending draft', async ({
          teacherPage: page,
        }) => {
          const table = await openAssessment(page);
          const rows = table.getByRole('row').filter({ has: page.getByTestId('grade-state-chip') });
          const learners = await rows.count();
          expect(learners).toBeGreaterThan(0);
          await expect(page.getByTestId('submit-readiness')).toContainText('Cannot submit yet');

          for (let i = 0; i < learners; i += 1) {
            const row = rows.nth(i);
            await row.getByRole('textbox', { name: /^Score for / }).fill('1');
            await row.getByRole('button', { name: /^Save draft for / }).click();
            await expect(row.getByText('Draft saved · pending, not published')).toBeVisible({
              timeout: 15_000,
            });
          }

          await page.reload({ waitUntil: 'domcontentloaded' });
          const reread = await openAssessment(page);
          await expect(
            reread
              .getByTestId('grade-state-chip')
              .filter({ hasText: 'Draft · pending, not published' })
          ).toHaveCount(learners, { timeout: 15_000 });
          await expect(page.getByTestId('submit-readiness')).toHaveText(
            'All learners have a saved draft.'
          );
        });

        test('BP-GRADE-SUBMIT-001: the teacher submits the drafts for review; every grade reads back submitted, not published', async ({
          teacherPage: page,
          adminSeparatePage,
        }) => {
          expect(page, 'teacher and audit administrator need different pages').not.toBe(
            adminSeparatePage
          );
          expect(page.context(), 'teacher and audit administrator need isolated sessions').not.toBe(
            adminSeparatePage.context()
          );
          const table = await openAssessment(page);
          const learners = await table.getByTestId('grade-state-chip').count();
          expect(learners).toBeGreaterThan(0);
          const mutation = await captureAuditMutation(page, 'grade-submit', () =>
            page.getByRole('button', { name: 'Submit for review' }).click()
          );
          await expect(
            page.getByRole('alert').filter({
              hasText: `${learners} grade(s) submitted for review · pending, not published.`,
            })
          ).toBeVisible({ timeout: 15_000 });
          await expect(page.getByTestId('submit-refusal')).toHaveCount(0);

          await page.reload({ waitUntil: 'domcontentloaded' });
          const reread = await openAssessment(page);
          await expect(
            reread
              .getByTestId('grade-state-chip')
              .filter({ hasText: 'Submitted · pending review, not published' })
          ).toHaveCount(learners, { timeout: 15_000 });
          await expect(reread.getByText('Published', { exact: true })).toHaveCount(0);
          await expectAuditSearchFindsMutation(adminSeparatePage, mutation);
        });
      })
  );
}
