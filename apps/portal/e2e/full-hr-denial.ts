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

/** The BFF answers the payroll operation itself with the registered disabled response, never data. */
async function expectPayrollApiDisabled(page: Page, path: string): Promise<void> {
  const { status, json } = await bffGet(page, path);
  expect(status, `GET ${path} answered ${status}`).toBeGreaterThanOrEqual(400);
  expect(RELEASE_DISABLED_CODES, `GET ${path} answered ${status} ${errorCodeOf(json) ?? '(no code)'}`).toContain(errorCodeOf(json));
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
        test(`${screen.id}: the administrator sees the payroll disabled notice on ${screen.path} with no payroll data or action, and the server answers ${screen.api} with the disabled response`, async ({
          seededAdminPage: page,
        }) => {
          await skipToursLikeAUser(page);
          await expectPayrollRefused(page, screen.path);
          await expectPayrollApiDisabled(page, screen.api);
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
