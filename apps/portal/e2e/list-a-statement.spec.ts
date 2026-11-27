import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journey: the per-student account statement
 * (BP-STATEMENT-VIEW-001, held by the finance preparer and approver).
 *
 * Portal control: /finance/reports (finance role route) -> "Generate
 * Statements" -> StatementDialog, which reads GET
 * /finance/students/:studentId/statement (finance-students.controller.ts:94).
 * The read changes nothing. Whether the release admits the read is decided
 * by the backend at run time; a refusal shows "Statement unavailable" and
 * fails this journey with that text.
 *
 *   E2E_STATEMENT_ADMISSION_NUMBER   admission number of a seeded learner of the
 *                                    finance principal's school with at least
 *                                    one issued invoice
 */
const ADMISSION = listAFixture('E2E_STATEMENT_ADMISSION_NUMBER');
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

declareListAJourney('student statement', ['finance'], { E2E_STATEMENT_ADMISSION_NUMBER: ADMISSION }, () =>
  test.describe('list A finance statement journeys', () => {
    test('BP-STATEMENT-VIEW-001: the finance principal opens one learner statement and sees the per-currency account summary', async ({
      financePage: page,
    }) => {
      await page.goto('/finance/reports', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/finance/reports', /report/i);
      await page.getByRole('button', { name: 'Generate Statements' }).click();

      const dialog = page.getByRole('dialog', { name: 'Generate Student Account Statement' });
      await expect(dialog).toBeVisible({ timeout: 15_000 });
      await expect(dialog.getByText('Student list unavailable')).toHaveCount(0);
      await dialog.getByRole('combobox').click();
      await page.getByRole('option', { name: new RegExp(`\\(${escapeRegExp(ADMISSION)}\\)$`) }).click();

      await expect(dialog.getByText('Statement unavailable')).toHaveCount(0, { timeout: 15_000 });
      await expect(dialog.getByRole('heading', { name: 'Account Summary' })).toBeVisible({
        timeout: 15_000,
      });
      // The seeded learner has an issued invoice, so at least one currency line is shown.
      await expect(dialog.getByText('Total Invoiced:').first()).toBeVisible();
      await expect(dialog.getByText('Outstanding:').first()).toBeVisible();
      await expect(dialog.getByText('No owing invoices.')).toHaveCount(0);
    });
  })
);
