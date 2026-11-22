import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import type { Locator, Page } from '@playwright/test';
import { expectAuthenticatedView } from './authenticated-view';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys: grade review and publication.
 *
 * The teacher's versioned draft/submit screen (/grades/class-entry) is not in
 * the teacher role's portal routes, so these journeys start from a SEEDED
 * synthetic assessment whose learners already hold SUBMITTED grade versions
 * prepared by another principal. The seed must be fresh for every run: a
 * published or withdrawn grade cannot be approved again.
 *
 *   E2E_GRADE_ASSESSMENT_ID          assessment with SUBMITTED versions
 *   E2E_GRADE_ASSESSMENT_NAME        its name as listed on /grades/manager
 *   E2E_GRADE_CORRECT_LEARNER_ID     learner whose grade is published then corrected
 *   E2E_GRADE_WITHDRAW_LEARNER_ID    learner whose grade is published then withdrawn
 *
 * The school's signed assessment policy must configure the APPROVAL stage only
 * (no moderation; BP-GRADE-MODERATE-001 is conditional). Synthetic data only.
 */
const ASSESSMENT_ID = process.env.E2E_GRADE_ASSESSMENT_ID ?? '';
const ASSESSMENT_NAME = process.env.E2E_GRADE_ASSESSMENT_NAME ?? '';
const CORRECT_LEARNER = process.env.E2E_GRADE_CORRECT_LEARNER_ID ?? '';
const WITHDRAW_LEARNER = process.env.E2E_GRADE_WITHDRAW_LEARNER_ID ?? '';
const RUN = Date.now().toString(36);
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const historyItems = (panel: Locator) =>
  panel.getByRole('list', { name: 'Grade version history' }).getByRole('listitem');

/** Opens the publication workspace of the seeded assessment on the History tab for one learner. */
async function openHistory(page: Page, learnerId: string) {
  await page.goto('/grades/manager', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: `Manage publication for ${ASSESSMENT_NAME}` }).click();
  const workspace = page.getByTestId('grade-lifecycle-workspace');
  await expect(workspace).toBeVisible({ timeout: 15_000 });
  await workspace.getByRole('tab', { name: 'History' }).click();
  await workspace.getByLabel('Learner id').fill(learnerId);
  await workspace.getByRole('button', { name: 'Show history' }).click();
  const panel = page.getByTestId('grade-history-panel');
  await expect(panel).toBeVisible({ timeout: 15_000 });
  return panel;
}

const SEEDED = {
  E2E_GRADE_ASSESSMENT_ID: ASSESSMENT_ID,
  E2E_GRADE_ASSESSMENT_NAME: ASSESSMENT_NAME,
  E2E_GRADE_CORRECT_LEARNER_ID: CORRECT_LEARNER,
  E2E_GRADE_WITHDRAW_LEARNER_ID: WITHDRAW_LEARNER,
};

declareListAJourney('grade review and publication', ['admin'], SEEDED, () =>
  test.describe.serial('list A grade review and publication journeys', () => {
    test('BP-GRADE-APPROVE-001: admin approves the submitted grades with a reason; each reads back as approved, not published', async ({
      adminPage: page,
    }) => {
      await page.goto(`/grades/assessment/${ASSESSMENT_ID}`, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(
        page,
        `/grades/assessment/${ASSESSMENT_ID}`,
        new RegExp(escapeRegExp(ASSESSMENT_NAME), 'i')
      );
      await expect(
        page.getByTestId('stage-APPROVAL'),
        'the signed policy must configure the approval stage'
      ).toBeVisible({ timeout: 15_000 });

      const pending = page.getByRole('group', { name: /^Approval decision for grade version / });
      await expect(pending.first()).toBeVisible({ timeout: 15_000 });
      // Each decision reloads the queue, so always act on the first remaining group.
      for (let guard = 0; guard < 100 && (await pending.count()) > 0; guard += 1) {
        const group = pending.first();
        await expect(group.getByTestId('approval-blocked-reason')).toHaveCount(0);
        await group
          .getByRole('radio', { name: 'I have no conflict of interest with this grade' })
          .check();
        await group.getByLabel(/Reason \(required, staff only\)/).fill(`E2E approval ${RUN}`);
        const approve = group.getByRole('button', { name: 'Approve (does not publish)' });
        await approve.click();
        await expect(approve).toHaveCount(0, { timeout: 15_000 });
      }
      await expect(pending).toHaveCount(0);

      for (const learner of [CORRECT_LEARNER, WITHDRAW_LEARNER]) {
        const panel = await openHistory(page, learner);
        await expect(panel.getByTestId('grade-state-APPROVED').first()).toBeVisible();
        await expect(panel.getByRole('button', { name: 'Publish' })).toBeVisible();
      }
    });

    test('BP-GRADE-PUBLISH-001: admin publishes each approved grade to authorized staff only; it reads back in the Published tab', async ({
      adminPage: page,
    }) => {
      for (const learner of [CORRECT_LEARNER, WITHDRAW_LEARNER]) {
        const panel = await openHistory(page, learner);
        await panel.getByRole('button', { name: 'Publish' }).click();
        const dialog = page.getByRole('dialog', { name: 'Publish grade' });
        await expect(dialog.getByTestId('publish-audience')).toContainText(
          "This school's authorized staff only"
        );
        await dialog.getByTestId('publish-confirm').click();
        await expect(dialog).toBeHidden({ timeout: 15_000 });
      }

      const panel = await openHistory(page, CORRECT_LEARNER);
      await expect(panel.getByTestId('grade-state-PUBLISHED').first()).toBeVisible({
        timeout: 15_000,
      });
      await page
        .getByTestId('grade-lifecycle-workspace')
        .getByRole('tab', { name: 'Published' })
        .click();
      const published = page.getByTestId('published-grades');
      await expect(published.getByTestId(`published-row-${CORRECT_LEARNER}`)).toBeVisible({
        timeout: 15_000,
      });
      await expect(published.getByTestId(`published-row-${WITHDRAW_LEARNER}`)).toBeVisible();
    });

    test('BP-GRADE-CORRECT-001: admin appends a reasoned correction; the prior version stays in the history', async ({
      adminPage: page,
    }) => {
      const panel = await openHistory(page, CORRECT_LEARNER);
      const before = await historyItems(panel).count();
      await panel.getByRole('button', { name: 'Correct', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Correct published grade' });
      await dialog.getByLabel('Corrected value').fill('1');
      await dialog.getByLabel('Reason for correction').fill(`E2E correction ${RUN}`);
      await dialog.getByTestId('correction-submit').click();
      await expect(dialog.getByTestId('correction-appended')).toContainText(
        'Correction appended as version',
        { timeout: 15_000 }
      );
      await dialog.getByRole('button', { name: 'Close' }).click();

      // Read back after reopening: one more version, the reason is kept, nothing was overwritten.
      const reread = await openHistory(page, CORRECT_LEARNER);
      await expect(historyItems(reread)).toHaveCount(before + 1, { timeout: 15_000 });
      await expect(reread.getByText(`Reason: E2E correction ${RUN}`)).toBeVisible();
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
      await page
        .getByTestId('grade-lifecycle-workspace')
        .getByRole('tab', { name: 'Published' })
        .click();
      await expect(page.getByTestId('published-grades')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId(`published-row-${WITHDRAW_LEARNER}`)).toHaveCount(0);
    });
  })
);
