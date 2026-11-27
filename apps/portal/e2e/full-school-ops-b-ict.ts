import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { declareOpsBJourney } from './full-school-ops-b-gate';

/**
 * ICT support (feature 20). FR-005 (BP-RELEASE-AC-001): the rows are NOT enabled by
 * FIRST_SCHOOL_PORTAL_V1, so the server denies every /it-support operation and the dashboard
 * shows only its denied state. The ticket, device and integration journeys have no reachable
 * success path on that profile and no feature spec names a profile that enables them for the
 * local stack, so they are NOT_PROVEN rather than guessed.
 */
export function declareIctJourneys(): void {
  declareOpsBJourney('ict support', {}, () =>
    test.describe('school operations B: ICT support', () => {
      test('NOT_PROVEN: BP-ICT-SUPPORT-TICKET-001 on a profile that names a BP-ICT row (feature 20 FR-005 leaves the rows disabled; no spec decides when the local stack enables them). Proven here only: with the rows disabled the dashboard shows the denied state and offers no ticket action', async ({
        seededAdminPage: page,
      }) => {
        await page.goto('/it/dashboard', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/it/dashboard', /^ict support$/i);
        await expect(page.getByTestId('ict-denied')).toBeVisible({ timeout: 15_000 });
        await expect(page.getByRole('button', { name: 'New ticket' })).toHaveCount(0);
        await expect(page.getByRole('tab', { name: 'Devices' })).toHaveCount(0);
      });
    })
  );
}
