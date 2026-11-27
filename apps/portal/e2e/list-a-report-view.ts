import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journey: the school report projection view
 * (BP-REPORT-VIEW-001). Declared by list-a-attendance.spec.ts
 * (declareSchoolReportJourney), not by a spec file of its own: one spec file is
 * one worker and one administrator sign-in, and the administrator's sign-in
 * budget (FR-002/FR-006, 5 per identifier per 900 s) allows at most three list
 * A spec files that sign it in (harness.check.ts). The projection it opens is
 * the daily attendance projection, so it shares that file's sign-in.
 *
 * Holder (backend/src/auth/role-grants/first-school-role.catalogue.ts):
 * school_administrator (seed administrator, label `admin`). Portal
 * reachability (presentation only; the backend authorizes every call):
 * /principal/reports/projections/:projection for `admin` (roles-admin.ts,
 * navOperationBindings.ts). The screen sends ReportProjectionView
 * GET /reports/:projection (limit, cursor), checked against
 * backend/openapi.json on this tree.
 *
 * The journey stays NOT_PROVEN, for a reason on the backend side:
 *   BP-REPORT-VIEW-001 GET /reports/:projection passes
 *                      grantedTenantIsolationCapabilities(), which returns []
 *                      for every caller (common/capabilities/
 *                      tenant-isolation.capabilities.ts), and the projection
 *                      registry (reports/report-projection.registry.ts) has no
 *                      registerReportProjection() caller, so every projection
 *                      answers the neutral 404. The test records that answer.
 */
/** A well-formed projection name (^[a-z][a-z0-9-]{1,63}$), so the request reaches the backend. */
const PROJECTION = 'attendance-daily';

/** The administrator's school report projection journey (list A row 43), in the sign-in of the declaring spec. */
export function declareSchoolReportJourney(): void {
  declareListAJourney('school report projection view', ['admin'], {}, () =>
    test.describe('list A school report journey', () => {
      test('NOT_PROVEN: BP-REPORT-VIEW-001 (GET /reports/:projection grants no report.view.* capability and registers no projection, so every projection answers 404): the school administrator reaches the projection view and receives the neutral not-available answer', async ({
        adminPage: page,
      }) => {
        const path = `/principal/reports/projections/${PROJECTION}`;
        await skipToursLikeAUser(page);
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, path, new RegExp(`^Report: ${PROJECTION}$`));
        await expect(page.getByTestId('state-denied')).toHaveText('This information is not available to you.', {
          timeout: 15_000,
        });
        // The neutral denial reveals nothing: no cohort, totals or version.
        await expect(page.getByText(/^Version /)).toHaveCount(0);
      });
    }),
  );
}
