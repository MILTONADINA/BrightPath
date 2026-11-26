import { test, expect } from './auth.fixture';
import { skipToursLikeAUser } from './list-a-tour';
import { declareAdmittedHrJourney, expectDecimalString, hrSeed } from './full-hr-support';
import type { Page } from '@playwright/test';

/**
 * Admitted payroll journey (feature 29, US-29.3 approval, FR-001/FR-002 separation of duties, FR-028 aggregates).
 * Declared only when the stack admits payroll (see full-hr-support.ts) and the portal was built with
 * VITE_FF_PAYROLL_PORTAL=true; payroll is absent from FIRST_SCHOOL_PORTAL_V1 (O-29-2).
 *
 * The portal offers no way to start a run ("the frozen cohort must come from approved employment and compensation
 * versions"), so the journey consumes a run the seed froze and calculated, prepared by the seeded finance
 * PREPARER (the `finance` principal). The preparer is refused approval of that run; the independent approver
 * (`financeApprover`) approves it once. The run is consumed by the approval: a rerun needs a fresh seeded run.
 *
 *   E2E_PAYROLL_RUN_ID    id of a CALCULATED run prepared by the `finance` principal, whose cohort is above the
 *                         approved disclosure threshold (below it the aggregate is suppressed by design, FR-028)
 *   E2E_PAYROLL_CURRENCY  ISO 4217 code of the run (for example KES)
 *   E2E_PAYROLL_NET       the exact decimal STRING the aggregate read returns for that currency (for example
 *                         "1500.5000"); compared verbatim, never as a number
 */
const RUN_ID = hrSeed('E2E_PAYROLL_RUN_ID');
const CURRENCY = hrSeed('E2E_PAYROLL_CURRENCY');
const NET = hrSeed('E2E_PAYROLL_NET');
const RUN_PATH = `/staff/payroll/runs/${RUN_ID}`;

type Aggregate = { status?: string; totals?: Record<string, unknown>; data?: { status?: string; totals?: Record<string, unknown> } };

async function openRun(page: Page): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(RUN_PATH, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Payroll', exact: true })).toBeVisible({ timeout: 20_000 });
}

async function openApproveStep(page: Page): Promise<void> {
  await openRun(page);
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByTestId('payroll-step-approve')).toBeVisible();
}

/** Declares the payroll approval journey (called by full-hr.spec.ts). */
export function declarePayrollJourney(): void {
  declareAdmittedHrJourney(
    'payroll approval separation of duties',
    ['finance', 'financeApprover'],
    { E2E_PAYROLL_RUN_ID: RUN_ID, E2E_PAYROLL_CURRENCY: CURRENCY, E2E_PAYROLL_NET: NET },
    () =>
      test.describe('full HR payroll journeys', () => {
        test.describe.configure({ mode: 'serial' });

        test('BP-PAYROLL-APPROVE-001 (FR-001/FR-002): the preparer who calculated the run cannot approve it, and the dialog sends nothing', async ({
          financePage: page,
        }) => {
          const approvals: string[] = [];
          page.on('request', (r) => {
            if (r.method() === 'POST' && /\/payroll\/runs\/[^/]+\/approvals$/.test(r.url())) approvals.push(r.url());
          });
          await openApproveStep(page);
          await page.getByRole('button', { name: 'Review and approve' }).click();
          const dialog = page.getByRole('dialog', { name: 'Approve this payroll run' });
          await expect(dialog.getByTestId('payroll-approve-own-run')).toHaveText(/You prepared this run, so you cannot approve it\./);
          await expect(dialog.getByRole('checkbox', { name: 'I reviewed this cohort and this calculation.' })).toBeDisabled();
          await expect(dialog.getByRole('button', { name: 'Approve', exact: true })).toBeDisabled();
          expect(approvals).toEqual([]);
        });

        test('BP-PAYROLL-APPROVE-001 (US-29.3) and FR-028: the independent approver reads the exact net total string and approves the bound hashes', async ({
          financeApproverPage: page,
        }) => {
          const aggregate = page.waitForResponse((r) => r.url().includes(`/payroll/runs/${RUN_ID}/aggregates`) && r.status() === 200);
          await openRun(page);
          await page.getByRole('button', { name: 'Review', exact: true }).click();
          const body = (await (await aggregate).json()) as Aggregate;
          const totals = body.totals ?? body.data?.totals ?? {};
          expectDecimalString(totals[CURRENCY], NET);
          await expect(page.getByTestId(`payroll-agg-row-${CURRENCY}`)).toBeVisible();

          await page.getByRole('button', { name: 'Approve', exact: true }).click();
          await expect(page.getByTestId('payroll-approve-own-run')).toHaveCount(0);
          await page.getByRole('button', { name: 'Review and approve' }).click();
          const dialog = page.getByRole('dialog', { name: 'Approve this payroll run' });
          await expect(dialog.getByTestId('payroll-approve-hashes')).toContainText(/Calculation hash:\s*\S{8,}/);
          await dialog.getByRole('checkbox', { name: 'I reviewed this cohort and this calculation.' }).check();
          await dialog.getByRole('button', { name: 'Approve', exact: true }).click();
          await expect(page.getByText(/^Approved by .+ at .+\.$/)).toBeVisible({ timeout: 20_000 });
        });
      })
  );
}
