import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useCapabilities } from '@/hooks/useCapabilities/useCapabilities';
import { filterNavigation, unadmittedNavigationExposures } from '@/components/navigation/capability-projection/filterNavigation';
import { grantHomeRoute, routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { emittable } from '@/tests/support/capability-stand-in';

const auth = vi.hoisted(() => ({ role: 'teacher' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  roles: [{ role: auth.role }], hasRole: (role: string) => role === auth.role,
}) }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: undefined, isLoading: false }) }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: () => true }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'loading' }),
}));
const projection = { status: 'ready' as const, admitted: emittable(['BP-REPORT-VIEW-001']), fetchedAtMs: 100 };
const bindings = { '/students': 'BP-REPORT-VIEW-001', '/students/onboard': 'BP-REPORT-VIEW-001', '/future-screen': 'BP-REPORT-VIEW-001' };

describe('INV-SEC-300 labels and grants cannot widen enabled screens', () => {
  afterEach(() => { vi.unstubAllEnvs(); auth.role = 'teacher'; });

  it('intersects role-owned routes and home destinations with the screen list', () => {
    vi.stubEnv('MODE', 'production');
    const { result, rerender } = renderHook(() => useCapabilities());
    expect(result.current.canAccessRoute('/teacher/lms')).toBe(false);
    expect(result.current.canAccessRoute('/teacher/home/new-screen')).toBe(false);
    expect(result.current.canAccessRoute('/teacher/home')).toBe(true);
    auth.role = 'nurse';
    rerender();
    expect(result.current.getHomeRoute()).toBe('/dashboard');
  });

  it('refuses navigation for an unknown screen even with explicit or inherited admitted operations', () => {
    const items = [{ href: '/future-screen', operationId: 'BP-REPORT-VIEW-001' },
      { href: '/students/onboard', children: [{ href: '/future-screen', operationId: 'BP-REPORT-VIEW-001' }] }];
    expect(filterNavigation(items, projection, { nowMs: 100, mode: 'production', bindings }).items)
      .toEqual([{ href: '/students/onboard', children: [] }]);
    expect(unadmittedNavigationExposures(items, projection, { nowMs: 100, mode: 'production', bindings }))
      .toEqual(['/future-screen', '/future-screen']);
  });

  it('refuses grant-owned descendants and unlisted grant landing routes', () => {
    vi.stubEnv('MODE', 'production');
    expect(routeAdmittedByGrant('/students/new-screen', projection, bindings, 100)).toBe(false);
    expect(routeAdmittedByGrant('/students', projection, bindings, 100)).toBe(true);
    expect(grantHomeRoute(projection, { '/future-screen': 'BP-REPORT-VIEW-001' }, 100)).toBeNull();
  });
});
