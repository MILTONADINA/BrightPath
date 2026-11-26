import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys: fee items and the finance/report
 * views (BP-FEE-ITEM-001, BP-FIN-VIEW-001, BP-REPORT-VIEW-001).
 *
 * Every test drives the real portal screen for its operation and asserts the
 * screen's own answer. Nothing here calls the API directly to fake a step.
 *
 * Holders (backend/src/auth/role-grants/first-school-role.catalogue.ts):
 *   BP-FEE-ITEM-001    finance_preparer (seed PREPARER, label `finance`)
 *   BP-FIN-VIEW-001    finance_preparer and finance_approver (seed APPROVER, label `bursar`)
 *   BP-REPORT-VIEW-001 school_administrator (seed administrator, label `admin`)
 * Portal reachability (presentation only; the backend authorizes every call):
 * /finance/collection/fee-items for `finance`, /finance/adjustments/reports for
 * `finance` and `bursar`, /principal/reports/projections/:projection for
 * `admin` (roles-academic.ts, roles-support.ts, roles-admin.ts,
 * navOperationBindings.ts).
 *
 * Every request each screen sends was checked against backend/openapi.json on
 * this tree: FeeItemsPage GET /finance/fee-items (cursor, limit),
 * POST /finance/fee-items (FinanceFeeItemCreateDto) and
 * POST /finance/fee-items/:id/supersede (FinanceFeeItemSupersedeDto), each
 * mutation with `intent_id` and the Idempotency-Key header; LedgerReportsPage
 * GET /finance/ledger-reports/settlements (as_of, after, limit <= 100);
 * ReportProjectionView GET /reports/:projection (limit, cursor).
 *
 * One journey stays NOT_PROVEN, for a reason on the backend side:
 *   BP-REPORT-VIEW-001 GET /reports/:projection passes
 *                      grantedTenantIsolationCapabilities(), which returns []
 *                      for every caller (common/capabilities/
 *                      tenant-isolation.capabilities.ts), and the projection
 *                      registry (reports/report-projection.registry.ts) has no
 *                      registerReportProjection() caller, so every projection
 *                      answers the neutral 404. The test records that answer.
 */
const RUN = Date.now().toString(36).toUpperCase();
const FEE_NAME = `E2E ${RUN} lab levy`;
const CURRENCY = 'KES';
const FIRST_AMOUNT = '1500.00';
const SECOND_AMOUNT = '1750.50';
/** A well-formed projection name (^[a-z][a-z0-9-]{1,63}$), so the request reaches the backend. */
const PROJECTION = 'attendance-daily';

/**
 * Fixed ids of the synthetic seed (deploy/selfhost/seed/synthetic-seed.sql,
 * pg_temp.bp_uuid(kind, n)): the school (organization 2/1), academic year 3/1
 * and grade level 4/1 "Synthetic Grade 7". Non-secret, stable across a rerun.
 */
const SEEDED = {
  schoolId: '5e1f0002-0000-4000-8000-000000000001',
  academicYearId: '5e1f0003-0000-4000-8000-000000000001',
  gradeLevelId: '5e1f0004-0000-4000-8000-000000000001',
} as const;

/** Opens one screen as the signed-in principal and asserts the product view. */
async function openScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

/** The feature-19 failure notice names the failure class in its alert title. */
const refusalTitle = (page: Page, title: string) =>
  page.getByRole('alert').filter({ hasText: title }).first();

/** The value beside one label of a definition list. */
const valueOf = (page: Page, label: string) =>
  page.locator(`dt:text-is("${label}") + dd`).first();

/** Fee items are listed by id; page until this run's version is listed. */
async function showFeeItemRow(page: Page, name: RegExp) {
  const row = page.getByRole('navigation', { name: 'Fee items' }).getByRole('button', { name });
  const more = page.getByRole('button', { name: 'Show more fee items' });
  for (let round = 0; round < 20 && (await row.count()) === 0 && (await more.count()) > 0; round += 1) {
    await more.click();
    await page.waitForLoadState('networkidle');
  }
  return row;
}

/** The as-of instant and fingerprint of the report the preparer saw; the approver reopens it. */
let reportAsOf = '';
let reportCount = '';
let reportFingerprint = '';

declareListAJourney('fee items and finance report view', ['finance', 'financeApprover'], {}, () =>
  test.describe('list A fee item and finance report journeys', () => {
    test.describe.configure({ mode: 'serial' });

    test('BP-FEE-ITEM-001: the finance preparer creates an exactly scoped fee item as version 1 and supersedes it with version 2; version 1 stays listed as superseded', async ({
      financePage: page,
    }) => {
      test.setTimeout(90_000);
      await openScreen(page, '/finance/collection/fee-items', /^fee items$/i);
      await expect(refusalTitle(page, 'Not permitted')).toHaveCount(0);
      await page.getByRole('button', { name: 'New fee item' }).click();
      await page.getByLabel('Fee name').fill(FEE_NAME);
      await page.getByLabel('Category').fill('levy');
      await page.getByLabel('Amount').fill(FIRST_AMOUNT);
      await page.getByLabel('Due rule').click();
      await page.getByRole('option', { name: 'Day of the month (1-31)' }).click();
      await page.getByLabel('Due offset').fill('10');
      await page.getByLabel('Currency code (3 letters)').fill(CURRENCY);
      await page.getByLabel('School (UUID)').fill(SEEDED.schoolId);
      await page.getByLabel('Academic year (UUID)').fill(SEEDED.academicYearId);
      await page.getByLabel('Grade level (UUID)').fill(SEEDED.gradeLevelId);
      await page.getByRole('button', { name: 'Save fee item' }).click();

      await expect(page.getByText('Fee item saved as version 1.')).toBeVisible({ timeout: 15_000 });
      await expect(valueOf(page, 'Version')).toHaveText('1');
      await expect(valueOf(page, 'Status')).toHaveText('Current');
      await expect(valueOf(page, 'Amount')).toHaveText(`${CURRENCY} ${FIRST_AMOUNT}`);
      const firstId = ((await valueOf(page, 'Fee item ID').textContent()) ?? '').trim();
      expect(firstId, 'the created fee item has no id').toMatch(/^[0-9a-f-]{36}$/);

      await page.getByRole('button', { name: 'Supersede with a new version' }).click();
      await expect(page.getByLabel('Currency code (3 letters)')).toBeDisabled();
      await page.getByLabel('Amount').fill(SECOND_AMOUNT);
      await page.getByRole('button', { name: 'Save new version' }).click();

      await expect(page.getByText('Version 2 saved; version 1 is superseded.')).toBeVisible({ timeout: 15_000 });
      await expect(valueOf(page, 'Version')).toHaveText('2');
      await expect(valueOf(page, 'Status')).toHaveText('Current');
      await expect(valueOf(page, 'Amount')).toHaveText(`${CURRENCY} ${SECOND_AMOUNT}`);
      // The prior interpretation is kept: version 1 is listed, superseded, with its own amount.
      const retired = await showFeeItemRow(page, new RegExp(`${FEE_NAME}.*Version 1 · Superseded · ${CURRENCY} ${FIRST_AMOUNT.replace('.', '\\.')}`));
      await expect(retired, 'the superseded version 1 is not listed').toHaveCount(1);
      await retired.click();
      await expect(valueOf(page, 'Fee item ID')).toHaveText(firstId);
      await expect(page.getByRole('button', { name: 'Supersede with a new version' })).toBeDisabled();
    });

    test('BP-FIN-VIEW-001: the finance preparer views the settlement report as complete currency-grouped totals for one as-of cohort', async ({
      financePage: page,
    }) => {
      await openScreen(page, '/finance/adjustments/reports', /settlement report/i);
      await expect(page.getByRole('alert').filter({ hasText: 'Totals are complete' })).toBeVisible({ timeout: 15_000 });
      reportAsOf = ((await valueOf(page, 'As of').textContent()) ?? '').trim();
      reportCount = ((await valueOf(page, 'Settlements in this report').textContent()) ?? '').trim();
      reportFingerprint = ((await valueOf(page, 'Cohort fingerprint').textContent()) ?? '').trim();
      expect(reportAsOf, 'the report states no as-of time').toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(reportCount).toMatch(/^\d+$/);
      expect(reportFingerprint).toMatch(/^[0-9a-f]{64}$/);
      await expect(valueOf(page, 'Not tracked yet')).toHaveText('disputed, indeterminate');
      if (reportCount !== '0') {
        // Totals are per currency and never summed across currencies.
        await expect(page.getByRole('heading', { name: /^Currency: [A-Z]{3}$/ }).first()).toBeVisible();
      }
    });

    test('BP-FIN-VIEW-001: a different finance role (the approver) opens the same as-of report and it reconciles exactly to the preparer\'s cohort', async ({
      financeApproverPage: approver,
    }) => {
      expect(reportAsOf, 'the preparer report journey recorded no as-of time').not.toBe('');
      await openScreen(approver, '/finance/adjustments/reports', /settlement report/i);
      await approver.getByLabel('As of (optional)').fill(reportAsOf);
      await approver.getByRole('button', { name: 'Show report' }).click();
      await expect(valueOf(approver, 'As of')).toHaveText(reportAsOf, { timeout: 15_000 });
      await expect(approver.getByRole('alert').filter({ hasText: 'Totals are complete' })).toBeVisible();
      await expect(valueOf(approver, 'Settlements in this report')).toHaveText(reportCount);
      await expect(valueOf(approver, 'Cohort fingerprint')).toHaveText(reportFingerprint);
    });
  }),
);

declareListAJourney('school report projection view', ['admin'], {}, () =>
  test.describe('list A school report journey', () => {
    test('NOT_PROVEN: BP-REPORT-VIEW-001 (GET /reports/:projection grants no report.view.* capability and registers no projection, so every projection answers 404): the school administrator reaches the projection view and receives the neutral not-available answer', async ({
      adminPage: page,
    }) => {
      const path = `/principal/reports/projections/${PROJECTION}`;
      await openScreen(page, path, new RegExp(`^Report: ${PROJECTION}$`));
      await expect(page.getByTestId('state-denied')).toHaveText('This information is not available to you.', {
        timeout: 15_000,
      });
      // The neutral denial reveals nothing: no cohort, totals or version.
      await expect(page.getByText(/^Version /)).toHaveCount(0);
    });
  }),
);
