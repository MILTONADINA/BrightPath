import { test, expect } from './auth.fixture';
import { declareOpsBJourney, opsBFixture } from './full-school-ops-b-gate';
import { ADMIN_HOME, expectReleaseDisabled, expectSentHome } from './not-proven-refusal';

/**
 * Conduct and due process (feature 60) in the portal: case list and detail, the protective measure panel and the
 * hearing fair-process checklist, as the seeded school administrator.
 *
 * On FIRST_SCHOOL_PORTAL_V1 none of these has a success path, so every journey here is NOT_PROVEN and proves only the
 * refusal the user meets and the server's answer:
 *   - feature-60 Release Status: BP-BLUEPRINT-0734-001 .. 0748-001 are "Not in list A, B or C of
 *     FIRST_SCHOOL_PORTAL_V1; discipline is 'not collected in V1' and no learner/guardian actors exist. Disabled;
 *     routes absent or denied." Release-profile gating: "the legacy /disciplinary/* routes stay denied by
 *     ReleaseAdmissionGuard in production";
 *   - FR-008: the school administrator never gains universal conduct access, and no product route issues a conduct
 *     purpose grant (docs/release/P7_ROUTE_ACCESS_FINDINGS.md);
 *   - the route table gives /admin/conduct/* no owner for the administrator's label, so RBACRoute sends the
 *     administrator to the admin dashboard; the third staging run observed exactly that ("Admin Dashboard") for the
 *     case list, the case detail and the hearing checklist.
 * The server half asks the BFF for the case list the screen would read and expects the registered disabled response.
 * A runtime whose release gate only REPORTS an unlisted binding serves that read; such a run fails the server half,
 * and that failure is the enforcing-gate finding, not a reason to accept the served read.
 *
 * The seeded values (seed/e2e-principals-p7.sql kind 40) still gate the journeys that name them. No hearing receipt
 * is written any more (the hearing screen is never reached), so the seeded hearing is no longer consumed by a run.
 */
const INCIDENT = opsBFixture('E2E_CONDUCT_INCIDENT_ID');
const ALLEGATION = opsBFixture('E2E_CONDUCT_ALLEGATION_ID');
const HEARING = opsBFixture('E2E_CONDUCT_HEARING_ID');
const CASE_PATH = `/admin/conduct/cases/${INCIDENT}?allegation=${ALLEGATION}`;
const HEARING_PATH = `/admin/conduct/hearings/${HEARING}?case=${INCIDENT}`;
const CASE_HEADING = /^case [0-9a-f]{8}$/i;
const HEARING_HEADING = /^hearing checklist$/i;
const CASE_LIST_READ = '/disciplinary/conduct/cases';

/** The administrator opens the hearing checklist URL and is sent home without it; the server refuses the case read. */
async function expectHearingRefused(page: import('@playwright/test').Page): Promise<void> {
  await expectSentHome(page, HEARING_PATH, ADMIN_HOME, HEARING_HEADING);
  await expect(page.getByTestId('checklist-notice')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Finalize hearing' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Record' })).toHaveCount(0);
  await expectReleaseDisabled(page, CASE_LIST_READ);
}

export function declareConductJourneys(): void {
  declareOpsBJourney(
    'conduct cases',
    { E2E_CONDUCT_INCIDENT_ID: INCIDENT, E2E_CONDUCT_ALLEGATION_ID: ALLEGATION },
    () =>
      test.describe('school operations B: conduct cases', () => {
        test('NOT_PROVEN: BP-BLUEPRINT-0734-001 / BP-BLUEPRINT-0741-001 the case list naming a report an allegation, not a finding (feature 60 Release Status: not in list A, B or C of FIRST_SCHOOL_PORTAL_V1, "Disabled; routes absent or denied"; FR-008: no conduct purpose grant source). Proven here only: the administrator is sent to the admin dashboard from /admin/conduct/cases with no case list or case row, and the server refuses GET /disciplinary/conduct/cases with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectSentHome(page, '/admin/conduct/cases', ADMIN_HOME, /^conduct cases$/i);
          await expect(page.getByRole('link', { name: /^Open case: / })).toHaveCount(0);
          await expect(page.getByText('Allegation - not a finding')).toHaveCount(0);
          await expectReleaseDisabled(page, CASE_LIST_READ);
        });

        test('NOT_PROVEN: BP-BLUEPRINT-0741-001 the locked purpose tabs of a case (feature 60: disabled in FIRST_SCHOOL_PORTAL_V1, routes absent or denied). Proven here only: the case URL sends the administrator to the admin dashboard with no case heading, no tab and no partition content, and the server refuses the case list read with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectSentHome(page, CASE_PATH, ADMIN_HOME, CASE_HEADING);
          await expect(page.getByRole('tab', { name: /\(locked\)$/ })).toHaveCount(0);
          await expect(page.getByText(/^You do not have access to .* information for this case\.$/)).toHaveCount(0);
          await expectReleaseDisabled(page, CASE_LIST_READ);
        });

        test('NOT_PROVEN: BP-BLUEPRINT-0735-001 the protective measure shown as protection with an independent review time (feature 60: disabled in FIRST_SCHOOL_PORTAL_V1, routes absent or denied). Proven here only: the case URL sends the administrator to the admin dashboard without the protective measures panel, and the server refuses the case list read with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectSentHome(page, CASE_PATH, ADMIN_HOME, CASE_HEADING);
          await expect(page.getByRole('region', { name: 'Protective measures' })).toHaveCount(0);
          await expectReleaseDisabled(page, CASE_LIST_READ);
        });
      })
  );

  declareOpsBJourney(
    'conduct hearing',
    { E2E_CONDUCT_INCIDENT_ID: INCIDENT, E2E_CONDUCT_HEARING_ID: HEARING },
    () =>
      test.describe('school operations B: conduct hearing fair process', () => {
        test('NOT_PROVEN: BP-BLUEPRINT-0743-001 a hearing with no receipts cannot be finalized, accessible notice first (feature 60: disabled in FIRST_SCHOOL_PORTAL_V1, routes absent or denied). Proven here only: the hearing checklist URL sends the administrator to the admin dashboard with no checklist, Record or Finalize control, and the server refuses the case list read with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectHearingRefused(page);
        });

        test('NOT_PROVEN: BP-BLUEPRINT-0743-001 a notice not given in an accessible format is recorded but does not satisfy notice (feature 60: disabled in FIRST_SCHOOL_PORTAL_V1). Proven here only: no hearing receipt can be recorded from the portal, because the checklist URL sends the administrator to the admin dashboard, and the server refuses the case list read with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectHearingRefused(page);
          await expect(page.getByRole('dialog', { name: 'Record a hearing receipt' })).toHaveCount(0);
        });

        test('NOT_PROVEN: BP-BLUEPRINT-0743-001 an accessible notice satisfies notice only and absence is never read as a waiver (feature 60: disabled in FIRST_SCHOOL_PORTAL_V1). Proven here only: the checklist URL sends the administrator to the admin dashboard with no recorded receipt list, and the server refuses the case list read with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectHearingRefused(page);
          await expect(page.getByRole('list', { name: 'Recorded receipts' })).toHaveCount(0);
        });

        test('NOT_PROVEN: BP-BLUEPRINT-0743-FINDING-001 finalizing a hearing needs a conflict-free panel and a reasoned decision per allegation, and no seeded hearing supplies them (the learner and advocate receipts, a current conflict check and an approved proof standard are seed and policy inputs nobody has decided; the rows are disabled in FIRST_SCHOOL_PORTAL_V1). Proven here only: the fair-process gate is never reachable, because the checklist URL sends the administrator to the admin dashboard, and the server refuses the case list read with the registered disabled response', async ({
          seededAdminPage: page,
        }) => {
          await expectHearingRefused(page);
          await expect(page.getByTestId('checklist-advocate')).toHaveCount(0);
        });
      })
  );
}
