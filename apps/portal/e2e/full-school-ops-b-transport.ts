import { test, expect } from './auth.fixture';
import { declareOpsBJourney, opsBFixture } from './full-school-ops-b-gate';
import { ADMIN_HOME, expectReleaseDisabled, expectSentHome } from './not-proven-refusal';

/**
 * Transport (feature 38): route versions and seat assignment, as the seeded school administrator.
 *
 * On FIRST_SCHOOL_PORTAL_V1 none of these has a success path for any seeded principal, so every journey here is
 * NOT_PROVEN and proves only the refusal (docs/release/P7_ROUTE_ACCESS_FINDINGS.md rows /transport/routes and
 * /transport/custody):
 *   - feature-38 Assumptions/Release Status: all seven transport rows are NOT_LISTED in FIRST_SCHOOL_PORTAL_V1,
 *     "disabled and denied at the server"; Navigation: the portal Transport section is "absent unless the capability
 *     is held";
 *   - US-38.2 / Data Ownership: route publication is the independent capability `transport.route.publish` (a
 *     transport officer), and custody transitions are capability-held (US-38.6); no grant source defines either
 *     (OWNER-GRANT-001 list A has no transport row), so no role label may open them (RBAC.md);
 *   - the route table gives /transport/routes and /transport/custody no owner (p7-route-access.test.ts), so the
 *     administrator is sent to the admin dashboard, which the 2026-11-26 re-record observed ("Admin Dashboard").
 * The server half asks the BFF for the transport read the screen would make and expects the registered disabled
 * response. The re-record ran a report-only release gate (ReleaseOperationGuard serves an unlisted binding outside
 * the release artifact), where that read is served; such a run fails the server half, and that failure is the
 * enforcing-gate finding, not a reason to accept the served read.
 *
 * The seeded values (seed/e2e-principals-p7.sql kind 42) still gate the journeys that name them, so each is declared
 * exactly when the seed provides its route, trip or learners.
 */
const DRAFT_ROUTE = opsBFixture('E2E_TRANSPORT_DRAFT_ROUTE_NAME');
const TRIP = opsBFixture('E2E_TRANSPORT_TRIP_PURPOSE');
const LEARNER = opsBFixture('E2E_TRANSPORT_LEARNER_ADMISSION');
const NO_CONSENT_LEARNER = opsBFixture('E2E_TRANSPORT_NOCONSENT_ADMISSION');
const MANAGEMENT = /^transport management$/i;
const CUSTODY = /^transport custody$/i;

export function declareTransportJourneys(): void {
  declareOpsBJourney('transport route', {}, () =>
    test.describe('school operations B: transport route', () => {
      test('NOT_PROVEN: BP-TRANSPORT-ROUTE-001 adding a route and reading it back (feature 38: no transport row is in FIRST_SCHOOL_PORTAL_V1 and transport.route.publish has no grant source, OWNER-GRANT-001). Proven here only: the administrator is sent to the admin dashboard from /transport/routes without the route screen or an Add Route control, and the server refuses GET /transport/routes with the registered disabled response', async ({
        seededAdminPage: page,
      }) => {
        await expectSentHome(page, '/transport/routes', ADMIN_HOME, MANAGEMENT);
        await expect(page.getByRole('button', { name: 'Add Route' })).toHaveCount(0);
        await expectReleaseDisabled(page, '/transport/routes');
      });
    })
  );

  declareOpsBJourney('transport route publication', { E2E_TRANSPORT_DRAFT_ROUTE_NAME: DRAFT_ROUTE }, () =>
    test.describe('school operations B: transport route publication', () => {
      test('NOT_PROVEN: BP-TRANSPORT-ROUTE-001 publishing the seeded draft route as a new immutable version (publication needs transport.route.publish, which no grant source defines; the rows are disabled in FIRST_SCHOOL_PORTAL_V1). Proven here only: the administrator never reaches the draft, its route versions or a Publish control, and the server refuses the route read with the registered disabled response', async ({
        seededAdminPage: page,
      }) => {
        await expectSentHome(page, '/transport/routes', ADMIN_HOME, MANAGEMENT);
        await expect(page.getByRole('row').filter({ hasText: DRAFT_ROUTE })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Publish new version' })).toHaveCount(0);
        await expectReleaseDisabled(page, '/transport/routes');
      });
    })
  );

  declareOpsBJourney(
    'transport seat assignment',
    { E2E_TRANSPORT_TRIP_PURPOSE: TRIP, E2E_TRANSPORT_LEARNER_ADMISSION: LEARNER },
    () =>
      test.describe('school operations B: transport seat assignment', () => {
        test('NOT_PROVEN: BP-TRANSPORT-ASSIGN-001 assigning the seeded learner with guardian custody on record a seat on the seeded trip (seat assignment is a transport officer capability with no grant source; the rows are disabled in FIRST_SCHOOL_PORTAL_V1). Proven here only: the administrator is sent to the admin dashboard from /transport/custody without the custody screen or an Assign learner control, and the server refuses GET /transport/assignments with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectSentHome(page, '/transport/custody', ADMIN_HOME, CUSTODY);
          await expect(page.getByRole('button', { name: 'Assign learner' })).toHaveCount(0);
          await expect(page.getByText(TRIP)).toHaveCount(0);
          await expectReleaseDisabled(page, '/transport/assignments');
        });
      })
  );

  declareOpsBJourney(
    'transport seat refusal',
    { E2E_TRANSPORT_TRIP_PURPOSE: TRIP, E2E_TRANSPORT_NOCONSENT_ADMISSION: NO_CONSENT_LEARNER },
    () =>
      test.describe('school operations B: transport seat refusal', () => {
        test('NOT_PROVEN: BP-TRANSPORT-ASSIGN-001 the "Not assigned" refusal for the seeded learner with no guardian custody or transport consent on record (the assignment dialog is unreachable: no grant source defines the officer capability and the rows are disabled in FIRST_SCHOOL_PORTAL_V1). Proven here only: no assignment dialog or assigned seat is offered at /transport/custody, and the server refuses GET /transport/assignments with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectSentHome(page, '/transport/custody', ADMIN_HOME, CUSTODY);
          await expect(page.getByRole('dialog', { name: 'Assign a learner to a trip' })).toHaveCount(0);
          await expect(page.getByTestId('assignment-confirmed')).toHaveCount(0);
          await expect(page.getByText(NO_CONSENT_LEARNER)).toHaveCount(0);
          await expectReleaseDisabled(page, '/transport/assignments');
        });
      })
  );
}
