import { test, expect } from './auth.fixture';
import { declareOpsBJourney } from './full-school-ops-b-gate';
import { ADMIN_HOME, expectReleaseDisabled, expectSentHome } from './not-proven-refusal';

/**
 * ICT support (feature 20). FR-005 (BP-RELEASE-AC-001): the rows are NOT enabled by FIRST_SCHOOL_PORTAL_V1, so
 * "routes, navigation and jobs are absent or denied at the server, and an installed route, role label or client flag
 * never enables it"; the CAPABILITY-NAMES decision keeps feature 20 disabled in release 1. The ticket, device and
 * integration journeys have no reachable success path on that profile, so they are NOT_PROVEN rather than guessed.
 *
 * What the user sees: the route table gives /it/dashboard to no label (docs/release/P7_ROUTE_ACCESS_FINDINGS.md row
 * /it/dashboard, p7-route-access.test.ts), so the administrator is sent to the admin dashboard before the ICT screen
 * (and its `ict-denied` state) ever mounts. What the server says: GET /it-support/tickets answers the registered
 * disabled response (IctReleaseGuard in a release-restricted runtime). A runtime that serves ICT outside the release
 * artifact fails the server half; that failure is the enforcing-gate finding, not a passing journey.
 */
export function declareIctJourneys(): void {
  declareOpsBJourney('ict support', {}, () =>
    test.describe('school operations B: ICT support', () => {
      test('NOT_PROVEN: BP-ICT-SUPPORT-TICKET-001 raising and tracking an ICT ticket (feature 20 FR-005: no BP-ICT row is enabled by FIRST_SCHOOL_PORTAL_V1 and no role label may enable one). Proven here only: the administrator is sent to the admin dashboard from /it/dashboard without the ICT screen, a New ticket action or a Devices tab, and the server refuses GET /it-support/tickets with the registered disabled response', async ({
        seededAdminPage: page,
      }) => {
        await expectSentHome(page, '/it/dashboard', ADMIN_HOME, /^ict support$/i);
        // The ICT screen's own denied state never mounts: the route guard turns the user away first.
        await expect(page.getByTestId('ict-denied')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'New ticket' })).toHaveCount(0);
        await expect(page.getByRole('tab', { name: 'Devices' })).toHaveCount(0);
        await expectReleaseDisabled(page, '/it-support/tickets');
      });
    })
  );
}
