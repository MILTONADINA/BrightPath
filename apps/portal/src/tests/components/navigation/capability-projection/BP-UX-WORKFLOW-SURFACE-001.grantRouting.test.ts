/**
 * BP-UX-WORKFLOW-SURFACE-001 (feature 41, US-41.5): an admitted list A portal
 * workflow appears on its own route for a grant-only principal, and only when
 * the live projection admits its bound operation.
 */
import { describe, expect, it } from 'vitest';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { grantHomeRoute, routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { emittable } from '@/tests/support/capability-stand-in';

const NOW = 1_800_000_000_000;
const ready = (ids: string[]): CapabilityProjection => ({
  status: 'ready',
  admitted: emittable(ids),
  fetchedAtMs: NOW,
});

describe('BP-UX-WORKFLOW-SURFACE-001 attendance policy route for a grant-only administrator', () => {
  it('BP-UX-WORKFLOW-SURFACE-001 opens /attendance/policy only when BP-ATTENDANCE-POLICY-001 is admitted', () => {
    expect(
      routeAdmittedByGrant('/attendance/policy', ready(['BP-ATTENDANCE-POLICY-001']), undefined, NOW),
    ).toBe(true);
    expect(
      routeAdmittedByGrant('/attendance/policy', ready(['BP-GRANT-REVOKE-001']), undefined, NOW),
    ).toBe(false);
    // A teacher-only attendance operation never opens the administrator page.
    expect(
      routeAdmittedByGrant('/attendance/policy', ready(['BP-ATTENDANCE-COMMIT-001']), undefined, NOW),
    ).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-001 a loading or unavailable projection opens nothing', () => {
    expect(routeAdmittedByGrant('/attendance/policy', { status: 'loading' }, undefined, NOW)).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-001 landing keeps school access first and falls back to the attendance policy', () => {
    expect(
      grantHomeRoute(ready(['BP-ATTENDANCE-POLICY-001', 'BP-GRANT-REVOKE-001']), undefined, NOW),
    ).toBe('/admin/role-grants');
    expect(grantHomeRoute(ready(['BP-ATTENDANCE-POLICY-001']), undefined, NOW)).toBe(
      '/attendance/policy',
    );
  });
});

describe('BP-UX-WORKFLOW-SURFACE-001 learner routes for a grant-only administrator (#678)', () => {
  const WITHDRAW = '/academic/enrollments/11111111-1111-4111-8111-111111111111/withdraw';
  // A :param binding (not shipped yet: the withdraw page's exit read has no catalogue capability, #678).
  const PARAM = { '/academic/enrollments/:enrolmentId/withdraw': 'BP-PROGRESSION-WITHDRAW-001' } as const;

  it('BP-UX-WORKFLOW-SURFACE-001 opens the roster page only when BP-LEARNER-ONBOARD-BATCH-001 is admitted', () => {
    expect(routeAdmittedByGrant('/students/roster-batch', ready(['BP-LEARNER-ONBOARD-BATCH-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant('/students/roster-batch', ready(['BP-ENROLMENT-CREATE-001']), undefined, NOW)).toBe(false);
    // A child binding never opens the student list above it: the roster page's
    // own operation admits /students only through the separate list binding.
    expect(
      routeAdmittedByGrant(
        '/students',
        ready(['BP-LEARNER-ONBOARD-BATCH-001']),
        { '/students/roster-batch': 'BP-LEARNER-ONBOARD-BATCH-001' },
        NOW,
      ),
    ).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-001 opens exactly one enrolment withdrawal page when BP-PROGRESSION-WITHDRAW-001 is admitted', () => {
    const withdraw = ready(['BP-PROGRESSION-WITHDRAW-001']);
    expect(routeAdmittedByGrant(WITHDRAW, withdraw, PARAM, NOW)).toBe(true);
    expect(routeAdmittedByGrant(`${WITHDRAW}/`, withdraw, PARAM, NOW)).toBe(true);
    expect(routeAdmittedByGrant(WITHDRAW, ready(['BP-ENROLMENT-CREATE-001']), PARAM, NOW)).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-001 a :param binding opens no sibling, child, parent or empty-segment page', () => {
    const withdraw = ready(['BP-PROGRESSION-WITHDRAW-001']);
    for (const path of [
      '/academic/enrollments',
      '/academic/enrollments/11111111-1111-4111-8111-111111111111',
      '/academic/enrollments/11111111-1111-4111-8111-111111111111/edit',
      `${WITHDRAW}/confirm`,
      '/academic/enrollments//withdraw',
    ]) {
      expect(routeAdmittedByGrant(path, withdraw, PARAM, NOW)).toBe(false);
    }
  });

  it('BP-UX-WORKFLOW-SURFACE-001 a :param page is never the landing route', () => {
    expect(grantHomeRoute(ready(['BP-PROGRESSION-WITHDRAW-001']), PARAM, NOW)).toBeNull();
    expect(
      grantHomeRoute(ready(['BP-PROGRESSION-WITHDRAW-001', 'BP-LEARNER-ONBOARD-BATCH-001']), {
        ...PARAM,
        '/students/roster-batch': 'BP-LEARNER-ONBOARD-BATCH-001',
      }, NOW),
    ).toBe('/students/roster-batch');
  });
});

describe('BP-UX-WORKFLOW-SURFACE-001 school audit search route for a grant-only administrator', () => {
  it('BP-UX-WORKFLOW-SURFACE-001 opens /admin/audit-search only when BP-AUDIT-SEARCH-001 is admitted', () => {
    expect(routeAdmittedByGrant('/admin/audit-search', ready(['BP-AUDIT-SEARCH-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant('/admin/audit-search', ready(['BP-AUDIT-WRITE-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/admin/audit-search', ready(['BP-GRANT-REVOKE-001']), undefined, NOW)).toBe(false);
    // Binding audit search never opens the platform (operator) audit or another admin page.
    expect(routeAdmittedByGrant('/admin/audit', ready(['BP-AUDIT-SEARCH-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/admin', ready(['BP-AUDIT-SEARCH-001']), undefined, NOW)).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-001 audit search is never the landing route while school access is admitted', () => {
    expect(grantHomeRoute(ready(['BP-GRANT-REVOKE-001', 'BP-AUDIT-SEARCH-001']), undefined, NOW)).toBe('/admin/role-grants');
  });
});

describe('BP-UX-WORKFLOW-SURFACE-001 learner list read-back and withdrawal page (INV-AUTHZ-046)', () => {
  const ENROLMENT = '22222222-2222-4222-8222-222222222222';
  const WITHDRAW = `/academic/enrollments/${ENROLMENT}/withdraw`;

  it('BP-UX-WORKFLOW-SURFACE-001 binds the student list to the roster batch and the withdrawal page to its own operation', () => {
    expect(NAV_OPERATION_BINDINGS['/students']).toBe('BP-LEARNER-ONBOARD-BATCH-001');
    expect(NAV_OPERATION_BINDINGS['/academic/enrollments/:enrolmentId/withdraw']).toBe(
      'BP-PROGRESSION-WITHDRAW-001',
    );
  });

  it('BP-UX-WORKFLOW-SURFACE-001 opens /students only when BP-LEARNER-ONBOARD-BATCH-001 is admitted', () => {
    expect(routeAdmittedByGrant('/students', ready(['BP-LEARNER-ONBOARD-BATCH-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant('/students', ready(['BP-ENROLMENT-CREATE-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/students', ready(['BP-GRANT-REVOKE-001']), undefined, NOW)).toBe(false);
    // The list owns the roster screen below it, but never another module's page.
    expect(
      routeAdmittedByGrant('/students/roster-batch', ready(['BP-LEARNER-ONBOARD-BATCH-001']), undefined, NOW),
    ).toBe(true);
    expect(routeAdmittedByGrant(WITHDRAW, ready(['BP-LEARNER-ONBOARD-BATCH-001']), undefined, NOW)).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-001 opens exactly one withdrawal page when BP-PROGRESSION-WITHDRAW-001 is admitted', () => {
    const withdraw = ready(['BP-PROGRESSION-WITHDRAW-001']);
    expect(routeAdmittedByGrant(WITHDRAW, withdraw, undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant(`${WITHDRAW}/`, withdraw, undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant(WITHDRAW, ready(['BP-LEARNER-ONBOARD-BATCH-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant(WITHDRAW, ready(['BP-ENROLMENT-CREATE-001']), undefined, NOW)).toBe(false);
    for (const path of [
      '/academic/enrollments',
      `/academic/enrollments/${ENROLMENT}`,
      `${WITHDRAW}/confirm`,
      '/academic/enrollments//withdraw',
    ]) {
      expect(routeAdmittedByGrant(path, withdraw, undefined, NOW)).toBe(false);
    }
  });

  it('BP-UX-WORKFLOW-SURFACE-001 neither read-back route can displace school access as the landing route', () => {
    expect(
      grantHomeRoute(
        ready(['BP-LEARNER-ONBOARD-BATCH-001', 'BP-PROGRESSION-WITHDRAW-001', 'BP-GRANT-REVOKE-001']),
        undefined,
        NOW,
      ),
    ).toBe('/admin/role-grants');
    // The list is offered before the withdrawal :param page, never instead of it.
    expect(grantHomeRoute(ready(['BP-LEARNER-ONBOARD-BATCH-001', 'BP-PROGRESSION-WITHDRAW-001']), undefined, NOW)).toBe(
      '/students/roster-batch',
    );
    expect(grantHomeRoute(ready(['BP-PROGRESSION-WITHDRAW-001']), undefined, NOW)).toBeNull();
  });
});

describe('BP-UX-WORKFLOW-SURFACE-001 feature 01 grade read-backs for a grant-only administrator', () => {
  it('BP-UX-WORKFLOW-SURFACE-001 the two grade routes resolve to their read-back operations', () => {
    expect(NAV_OPERATION_BINDINGS['/grades/manager']).toBe('BP-GRADE-PUBLISH-001');
    expect(NAV_OPERATION_BINDINGS['/grades/assessment/:id']).toBe('BP-GRADE-APPROVE-001');
  });

  it('BP-UX-WORKFLOW-SURFACE-001 opens /grades/manager only when BP-GRADE-PUBLISH-001 is admitted', () => {
    expect(routeAdmittedByGrant('/grades/manager', ready(['BP-GRADE-PUBLISH-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant('/grades/manager', ready(['BP-GRADE-DRAFT-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/grades/manager', ready(['BP-GRADE-APPROVE-001']), undefined, NOW)).toBe(false);
    // The route owns its children but never the /grades root above it.
    expect(routeAdmittedByGrant('/grades/manager/history', ready(['BP-GRADE-PUBLISH-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant('/grades', ready(['BP-GRADE-PUBLISH-001']), undefined, NOW)).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-001 opens one /grades/assessment/:id page only when BP-GRADE-APPROVE-001 is admitted', () => {
    const detail = ready(['BP-GRADE-APPROVE-001']);
    expect(routeAdmittedByGrant('/grades/assessment/33333333-3333-4333-8333-333333333333', detail, undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant('/grades/assessment/33333333-3333-4333-8333-333333333333', ready(['BP-GRADE-DRAFT-001']), undefined, NOW)).toBe(false);
    // Binding one record page opens no sibling, parent or list page.
    expect(routeAdmittedByGrant('/grades/assessment', detail, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/grades/assessment/33333333-3333-4333-8333-333333333333/edit', detail, undefined, NOW)).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-001 the grades manager is the landing route only after the earlier bindings', () => {
    expect(grantHomeRoute(ready(['BP-GRADE-PUBLISH-001']), undefined, NOW)).toBe('/grades/manager');
    expect(grantHomeRoute(ready(['BP-GRADE-PUBLISH-001', 'BP-GRANT-REVOKE-001']), undefined, NOW)).toBe('/admin/role-grants');
    // A :param page is never a landing page.
    expect(grantHomeRoute(ready(['BP-GRADE-APPROVE-001']), undefined, NOW)).toBeNull();
  });
});

describe('list A finance screens for a grant-only finance principal', () => {
  const SETTLEMENT = '/finance/collection/settlements/5e1f00ff-0000-4000-8000-000000000001';

  it('opens each finance screen only when its own operation is admitted', () => {
    const cases: Array<[string, string, string]> = [
      ['/finance/collection/fee-drafts', 'BP-FEE-POLICY-DRAFT-001', 'BP-INVOICE-ISSUE-001'],
      ['/finance/collection/issue', 'BP-INVOICE-ISSUE-001', 'BP-FEE-POLICY-DRAFT-001'],
      ['/finance/adjustments/settlements/new', 'BP-FIN-MANUAL-SETTLEMENT-001', 'BP-PAYMENT-ALLOCATE-001'],
      [SETTLEMENT, 'BP-PAYMENT-ALLOCATE-001', 'BP-FIN-MANUAL-SETTLEMENT-001'],
      ['/finance/adjustments/corrections', 'BP-FIN-CORRECTION-001', 'BP-PAYMENT-REVERSAL-001'],
      ['/finance/collection/reversals', 'BP-PAYMENT-REVERSAL-001', 'BP-FIN-CORRECTION-001'],
    ];
    for (const [route, operation, other] of cases) {
      expect(routeAdmittedByGrant(route, ready([operation]), undefined, NOW)).toBe(true);
      expect(routeAdmittedByGrant(route, ready([other]), undefined, NOW)).toBe(false);
    }
    // Binding the screens opens neither the /finance/collection tree nor a provider screen.
    const all = ready(cases.map(([, operation]) => operation));
    expect(routeAdmittedByGrant('/finance/collection', all, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/finance/collection/provider-operations', all, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant(`${SETTLEMENT}/x`, all, undefined, NOW)).toBe(false);
  });

  it('a finance grant never displaces the earlier landing routes', () => {
    expect(grantHomeRoute(ready(['BP-FEE-POLICY-DRAFT-001']), undefined, NOW)).toBe('/finance/collection/fee-drafts');
    expect(grantHomeRoute(ready(['BP-FEE-POLICY-DRAFT-001', 'BP-GRANT-REVOKE-001']), undefined, NOW)).toBe('/admin/role-grants');
    // The allocation page is about one settlement, so it is never a landing page.
    expect(grantHomeRoute(ready(['BP-PAYMENT-ALLOCATE-001']), undefined, NOW)).toBeNull();
  });
});

describe('list A assessment screens for a grant-only school administrator', () => {
  it('BP-ASSESSMENT-POLICY-001 / BP-ASSESSMENT-DEFINE-001: each assessment screen opens only when its own operation is admitted', () => {
    const cases: Array<[string, string, string]> = [
      ['/academic/assessment-policies', 'BP-ASSESSMENT-POLICY-001', 'BP-ASSESSMENT-DEFINE-001'],
      ['/academic/assessment-definitions', 'BP-ASSESSMENT-DEFINE-001', 'BP-ASSESSMENT-POLICY-001'],
    ];
    for (const [route, operation, other] of cases) {
      expect(routeAdmittedByGrant(route, ready([operation]), undefined, NOW)).toBe(true);
      expect(routeAdmittedByGrant(route, ready([other]), undefined, NOW)).toBe(false);
      // A teacher's grade-draft grant opens neither screen.
      expect(routeAdmittedByGrant(route, ready(['BP-GRADE-DRAFT-001']), undefined, NOW)).toBe(false);
    }
    // Binding the two screens opens neither the /academic tree nor a sibling academic page.
    const both = ready(cases.map(([, operation]) => operation));
    expect(routeAdmittedByGrant('/academic', both, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/academic/enrollments', both, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/academic/assessments', both, undefined, NOW)).toBe(false);
  });

  it('BP-ASSESSMENT-POLICY-001 / BP-ASSESSMENT-DEFINE-001: an assessment grant never displaces the earlier landing routes', () => {
    expect(grantHomeRoute(ready(['BP-ASSESSMENT-POLICY-001']), undefined, NOW)).toBe('/academic/assessment-policies');
    expect(grantHomeRoute(ready(['BP-ASSESSMENT-DEFINE-001', 'BP-ASSESSMENT-POLICY-001']), undefined, NOW)).toBe(
      '/academic/assessment-policies',
    );
    expect(
      grantHomeRoute(ready(['BP-ASSESSMENT-POLICY-001', 'BP-ASSESSMENT-DEFINE-001', 'BP-GRANT-REVOKE-001']), undefined, NOW),
    ).toBe('/admin/role-grants');
  });
});

describe('list A fee item and report views for a grant-only principal', () => {
  it('BP-FEE-ITEM-001 opens /finance/collection/fee-items only when BP-FEE-ITEM-001 is admitted', () => {
    const route = '/finance/collection/fee-items';
    expect(routeAdmittedByGrant(route, ready(['BP-FEE-ITEM-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant(route, ready(['BP-FEE-POLICY-DRAFT-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/finance/collection', ready(['BP-FEE-ITEM-001']), undefined, NOW)).toBe(false);
  });

  it('BP-FIN-VIEW-001 opens /finance/adjustments/reports only when BP-FIN-VIEW-001 is admitted', () => {
    const route = '/finance/adjustments/reports';
    expect(routeAdmittedByGrant(route, ready(['BP-FIN-VIEW-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant(route, ready(['BP-STATEMENT-VIEW-001']), undefined, NOW)).toBe(false);
    // The report opens neither the export nor the correction screens.
    const view = ready(['BP-FIN-VIEW-001']);
    expect(routeAdmittedByGrant('/finance/adjustments/exports', view, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/finance/adjustments/corrections', view, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/finance/adjustments', view, undefined, NOW)).toBe(false);
  });

  it('BP-REPORT-VIEW-001 opens one projection view only when BP-REPORT-VIEW-001 is admitted', () => {
    const route = '/principal/reports/projections/attendance-daily';
    expect(routeAdmittedByGrant(route, ready(['BP-REPORT-VIEW-001']), undefined, NOW)).toBe(true);
    expect(routeAdmittedByGrant(route, ready(['BP-AUDIT-SEARCH-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/principal/reports', ready(['BP-REPORT-VIEW-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/principal/dashboard', ready(['BP-REPORT-VIEW-001']), undefined, NOW)).toBe(false);
  });

  it('the appended bindings never displace an earlier landing route', () => {
    expect(grantHomeRoute(ready(['BP-FEE-ITEM-001', 'BP-FEE-POLICY-DRAFT-001']), undefined, NOW)).toBe(
      '/finance/collection/fee-drafts',
    );
    expect(grantHomeRoute(ready(['BP-REPORT-VIEW-001', 'BP-GRANT-REVOKE-001']), undefined, NOW)).toBe(
      '/admin/role-grants',
    );
    // A finance approver (no draft, issue or reversal binding admitted) lands on the report.
    expect(grantHomeRoute(ready(['BP-FIN-VIEW-001', 'BP-STATEMENT-VIEW-001']), undefined, NOW)).toBe(
      '/finance/adjustments/reports',
    );
  });
});

describe('BP-UX-WORKFLOW-SURFACE-001 list A people routes for a grant-only administrator', () => {
  it('BP-INVITATION-ISSUE-001 opens /identity/invitations only when the issue operation is admitted', () => {
    expect(routeAdmittedByGrant('/identity/invitations', ready(['BP-INVITATION-ISSUE-001']), undefined, NOW)).toBe(true);
    // Revoke alone never opens the issue screen: the page only revokes what it just issued.
    expect(routeAdmittedByGrant('/identity/invitations', ready(['BP-INVITATION-REVOKE-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/identity/account', ready(['BP-INVITATION-ISSUE-001']), undefined, NOW)).toBe(false);
  });

  it('BP-LEARNER-ONBOARD-001 opens /students/onboard only when the single onboarding operation is admitted', () => {
    expect(routeAdmittedByGrant('/students/onboard', ready(['BP-LEARNER-ONBOARD-001']), undefined, NOW)).toBe(true);
    // The single-learner grant opens neither the student list nor the roster batch.
    expect(routeAdmittedByGrant('/students', ready(['BP-LEARNER-ONBOARD-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/students/roster-batch', ready(['BP-LEARNER-ONBOARD-001']), undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/students/onboard', ready(['BP-ENROLMENT-CREATE-001']), undefined, NOW)).toBe(false);
  });

  it('the people bindings never displace the earlier landing routes', () => {
    expect(grantHomeRoute(ready(['BP-INVITATION-ISSUE-001', 'BP-GRANT-REVOKE-001']), undefined, NOW)).toBe('/admin/role-grants');
    expect(grantHomeRoute(ready(['BP-LEARNER-ONBOARD-001', 'BP-LEARNER-ONBOARD-BATCH-001']), undefined, NOW)).toBe(
      '/students/roster-batch',
    );
    expect(grantHomeRoute(ready(['BP-INVITATION-ISSUE-001']), undefined, NOW)).toBe('/identity/invitations');
  });
});

describe('list A academic setup screens for a grant-only school administrator', () => {
  const CASES: Array<[string, string, string]> = [
    ['/academic/calendar-versions', 'BP-ACADEMIC-CALENDAR-001', 'BP-ACADEMIC-COHORT-001'],
    ['/settings/locale-policy/level-structures', 'BP-ACADEMIC-LEVEL-001', 'BP-ACADEMIC-SUBJECT-001'],
    ['/settings/locale-policy/subjects', 'BP-ACADEMIC-SUBJECT-001', 'BP-ACADEMIC-LEVEL-001'],
    ['/academic/cohort-versions', 'BP-ACADEMIC-COHORT-001', 'BP-ACADEMIC-ASSIGNMENT-001'],
    ['/academic/staff-assignments', 'BP-ACADEMIC-ASSIGNMENT-001', 'BP-ACADEMIC-CALENDAR-001'],
  ];

  it('BP-ACADEMIC-CALENDAR-001 / -LEVEL-001 / -SUBJECT-001 / -COHORT-001 / -ASSIGNMENT-001: each screen opens only when its own operation is admitted', () => {
    for (const [route, operation, other] of CASES) {
      expect(routeAdmittedByGrant(route, ready([operation]), undefined, NOW)).toBe(true);
      expect(routeAdmittedByGrant(route, ready([other]), undefined, NOW)).toBe(false);
    }
    // The bindings open neither the /academic tree nor the locale-policy settings root.
    const all = ready(CASES.map(([, operation]) => operation));
    expect(routeAdmittedByGrant('/academic', all, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/academic/calendar', all, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/settings/locale-policy', all, undefined, NOW)).toBe(false);
    expect(routeAdmittedByGrant('/settings/locale-policy/privacy-rights', all, undefined, NOW)).toBe(false);
  });

  it('an academic setup grant never displaces the earlier landing routes', () => {
    expect(grantHomeRoute(ready(['BP-ACADEMIC-CALENDAR-001']), undefined, NOW)).toBe('/academic/calendar-versions');
    expect(
      grantHomeRoute(ready(['BP-ACADEMIC-CALENDAR-001', 'BP-GRANT-REVOKE-001']), undefined, NOW),
    ).toBe('/admin/role-grants');
    expect(
      grantHomeRoute(ready(['BP-ACADEMIC-ASSIGNMENT-001', 'BP-ATTENDANCE-POLICY-001']), undefined, NOW),
    ).toBe('/attendance/policy');
  });
});
