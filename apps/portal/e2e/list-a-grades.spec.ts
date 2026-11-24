import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import type { Locator, Page } from '@playwright/test';
import { expectAuthenticatedView } from './authenticated-view';
import { gradeReviewConsumesTeacherSubmission } from './list-a-fixtures';
import { declareTeacherGradeJourney } from './list-a-teacher-grades';
import { skipToursLikeAUser } from './list-a-tour';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys: grade draft/submission (teacher),
 * then grade review and publication (admin).
 *
 * The review consumes the teacher journey's submission: the seeded
 * E2E_GRADE_ASSESSMENT_ID is the same assessment as
 * E2E_TEACHER_GRADE_ASSESSMENT_ID (deploy/selfhost/seed/e2e-principals.mjs),
 * so the teacher (not the admin) prepares every SUBMITTED version. This file
 * therefore runs serially in a fixed order (Playwright
 * test.describe.configure({ mode: 'serial' })): the teacher journey
 * (list-a-teacher-grades.ts) is declared first, the review after it, and a
 * failed teacher step skips the review instead of letting it act on an
 * unsubmitted assessment. The assessment must be fresh for every run: a
 * published or withdrawn grade cannot be approved again.
 *
 *   E2E_GRADE_ASSESSMENT_ID          assessment with SUBMITTED versions (the teacher's, when equal)
 *   E2E_GRADE_ASSESSMENT_NAME        its name as listed on /grades/manager
 *   E2E_GRADE_CORRECT_LEARNER_ID     learner whose grade is published then corrected
 *   E2E_GRADE_WITHDRAW_LEARNER_ID    learner whose grade is published then withdrawn
 *
 * Review follows the seeded school's CONFIGURED policy as the portal shows it
 * (`configured-stages`). The only configurable stage is moderation
 * (backend academic-publication-policy.dto.ts `moderation_required`), and
 * moderation (BP-GRADE-MODERATE-001) is conditional, not list A: a policy that
 * configures it fails the journey with that reason. Separation of duties is
 * configured on approval (FR-008); publication does not forbid the approver
 * (FR-009), so the publish journey records the server's answer to "the approver
 * publishes" as an annotation and asserts it, assuming neither outcome. A
 * correction re-enters the configured review and is never published directly
 * (BP-BLUEPRINT-0055-R01-AC-001). Synthetic data only.
 */
const ASSESSMENT_ID = listAFixture('E2E_GRADE_ASSESSMENT_ID');
const ASSESSMENT_NAME = listAFixture('E2E_GRADE_ASSESSMENT_NAME');
const CORRECT_LEARNER = listAFixture('E2E_GRADE_CORRECT_LEARNER_ID');
const WITHDRAW_LEARNER = listAFixture('E2E_GRADE_WITHDRAW_LEARNER_ID');
const RUN = Date.now().toString(36);
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const historyItems = (panel: Locator) =>
  panel.getByRole('list', { name: 'Grade version history' }).getByRole('listitem');

/** Opens the publication workspace of the seeded assessment on one tab. */
async function openWorkspace(page: Page, tab: 'History' | 'Published') {
  await skipToursLikeAUser(page);
  await page.goto('/grades/manager', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: `Manage publication for ${ASSESSMENT_NAME}` }).click();
  const workspace = page.getByTestId('grade-lifecycle-workspace');
  await expect(workspace).toBeVisible({ timeout: 15_000 });
  await workspace.getByRole('tab', { name: tab }).click();
  return workspace;
}

/** The History tab for one learner. */
async function openHistory(page: Page, learnerId: string) {
  const workspace = await openWorkspace(page, 'History');
  await workspace.getByLabel('Learner id').fill(learnerId);
  await workspace.getByRole('button', { name: 'Show history' }).click();
  const panel = page.getByTestId('grade-history-panel');
  await expect(panel).toBeVisible({ timeout: 15_000 });
  return panel;
}

/** The Published tab row of one learner (the current published projection). */
async function publishedRow(page: Page, learnerId: string) {
  await openWorkspace(page, 'Published');
  const published = page.getByTestId('published-grades');
  await expect(published).toBeVisible({ timeout: 15_000 });
  return published.getByTestId(`published-row-${learnerId}`);
}

/** Opens the review queue and asserts the configured policy: approval, no moderation. */
async function openReviewQueue(page: Page) {
  await skipToursLikeAUser(page);
  await page.goto(`/grades/assessment/${ASSESSMENT_ID}`, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(
    page,
    `/grades/assessment/${ASSESSMENT_ID}`,
    new RegExp(escapeRegExp(ASSESSMENT_NAME), 'i')
  );
  const stages = page.getByTestId('configured-stages');
  await expect(
    stages.getByTestId('stage-APPROVAL'),
    'the signed policy must configure the approval stage'
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    stages.getByTestId('stage-MODERATION'),
    'the configured policy requires moderation (BP-GRADE-MODERATE-001, conditional, not list A)'
  ).toHaveCount(0);
}

/** Approves every pending version in the queue with a reason; returns how many were approved. */
async function approveAllPending(page: Page, label: string): Promise<number> {
  const pending = page.getByRole('group', { name: /^Approval decision for grade version / });
  await expect(pending.first()).toBeVisible({ timeout: 15_000 });
  let approved = 0;
  // Each decision reloads the queue, so always act on the first remaining group.
  for (let guard = 0; guard < 100 && (await pending.count()) > 0; guard += 1) {
    // `pending.first()` re-resolves to the next row once the queue reloads, so a
    // decision is awaited as the queue shrinking by exactly one row.
    const before = await pending.count();
    const group = pending.first();
    await expect(group.getByTestId('approval-blocked-reason')).toHaveCount(0);
    await group
      .getByRole('radio', { name: 'I have no conflict of interest with this grade' })
      .check();
    await group.getByLabel(/Reason \(required, staff only\)/).fill(`${label} ${RUN}`);
    const approve = group.getByRole('button', { name: 'Approve (does not publish)' });
    await approve.click();
    await expect(pending).toHaveCount(before - 1, { timeout: 15_000 });
    approved += 1;
  }
  await expect(pending).toHaveCount(0);
  return approved;
}

/**
 * Publishes the current APPROVED version of one learner as the signed-in admin
 * (who approved it) and returns the server's answer: published, or the refusal
 * the dialog shows. The caller asserts the answer.
 */
async function publishCurrent(page: Page, learnerId: string): Promise<string | null> {
  const panel = await openHistory(page, learnerId);
  await panel.getByRole('button', { name: 'Publish' }).click();
  const dialog = page.getByRole('dialog', { name: 'Publish grade' });
  await expect(dialog.getByTestId('publish-audience')).toContainText(
    "This school's authorized staff only"
  );
  await dialog.getByTestId('publish-confirm').click();
  // MUI renders every Alert (including the info audience notice) with role=alert,
  // so the server's refusal is read only from the lifecycle error alert.
  const refusal = dialog.getByTestId(/^lifecycle-error-/);
  await expect(async () => {
    expect((await dialog.isHidden()) || (await refusal.isVisible())).toBe(true);
  }).toPass({ timeout: 15_000 });
  if (await refusal.isVisible()) return (await refusal.innerText()).trim();
  await expect(dialog).toBeHidden();
  return null;
}

const SEEDED = {
  E2E_GRADE_ASSESSMENT_ID: ASSESSMENT_ID,
  E2E_GRADE_ASSESSMENT_NAME: ASSESSMENT_NAME,
  E2E_GRADE_CORRECT_LEARNER_ID: CORRECT_LEARNER,
  E2E_GRADE_WITHDRAW_LEARNER_ID: WITHDRAW_LEARNER,
};
const TEACHER_ASSESSMENT_ID = listAFixture('E2E_TEACHER_GRADE_ASSESSMENT_ID');
// When the review consumes the teacher's submission it also needs everything the teacher journey needs.
const CONSUMES_TEACHER = gradeReviewConsumesTeacherSubmission({
  E2E_GRADE_ASSESSMENT_ID: ASSESSMENT_ID,
  E2E_TEACHER_GRADE_ASSESSMENT_ID: TEACHER_ASSESSMENT_ID,
});

// One fixed order for the whole file: teacher draft/submission, then review/publication.
test.describe.configure({ mode: 'serial' });
declareTeacherGradeJourney();

declareListAJourney(
  'grade review and publication',
  CONSUMES_TEACHER ? ['admin', 'teacher'] : ['admin'],
  CONSUMES_TEACHER ? { ...SEEDED, E2E_TEACHER_GRADE_ASSESSMENT_ID: TEACHER_ASSESSMENT_ID } : SEEDED,
  () =>
    test.describe.serial('list A grade review and publication journeys', () => {
      test('BP-GRADE-APPROVE-001: admin approves the submitted grades under the configured policy; each reads back approved, not published', async ({
        adminPage: page,
      }) => {
        // One reasoned decision per pending version (the seeded cohort has several), each a server round trip.
        test.setTimeout(120_000);
        // Before review the configured policy holds publication: a SUBMITTED version offers no Publish.
        for (const learner of [CORRECT_LEARNER, WITHDRAW_LEARNER]) {
          const panel = await openHistory(page, learner);
          await expect(panel.getByTestId('grade-state-SUBMITTED').first()).toBeVisible();
          await expect(panel.getByRole('button', { name: 'Publish' })).toHaveCount(0);
        }

        await openReviewQueue(page);
        expect(await approveAllPending(page, 'E2E approval')).toBeGreaterThanOrEqual(2);

        for (const learner of [CORRECT_LEARNER, WITHDRAW_LEARNER]) {
          const panel = await openHistory(page, learner);
          await expect(panel.getByTestId('grade-state-APPROVED').first()).toBeVisible();
          await expect(panel.getByTestId('grade-state-PUBLISHED')).toHaveCount(0);
          await expect(panel.getByRole('button', { name: 'Publish' })).toBeVisible();
        }
      });

      test('BP-GRADE-PUBLISH-001: the approver publishes as the configured policy decides; it reads back in the Published tab', async ({
        adminPage: page,
      }) => {
        for (const learner of [CORRECT_LEARNER, WITHDRAW_LEARNER]) {
          const refused = await publishCurrent(page, learner);
          test.info().annotations.push({
            type: 'approver-publishes',
            description: refused ? `refused by the configured policy: ${refused}` : 'allowed',
          });
          expect(
            refused,
            'the configured policy refused publication by the approver; the fixtures need a distinct publisher principal'
          ).toBeNull();
        }

        const panel = await openHistory(page, CORRECT_LEARNER);
        await expect(panel.getByTestId('grade-state-PUBLISHED').first()).toBeVisible({
          timeout: 15_000,
        });
        await expect(await publishedRow(page, CORRECT_LEARNER)).toBeVisible({ timeout: 15_000 });
        await expect(page.getByTestId(`published-row-${WITHDRAW_LEARNER}`)).toBeVisible();
      });

      test('BP-GRADE-CORRECT-001: a reasoned correction re-enters the configured review, keeps the prior version, and is re-published only after approval', async ({
        adminPage: page,
        gradeApproverPage: approver,
      }) => {
        const priorRow = await publishedRow(page, CORRECT_LEARNER);
        await expect(priorRow).toBeVisible({ timeout: 15_000 });
        const priorVersion = (await priorRow.getByRole('cell').nth(1).innerText()).trim();

        const panel = await openHistory(page, CORRECT_LEARNER);
        const before = await historyItems(panel).count();
        await panel.getByRole('button', { name: 'Correct', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Correct published grade' });
        await dialog.getByLabel('Corrected value').fill('1');
        await dialog.getByLabel('Reason for correction').fill(`E2E correction ${RUN}`);
        await dialog.getByTestId('correction-submit').click();
        // Not published directly: the appended version is submitted into the configured review.
        await expect(dialog.getByTestId('correction-appended')).toContainText(
          /Correction appended as version \d+ \(\s*submitted\)/,
          { timeout: 15_000 }
        );
        await dialog.getByRole('button', { name: 'Close' }).click();

        // Read back: one more version, its reason kept, the prior published version still in history.
        const reread = await openHistory(page, CORRECT_LEARNER);
        await expect(historyItems(reread)).toHaveCount(before + 1, { timeout: 15_000 });
        await expect(reread.getByText(`Reason: E2E correction ${RUN}`)).toBeVisible();
        await expect(historyItems(reread).first().getByTestId('grade-state-SUBMITTED')).toBeVisible();
        await expect(reread.getByTestId('grade-state-PUBLISHED').first()).toBeVisible();
        await expect(reread.getByRole('button', { name: 'Publish' })).toHaveCount(0);
        // The published projection keeps the prior version until the review completes.
        const unchanged = await publishedRow(page, CORRECT_LEARNER);
        await expect(unchanged.getByRole('cell').nth(1)).toHaveText(priorVersion);

        // The correction waits in the configured review queue; approval then allows re-publication.
        // FR-010 separation of duties: the administrator who corrected it may not decide it...
        await openReviewQueue(page);
        const own = page.getByRole('group', { name: /^Approval decision for grade version / });
        await expect(own).toHaveCount(1, { timeout: 15_000 });
        await expect(own.first().getByTestId('approval-blocked-reason')).toBeVisible();
        // ...so an independent school administrator approves it.
        await openReviewQueue(approver);
        expect(await approveAllPending(approver, 'E2E correction approval')).toBe(1);
        const approved = await openHistory(page, CORRECT_LEARNER);
        await expect(
          historyItems(approved).first().getByTestId('grade-state-APPROVED')
        ).toBeVisible({ timeout: 15_000 });
        // The corrector prepared this version, so the configured policy refuses their publication too...
        expect(await publishCurrent(page, CORRECT_LEARNER)).toContain('GRADE.APPROVAL.SELF_FORBIDDEN');
        // ...and the independent administrator re-publishes it.
        expect(await publishCurrent(approver, CORRECT_LEARNER)).toBeNull();
        const republished = await publishedRow(page, CORRECT_LEARNER);
        await expect(republished.getByRole('cell').nth(1)).not.toHaveText(priorVersion, {
          timeout: 15_000,
        });
        await expect(republished.getByRole('cell').nth(2)).toHaveText(/^1(\.0+)?\b/);
      });

      test('BP-GRADE-WITHDRAW-001: admin withdraws a published grade with a reason and staff notice; it reads back withdrawn and leaves the Published tab', async ({
        adminPage: page,
      }) => {
        const panel = await openHistory(page, WITHDRAW_LEARNER);
        await panel.getByRole('button', { name: 'Withdraw' }).click();
        const dialog = page.getByRole('dialog', { name: 'Withdraw published grade' });
        await dialog.getByLabel('Reason for withdrawal').fill(`E2E withdrawal ${RUN}`);
        await dialog
          .getByLabel('Withdrawal notice (staff-facing)')
          .fill('Synthetic E2E withdrawal notice');
        await dialog.getByTestId('withdraw-submit').click();
        await expect(
          dialog.getByTestId('withdrawn-state').getByTestId('grade-state-WITHDRAWN')
        ).toBeVisible({ timeout: 15_000 });
        await dialog.getByRole('button', { name: 'Close' }).click();

        const reread = await openHistory(page, WITHDRAW_LEARNER);
        await expect(reread.getByTestId('grade-state-WITHDRAWN').first()).toBeVisible({
          timeout: 15_000,
        });
        await expect(await publishedRow(page, WITHDRAW_LEARNER)).toHaveCount(0);
      });
    })
);
