/**
 * Which admin screens each school-administrator principal can reach (the facts the
 * multi-role-dashboard and student-enrollment journeys rely on).
 *
 * The seeded administrator holds the `admin` role label (synthetic-seed.sql step 9), so the
 * role route table admits the admin screens. The invited step-up administrator (the runner's
 * E2E_ADMIN_*) holds only a `school_administrator` grant; its screens are the grant route table
 * (roles-admin.ts ADMIN_ROLES.school_administrator) and its home is the first bound admitted route
 * (grantRouting.ts grantHomeRoute), /admin/role-grants (feature 21 FR-019, OWNER-GRANT-001 Option A).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCapabilities } from '@/hooks/useCapabilities';
import * as AuthContext from '@/contexts/AuthContext';
import { grantHomeRoute, routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { makeAuthContext } from '@/tests/hooks/authContextMock';
import { normalizeRoles } from '@/contexts/auth-utils';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { emittable } from '@/tests/support/capability-stand-in';

const fetchHodCapabilities = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities }));

vi.mock('@/contexts/AuthContext');
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    hasFeature: vi.fn(() => true),
    isLoading: false,
    entitlements: [],
  }),
}));

/** `labels` are role labels as the roles endpoint returns them; the app's own normaliser types them. */
function renderFor(labels: string[]) {
  const roles = normalizeRoles(labels.map((role) => ({ role })));
  vi.spyOn(AuthContext, 'useAuth').mockReturnValue(
    makeAuthContext({
      user: { id: 'u1' },
      profile: { tenant_id: 't1' },
      roles,
      hasRole: (role: string) => labels.includes(role),
      hasAnyRole: (wanted: string[]) => labels.some((held) => wanted.includes(held)),
    }),
  );

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useCapabilities(), {
    wrapper: ({ children }) => React.createElement(QueryClientProvider, { client }, children),
  });
}

const NOW = 1_800_000_000_000;
const ready = (ids: string[]): CapabilityProjection => ({
  status: 'ready',
  admitted: emittable(ids),
  fetchedAtMs: NOW,
});

const ADMIN_SCREENS = [
  '/admin/dashboard',
  '/admin/enrollments',
  '/admin/enrollment',
  '/admin/student-import',
];

beforeEach(() => {
  vi.clearAllMocks();
  fetchHodCapabilities.mockResolvedValue({ verifyGrades: false, departmentIds: [] });
});

describe('admin screens for the seeded role-holding administrator (label admin)', () => {
  it.each(ADMIN_SCREENS)('reaches %s', (route) => {
    const { result } = renderFor(['admin']);
    expect(result.current.canAccessRoute(route)).toBe(true);
  });
});

describe('admin screens for the grant-only school administrator (label school_administrator)', () => {
  it.each(ADMIN_SCREENS)('does not reach %s by its label', (route) => {
    const { result } = renderFor(['school_administrator']);
    expect(result.current.canAccessRoute(route)).toBe(false);
  });

  it('holds no role label the app keeps: every screen it reaches comes from its grant, not a label', () => {
    // The roles endpoint may name the grant; the app's normaliser keeps only role labels, so this
    // principal is grant-only and even its own grant screen is not admitted by a label.
    expect(normalizeRoles([{ role: 'school_administrator' }])).toEqual([]);
    const { result } = renderFor(['school_administrator']);
    expect(result.current.canAccessRoute('/admin/role-grants')).toBe(false);
  });

  it('lands on /admin/role-grants when its live grant admits the grant screen', () => {
    const projection = ready(['BP-GRANT-REVOKE-001', 'BP-INVITATION-ISSUE-001']);
    expect(grantHomeRoute(projection, undefined, NOW)).toBe('/admin/role-grants');
    for (const route of ADMIN_SCREENS) {
      expect(routeAdmittedByGrant(route, projection, undefined, NOW)).toBe(false);
    }
  });
});
