import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { declareOpsBJourney, opsBFixture } from './full-school-ops-b-gate';
import { expectRefused } from './not-proven-refusal';

/**
 * Library (feature 23): the catalogue read, then the circulation desk loan and return of one seeded copy, as the
 * seeded school administrator (whose label owns /library, hooks/useCapabilities/roles-admin.ts).
 *
 * On FIRST_SCHOOL_PORTAL_V1 none of these has a success path, so every journey here is NOT_PROVEN and proves only the
 * refusal the screen shows in place and the server's answer:
 *   - feature-23 Release Status: BP-LIBRARY-CATALOGUE-001, BP-LIBRARY-LOAN-001 and BP-LIBRARY-RETURN-001 are each
 *     "Not listed: disabled (no reachable success path, BP-RELEASE-AC-001)"; FR-005: "its routes, navigation and jobs
 *     are absent or denied at the server";
 *   - Screen Requirements: the Catalogue view has a "denied" state, and UX: "a deep link to a disabled operation is
 *     denied by the server". The server answers every library route 404 LIBRARY_NOT_RELEASED before authentication
 *     (backend library-release-gate.guard.ts); library-request.ts maps that to each screen's denied state. The third
 *     staging run found the catalogue showing a generic load error with a retry instead (a portal bug, fixed in
 *     lib/api/library/catalogue.ts and proven by LibraryCatalogue.test.tsx).
 * Fines, loss and appeals are not journeys here: they run under a fine policy the school has not approved
 * (BP-LIBRARY-FINE-ASSESS-001, "no policy is invented").
 */
const COPY_IDENTIFIER = opsBFixture('E2E_LIBRARY_COPY_IDENTIFIER');
const BORROWER = opsBFixture('E2E_LIBRARY_BORROWER_ID');
const TITLE = opsBFixture('E2E_LIBRARY_TITLE');
const NOT_RELEASED = 'LIBRARY_NOT_RELEASED';

/** The desk renders, shows the library denied state in place and offers no checkout, return or reservation panel. */
async function expectDeskDenied(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/library/desk', { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, '/library/desk', /^circulation desk$/i);
  await expect(page.getByRole('alert').filter({ hasText: 'Access denied' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('region', { name: 'Check out' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Return' })).toHaveCount(0);
  await expect(page.getByLabel('Copy identifier')).toHaveCount(0);
}

export function declareLibraryJourneys(): void {
  declareOpsBJourney('library catalogue', { E2E_LIBRARY_TITLE: TITLE }, () =>
    test.describe('school operations B: library catalogue', () => {
      test('NOT_PROVEN: BP-LIBRARY-CATALOGUE-001 the catalogue listing the seeded title with its author, category and availability (feature 23 Release Status: "Not listed: disabled (no reachable success path, BP-RELEASE-AC-001)"). Proven here only: the catalogue screen shows its denied state in place (Access denied, no titles table, no retry), and the server answers GET /library/titles 404 LIBRARY_NOT_RELEASED', async ({
        seededAdminPage: page,
      }) => {
        await page.goto('/library/catalogue', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/library/catalogue', /^library catalogue$/i);
        await expect(page.getByRole('alert').filter({ hasText: 'Access denied' })).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText('The catalogue could not be loaded')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
        await expect(page.getByRole('table', { name: 'Library titles' })).toHaveCount(0);
        await expect(page.getByText(TITLE)).toHaveCount(0);
        await expectRefused(page, '/library/titles?limit=25', 404, NOT_RELEASED);
      });
    })
  );

  declareOpsBJourney(
    'library circulation desk',
    { E2E_LIBRARY_COPY_IDENTIFIER: COPY_IDENTIFIER, E2E_LIBRARY_BORROWER_ID: BORROWER },
    () =>
      test.describe('school operations B: library circulation desk', () => {
        test('NOT_PROVEN: BP-LIBRARY-LOAN-001 the librarian checking out one available copy to a borrower (feature 23 Release Status: "Not listed: disabled (no reachable success path, BP-RELEASE-AC-001)"). Proven here only: the circulation desk shows the library denied state in place with no checkout panel or copy search, and the server answers the desk copy read 404 LIBRARY_NOT_RELEASED', async ({
          seededAdminPage: page,
        }) => {
          await expectDeskDenied(page);
          await expect(page.getByText('Loan recorded')).toHaveCount(0);
          await expectRefused(page, '/library/copies', 404, NOT_RELEASED);
        });

        test('NOT_PROVEN: BP-LIBRARY-RETURN-001 the desk recording a return and answering "Already returned" to a repeat (feature 23 Release Status: "Not listed: disabled (no reachable success path, BP-RELEASE-AC-001)"). Proven here only: the circulation desk shows the library denied state in place with no return panel, and the server answers the desk copy read 404 LIBRARY_NOT_RELEASED', async ({
          seededAdminPage: page,
        }) => {
          await expectDeskDenied(page);
          await expect(page.getByRole('button', { name: 'Record return' })).toHaveCount(0);
          await expectRefused(page, '/library/copies', 404, NOT_RELEASED);
        });
      })
  );
}
