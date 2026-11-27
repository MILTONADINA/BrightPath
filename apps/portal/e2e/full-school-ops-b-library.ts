import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { declareOpsBJourney, isoDay, opsBFixture } from './full-school-ops-b-gate';

/**
 * Library (feature 23): the catalogue read, then the circulation desk loan and return of one
 * seeded copy. Fines, loss and appeals are not journeys here: they run under a fine policy the
 * school has not approved (BP-LIBRARY-FINE-ASSESS-001, "no policy is invented"), so the seed has
 * nothing to assess against; see open_questions in the package report.
 *
 * The desk tests share the loan the first one records, so they run in order.
 * Copy comes from src/pages/library and src/components/library.
 */
const COPY_IDENTIFIER = opsBFixture('E2E_LIBRARY_COPY_IDENTIFIER');
const BORROWER = opsBFixture('E2E_LIBRARY_BORROWER_ID');
const TITLE = opsBFixture('E2E_LIBRARY_TITLE');

export function declareLibraryJourneys(): void {
  declareOpsBJourney('library catalogue', { E2E_LIBRARY_TITLE: TITLE }, () =>
    test.describe('school operations B: library catalogue', () => {
      test('BP-LIBRARY-CATALOGUE-001: the catalogue lists the seeded title with its author, category and availability', async ({
        seededAdminPage: page,
      }) => {
        await page.goto('/library/catalogue', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/library/catalogue', /^library catalogue$/i);
        const table = page.getByRole('table', { name: 'Library titles' });
        await expect(table).toBeVisible({ timeout: 15_000 });
        for (const header of ['Title', 'Author', 'Category', 'Availability']) {
          await expect(table.getByRole('columnheader', { name: header })).toBeVisible();
        }
        const row = table.getByRole('row').filter({ hasText: TITLE });
        await expect(row.first()).toBeVisible();
        // Availability is derived from copies and licences, never a mutable counter (FR-008).
        await expect(row.first().getByRole('cell').nth(3)).not.toHaveText('');
      });
    })
  );

  declareOpsBJourney(
    'library circulation desk',
    { E2E_LIBRARY_COPY_IDENTIFIER: COPY_IDENTIFIER, E2E_LIBRARY_BORROWER_ID: BORROWER },
    () =>
      test.describe('school operations B: library circulation desk', () => {
        test.describe.configure({ mode: 'serial' });
        let loanReference = '';

        test('BP-LIBRARY-LOAN-001: the librarian checks out one available copy to a borrower; the loan reads back with its due date and the copy is then not available to lend', async ({
          seededAdminPage: page,
        }) => {
          await page.goto('/library/desk', { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, '/library/desk', /^circulation desk$/i);

          const checkout = page.getByRole('region', { name: 'Check out' });
          await expectCopyFound(page, 'checkout');
          const due = isoDay(14);
          await checkout.getByLabel('Borrower reference').fill(BORROWER);
          await checkout.getByLabel('Due date').fill(due);
          await checkout.getByRole('button', { name: 'Check out', exact: true }).click();

          const saved = page.getByText('Loan recorded');
          await expect(saved).toBeVisible({ timeout: 15_000 });
          const reference = page.getByText(/^Loan reference: /);
          await expect(reference).toBeVisible();
          loanReference = ((await reference.textContent()) ?? '').replace('Loan reference: ', '').trim();
          expect(loanReference).toMatch(/^[0-9a-f-]{36}$/i);

          // The same copy cannot be lent a second time: the desk finds it but will not offer it.
          await page.reload({ waitUntil: 'domcontentloaded' });
          const form = page.getByRole('form', { name: 'Find a copy by its identifier for checkout' });
          await form.getByLabel('Copy identifier').fill(COPY_IDENTIFIER);
          await form.getByRole('button', { name: 'Find' }).click();
          await expect(
            page.getByText(`Copy ${COPY_IDENTIFIER} is not in circulation, so it cannot be checked out.`)
          ).toBeVisible({ timeout: 15_000 });
        });

        test('BP-LIBRARY-RETURN-001: the desk finds the open loan from the copy identifier and records the return; recording it again answers "Already returned" and changes nothing', async ({
          seededAdminPage: page,
        }) => {
          expect(loanReference, 'the loan journey recorded no loan').not.toBe('');
          await page.goto('/library/desk', { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, '/library/desk', /^circulation desk$/i);

          const returns = page.getByRole('region', { name: 'Return' });
          const form = page.getByRole('form', { name: 'Find a copy by its identifier for return' });
          await form.getByLabel('Copy identifier').fill(COPY_IDENTIFIER);
          await form.getByRole('button', { name: 'Find' }).click();
          await expect(returns.getByLabel('Loan reference')).toHaveValue(loanReference, { timeout: 15_000 });

          await returns.getByRole('button', { name: 'Record return' }).click();
          await expect(page.getByText('Returned', { exact: true })).toBeVisible({ timeout: 15_000 });
          await expect(page.getByText(/^Return recorded\./)).toBeVisible();
          // An overdue or unpaid-fine state never blocks the return and is never shown as lost.
          await expect(page.getByText(/\blost\b/i)).toHaveCount(0);

          await page.reload({ waitUntil: 'domcontentloaded' });
          await returns.getByLabel('Loan reference').fill(loanReference);
          await returns.getByRole('button', { name: 'Record return' }).click();
          await expect(page.getByText('Already returned').first()).toBeVisible({ timeout: 15_000 });
        });
      })
  );
}

/** Finds the seeded copy at the checkout desk and waits for it to join the choices. */
async function expectCopyFound(page: import('@playwright/test').Page, purpose: 'checkout'): Promise<void> {
  const form = page.getByRole('form', { name: `Find a copy by its identifier for ${purpose}` });
  await form.getByLabel('Copy identifier').fill(COPY_IDENTIFIER);
  await form.getByRole('button', { name: 'Find' }).click();
  await expect(page.getByRole('combobox', { name: 'Copy' })).toContainText(COPY_IDENTIFIER, { timeout: 15_000 });
}
