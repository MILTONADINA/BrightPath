/**
 * BP-UX-WORKFLOW-SURFACE-001 (feature 41, US-41.5): an admitted list A portal
 * workflow appears on its own route for a grant-only principal, and only when
 * the live projection admits its bound operation.
 */
import { describe, expect, it } from 'vitest';
import type { CapabilityProjection } from './capabilityProjection.types';
import { grantHomeRoute, routeAdmittedByGrant } from './grantRouting';

const NOW = 1_800_000_000_000;
const ready = (ids: string[]): CapabilityProjection => ({
  status: 'ready',
  admitted: new Set(ids),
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
    // Binding the roster page never opens the student list above it.
    expect(routeAdmittedByGrant('/students', ready(['BP-LEARNER-ONBOARD-BATCH-001']), undefined, NOW)).toBe(false);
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
