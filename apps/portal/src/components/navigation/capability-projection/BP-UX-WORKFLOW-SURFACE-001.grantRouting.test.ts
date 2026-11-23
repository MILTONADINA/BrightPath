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
