import type { Page } from '@playwright/test';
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
 * the daily attendance projection, so it shares that file's sign-in and runs
 * after that file's attendance journeys have committed (and corrected) this
 * run's sessions in the administrator's school.
 *
 * Holder (backend/src/auth/role-grants/first-school-role.catalogue.ts):
 * school_administrator (seed administrator, label `admin`). Portal
 * reachability (presentation only; the backend authorizes every call):
 * /principal/reports/projections/:projection for `admin` (roles-admin.ts,
 * navOperationBindings.ts). The screen sends ReportProjectionView
 * GET /reports/:projection (limit, cursor), checked against
 * backend/openapi.json on this tree.
 *
 * The backend registers attendance-daily
 * (reports/report-projection.definitions.ts) and puts version 1 in force
 * (supabase/migrations/20261128200000_report_projection_attendance_daily_version.sql).
 * The journey asserts the screen against the server's own answer: version,
 * rule version, LIVE label, one table row per server row, and per-session
 * counts with no learner identity.
 */
const PROJECTION = 'attendance-daily';

interface ServerRow {
  id: string;
  source_organization_id: string;
  detail: Record<string, unknown>;
}
interface ServerReport {
  version: string;
  rule_version: string;
  consistency: { label: string; complete_exact_cohort: boolean };
  result: { shape: string; rows?: ServerRow[] };
}

const reportAnswer = (page: Page) =>
  page.waitForResponse(
    (r) => r.request().method() === 'GET' && new URL(r.url()).pathname.endsWith(`/reports/${PROJECTION}`),
    { timeout: 30_000 },
  );

/** The administrator's school report projection journey (list A row 43), in the sign-in of the declaring spec. */
export function declareSchoolReportJourney(): void {
  declareListAJourney('school report projection view', ['admin'], {}, () =>
    test.describe('list A school report journey', () => {
      test('BP-REPORT-VIEW-001: the school administrator opens the daily attendance report and the screen shows the server answer: version, LIVE label and per-session counts attributed to the school, with no learner identity', async ({
        adminPage: page,
      }) => {
        const path = `/principal/reports/projections/${PROJECTION}`;
        await skipToursLikeAUser(page);
        const answered = reportAnswer(page);
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, path, new RegExp(`^Report: ${PROJECTION}$`));

        const response = await answered;
        expect(response.status(), 'the registered, versioned projection answers 200, not the neutral 404').toBe(200);
        // The wire body is the global response envelope { success, data, meta }; the report is `data`
        // (backend/src/reports/report-projection.wire-envelope.spec.ts). Reading it one level too high gave
        // `report.version === undefined` in the staging run of 2026-11-29 (F2).
        const report = ((await response.json()) as { data: ServerReport }).data;
        expect(report.version).toBe('1');
        expect(report.rule_version).toBe('attendance-daily-r1');
        expect(report.result.shape).toBe('NETWORK_PAGE');
        expect(report.consistency.complete_exact_cohort).toBe(false);
        const rows = report.result.rows ?? [];
        // The attendance journeys of the declaring spec committed this run's sessions in this school.
        expect(rows.length, 'at least one committed session of this school is reported').toBeGreaterThan(0);

        await expect(page.getByTestId('state-denied')).toHaveCount(0);
        await expect(page.getByText(`Version ${report.version} (rules ${report.rule_version})`)).toBeVisible({
          timeout: 15_000,
        });
        await expect(page.getByTestId('consistency-chip')).toBeVisible();
        const table = page.getByRole('table', { name: 'Report rows' });
        await expect(table.locator('tbody tr')).toHaveCount(rows.length);
        for (const row of rows) {
          // Counts only: the server never sends a learner id, and UNMARKED is never absence.
          expect(Object.keys(row.detail)).not.toContain('learner_id');
          expect(row.detail.unmarked_treatment).toBe('EXCLUDED_NOT_ABSENT');
          expect(row.detail.attended_rate).toBe('NOT_COMPUTED');
          const cell = table.locator(`tr[data-row-id="${row.id}"]`);
          await expect(cell).toContainText(row.source_organization_id);
          await expect(cell).toContainText(`register: ${String(row.detail.register)}`);
          await expect(cell).toContainText(`present: ${String(row.detail.present)}`);
          await expect(cell).toContainText(`absent: ${String(row.detail.absent)}`);
        }
        expect(
          rows.some((r) => r.detail.register === 'COMMITTED'),
          'a session committed by the attendance journey is reported as COMMITTED',
        ).toBe(true);
      });
    }),
  );
}
