import { test } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { skipToursLikeAUser } from './list-a-tour';
import { expectHrApiRefused, expectHrRouteDenied } from './full-hr-support';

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
 */
const SCREENS = [
  { id: 'BP-PAYROLL-RUN-DENIED', path: '/staff/payroll', product: /^payroll runs$/i, api: '/payroll/runs' },
  { id: 'BP-PAYROLL-RUN-DENIED (run workspace)', path: '/staff/payroll/runs/00000000-0000-4000-8000-000000000000', product: /payroll$/i, api: '/payroll/runs/00000000-0000-4000-8000-000000000000' },
  { id: 'BP-PAYROLL-PAYSLIP-DENIED', path: '/staff/payroll/my-payslips', product: /my payslips/i, api: '/payroll/runs' },
  { id: 'BP-RECRUITMENT-REQUISITION-DENIED', path: '/portal/staff/recruitment/requisitions', product: /^requisitions$/i, api: '/recruitment/requisitions' },
  { id: 'BP-RECRUITMENT-INBOX-DENIED', path: '/portal/staff/recruitment/applications', product: /^applications$/i, api: '/recruitment/policies' },
  { id: 'BP-LEAVE-REQUEST-DENIED (my leave)', path: '/hr/work-leave/leave', product: /^my leave$/i, api: '/staff/leave/requests' },
  { id: 'BP-LEAVE-DECIDE-DENIED (queue)', path: '/hr/work-leave/leave/queue', product: /leave queue|decide leave/i, api: '/staff/leave/requests' },
  { id: 'BP-LEAVE-LEGACY-DENIED', path: '/hr/leave-requests', product: /^leave (requests|management)$/i, api: '/staff/leave/balance/00000000-0000-4000-8000-000000000000' },
  { id: 'BP-EMPLOYMENT-CONCERN-DENIED', path: '/employment/report-concern', product: /^report a concern$/i, api: '/staff/00000000-0000-4000-8000-000000000000/exits' },
] as const;

/** Declares the denial journeys (called by full-hr.spec.ts); one administrator sign-in for the whole file. */
export function declareHrDenialJourneys(): void {
  declareListAJourney('HR features denied under FIRST_SCHOOL_PORTAL_V1', ['admin'], {}, () =>
    test.describe('full HR denial journeys', () => {
      for (const screen of SCREENS) {
        test(`${screen.id}: the administrator is turned away from ${screen.path} and the server refuses ${screen.api}`, async ({
          adminPage: page,
        }) => {
          await skipToursLikeAUser(page);
          await expectHrRouteDenied(page, screen.path, screen.product);
          await expectHrApiRefused(page, screen.api);
        });
      }
    })
  );
}
