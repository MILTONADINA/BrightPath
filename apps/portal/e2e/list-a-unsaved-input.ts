import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journey: unsaved typed input is disclosed before it is
 * lost (PREFLIGHT G5.8; INV-VERIFY-099). Two screens that hold typed input are covered:
 *   - fee-policy drafts (/finance/collection/fee-drafts, finance): Cancel is the leave path;
 *   - single learner onboarding (/students/onboard, admin): an in-app link is the leave path.
 *
 * Each test types into the screen, leaves it, and reads the warning. Stay keeps the input;
 * Leave discards it. No test saves, so no school data is written. The journey is declared
 * only under the list-A gate (E2E_LIST_A_JOURNEYS and the loopback origin).
 *
 * Declared by the existing finance and learner specs to share their sign-in budgets.
 * School access is offered to the seeded administrator. Not browser-verified here.
 */
const DRAFT_NAME = 'G58 unsaved fee draft';
const FIRST_NAME = 'G58Unsaved';
const DIALOG_NAME = 'Leave this page?';

async function openScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

export function declareUnsavedInputJourneys(principal: 'finance' | 'admin'): void {
  declareListAJourney(`unsaved input before loss: ${principal}`, [principal], {}, () =>
    test.describe('list A unsaved input journeys', () => {
      if (principal === 'finance') {
        test('G5.8: the finance preparer is warned before a typed fee draft is lost; Stay keeps it; Leave discards it', async ({
          financePage: page,
        }) => {
          await openScreen(page, '/finance/collection/fee-drafts', /fee drafts and versions/i);
          await page.getByRole('button', { name: 'New fee draft' }).click();
          await page.getByLabel('Fee name').fill(DRAFT_NAME);

          await page.getByRole('button', { name: 'Cancel' }).click();
          const dialog = page.getByRole('dialog', { name: DIALOG_NAME });
          await expect(dialog).toBeVisible();

          await dialog.getByRole('button', { name: 'Stay on this page' }).click();
          await expect(dialog).toHaveCount(0);
          await expect(page.getByLabel('Fee name')).toHaveValue(DRAFT_NAME);

          await page.getByRole('button', { name: 'Cancel' }).click();
          await page
            .getByRole('dialog', { name: DIALOG_NAME })
            .getByRole('button', { name: 'Leave and discard' })
            .click();
          await expect(page.getByLabel('Fee name')).toHaveCount(0);
        });
      }

      if (principal === 'admin') {
        test('G5.8: the administrator is warned before a typed learner onboarding is lost; Leave discards it', async ({
          adminPage: page,
        }) => {
          await openScreen(page, '/students/onboard', /add one learner/i);
          await page.getByLabel('First name').fill(FIRST_NAME);

          await page.getByRole('link', { name: 'School access', exact: true }).click();
          const dialog = page.getByRole('dialog', { name: DIALOG_NAME });
          await expect(dialog).toBeVisible();

          await dialog.getByRole('button', { name: 'Stay on this page' }).click();
          await expect(dialog).toHaveCount(0);
          await expect(page.getByLabel('First name')).toHaveValue(FIRST_NAME);
          await page.getByRole('link', { name: 'School access', exact: true }).click();
          await dialog.getByRole('button', { name: 'Leave and discard' }).click();
          await expect(page).not.toHaveURL(/\/students\/onboard$/);
          await expect(page.getByLabel('First name')).toHaveCount(0);
        });

        test('G5.8: a learner onboarding form with nothing typed leaves without a warning', async ({
          adminPage: page,
        }) => {
          await openScreen(page, '/students/onboard', /add one learner/i);

          await page.getByRole('link', { name: 'School access', exact: true }).click();
          await expect(page).toHaveURL(/\/admin\/role-grants$/);
          await expect(page.getByRole('dialog', { name: DIALOG_NAME })).toHaveCount(0);
        });
      }
    })
  );
}
