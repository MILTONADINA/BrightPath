import type { Page, Response } from '@playwright/test';
import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { skipToursLikeAUser } from './list-a-tour';
import { bffGet, expectHrApiRefused, expectHrRouteDenied } from './full-hr-support';
import { errorCodeOf } from './full-school-ops-a-helpers';

/**
 * Denial journeys for the five HR features under FIRST_SCHOOL_PORTAL_V1. They are true today, on the local staging
 * stack, and stay true until an owner admits a feature: then the matching admitted journey takes over and the
 * denial row for that feature must be retired with the admission.
 *
 * Behaviour sources: feature-16 FR-001 (prototype HR denied: 404, not advertised), feature-17 FR-005 (no reachable
 * success path), feature-29 O-29-2 (payroll absent; the portal gate makes no API call while off), feature-32 gating
 * (every recruitment operation denied), feature-43 (the screens stay unreachable until a role capability admits
 * /hr/work-leave and the profile admits the operations). The portal presentation is not authority: each journey also
 * asks the BFF for the operation and expects a refusal.
 *
 * Payroll is refused differently, and the journeys assert that shape rather than a missing heading: its routes are
 * always registered (payroll.routes.tsx, so /staff/payroll never falls through to /staff/:id) and the page frame and
 * title mount, while the content is the disabled state. feature-29 O-29-2 keeps every payroll operation disabled in
 * FIRST_SCHOOL_PORTAL_V1, and an operation the profile does not admit answers the single registered disabled
 * response before any domain read (feature-29 API section and O-53-4: RELEASE.OPERATION.DISABLED, or the
 * RELEASE.AUTHORITY.UNAVAILABLE containment; clients discriminate by code). The portal presents that as
 * "Payroll is not available for this school." (payrollCopy.ts payroll.state.disabled, `payroll-disabled`), the same
 * notice its build gate shows without calling the API, and no payroll data or action.
 *
 * Principal: `seededAdminPage`, seed.sh's role-holding school administrator (SYNTH_ADMIN_* from the local accounts
 * file, never E2E_ADMIN_*), so a refusal comes from the feature boundary, not from a missing role label.
 */
const PAYROLL_SCREENS = [
  { id: 'BP-PAYROLL-RUN-DENIED', path: '/staff/payroll', api: '/payroll/runs' },
  { id: 'BP-PAYROLL-RUN-DENIED (run workspace)', path: '/staff/payroll/runs/00000000-0000-4000-8000-000000000000', api: '/payroll/runs/00000000-0000-4000-8000-000000000000' },
  { id: 'BP-PAYROLL-PAYSLIP-DENIED', path: '/staff/payroll/my-payslips', api: '/payroll/payslips' },
] as const;

/** The registered disabled-operation codes (O-53-4; payrollErrors.ts maps exactly these to the disabled state). */
const RELEASE_DISABLED_CODES = ['RELEASE.OPERATION.DISABLED', 'RELEASE.AUTHORITY.UNAVAILABLE', 'RELEASE_AUTHORITY_UNAVAILABLE'];

/** Payroll actions and data the disabled state must never show (feature-29 Screen Requirements). */
const PAYROLL_ACTIONS = /^(Open run|Freeze|Calculate|Calculate exact lines|Review|Approve|Review and approve|Export|Pay|Reconcile)$/;

/** Every payroll API answer the page received; read after the page settled. */
function recordPayrollAnswers(page: Page): () => Promise<Array<{ path: string; status: number; code: string | null }>> {
  const answers: Response[] = [];
  page.on('response', (response) => {
    if (/\/api\/v1\/payroll(\/|$)/.test(new URL(response.url()).pathname)) answers.push(response);
  });
  return async () =>
    Promise.all(
      answers.map(async (response) => ({
        path: new URL(response.url()).pathname,
        status: response.status(),
        code: errorCodeOf(await response.json().catch(() => null)),
      })),
    );
}

/** The payroll screen shows the disabled notice and no payroll data or action; any payroll call it made was refused. */
async function expectPayrollRefused(page: Page, path: string): Promise<void> {
  const answers = recordPayrollAnswers(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  const notice = page.getByTestId('payroll-disabled');
  await expect(notice).toBeVisible({ timeout: 20_000 });
  await expect(notice).toHaveText('Payroll is not available for this school.');
  await expect(page).toHaveURL((url) => url.pathname === path);
  // No payroll data: no runs table, run stepper, payslip list or aggregate rows; no payroll action is offered.
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(page.getByTestId('payroll-my-payslips')).toHaveCount(0);
  await expect(page.locator('[data-testid^="payroll-agg-row-"], [data-testid^="payroll-step-"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: PAYROLL_ACTIONS })).toHaveCount(0);
  await expect(page.getByRole('link', { name: PAYROLL_ACTIONS })).toHaveCount(0);
  for (const pager of ['Next page', 'Previous page']) {
    const button = page.getByRole('button', { name: pager, exact: true });
    if ((await button.count()) > 0) await expect(button).toBeDisabled();
  }
  for (const answer of await answers()) {
    expect(answer.status, `${answer.path} must not answer with payroll data`).toBeGreaterThanOrEqual(400);
    expect(RELEASE_DISABLED_CODES, `${answer.path} answered ${answer.status} ${answer.code ?? '(no code)'}`).toContain(answer.code);
  }
}

/**
 * What a REPORT-ONLY release gate (the local staging stack: NODE_ENV=development, ReleaseOperationGuard warns on the
 * unlisted binding and lets it through) must answer for a payroll read, from feature 29:
 *   - API table: "List/read runs | `GET /payroll/runs`, `GET /payroll/runs/:id` | `payroll.prepare`/`approve` +
 *     scope", so the read needs a payroll capability before any domain read;
 *   - O-29-2 (DECIDED): "No; payroll is outside FIRST_SCHOOL_PORTAL_V1", so no grant source issues a payroll
 *     capability (PayrollCapabilityGuard uses the deny-all grant source) and no principal holds one.
 * The read therefore reaches the capability guard and is refused there: 403 `payroll.capability_required`, with no
 * payroll data. The decided ENFORCING answer (O-53-4: "A compiled-but-unadmitted operation answers a byte-identical
 * `404` with the registered code `RELEASE.OPERATION.DISABLED`") is a property of the release gate, which this stack
 * does not enforce; it is proven by backend/src/common/guards/release-enforce-answers.e2e.spec.ts, so these staging
 * journeys are NOT_PROVEN for it and assert the report-only answer only.
 */
const REPORT_ONLY_PAYROLL_STATUS = 403;
const REPORT_ONLY_PAYROLL_CODE = 'payroll.capability_required';

async function expectPayrollApiRefusedReportOnly(page: Page, path: string): Promise<void> {
  const { status, json } = await bffGet(page, path);
  const code = errorCodeOf(json);
  expect(status, `GET ${path} answered ${status} ${code ?? '(no code)'}`).toBe(REPORT_ONLY_PAYROLL_STATUS);
  expect(code, `GET ${path} refusal code`).toBe(REPORT_ONLY_PAYROLL_CODE);
  const data = (json as { data?: unknown } | null)?.data;
  expect(data === undefined || data === null, `GET ${path} must carry no payroll data`).toBe(true);
}

const SCREENS = [
  { id: 'BP-RECRUITMENT-REQUISITION-DENIED', path: '/portal/staff/recruitment/requisitions', product: /^requisitions$/i, api: '/recruitment/requisitions' },
  { id: 'BP-RECRUITMENT-INBOX-DENIED', path: '/portal/staff/recruitment/applications', product: /^applications$/i, api: '/recruitment/policies' },
  { id: 'BP-LEAVE-REQUEST-DENIED (my leave)', path: '/hr/work-leave/leave', product: /^my leave$/i, api: '/staff/leave/requests' },
  { id: 'BP-LEAVE-DECIDE-DENIED (queue)', path: '/hr/work-leave/leave/queue', product: /leave queue|decide leave/i, api: '/staff/leave/requests' },
  { id: 'BP-LEAVE-LEGACY-DENIED', path: '/hr/leave-requests', product: /^leave (requests|management)$/i, api: '/staff/leave/balance/00000000-0000-4000-8000-000000000000' },
  { id: 'BP-EMPLOYMENT-CONCERN-DENIED', path: '/employment/report-concern', product: /^report a concern$/i, api: '/staff/00000000-0000-4000-8000-000000000000/exits' },
] as const;

/** Declares the denial journeys (called by full-hr.spec.ts); one administrator sign-in for the whole file. */
export function declareHrDenialJourneys(): void {
  declareListAJourney('HR features denied under FIRST_SCHOOL_PORTAL_V1', ['seededAdmin'], {}, () =>
    test.describe('full HR denial journeys', () => {
      for (const screen of PAYROLL_SCREENS) {
        test(`NOT_PROVEN: O-53-4 enforcing answer proven in backend e2e; report-only staging answers 403 payroll.capability_required. ${screen.id}: the administrator sees the payroll disabled notice on ${screen.path} with no payroll data or action, and the server refuses ${screen.api} with 403 payroll.capability_required and no data`, async ({
          seededAdminPage: page,
        }) => {
          await skipToursLikeAUser(page);
          await expectPayrollRefused(page, screen.path);
          await expectPayrollApiRefusedReportOnly(page, screen.api);
        });
      }
      for (const screen of SCREENS) {
        test(`${screen.id}: the administrator is turned away from ${screen.path} and the server refuses ${screen.api}`, async ({
          seededAdminPage: page,
        }) => {
          await skipToursLikeAUser(page);
          await expectHrRouteDenied(page, screen.path, screen.product);
          await expectHrApiRefused(page, screen.api);
        });
      }
    })
  );
}
