/**
 * INV-AUTHZ-034 — RBACRoute under profile-driven navigation.
 *
 * Inside the shell, a route the release does not admit is rendered in place:
 * the page is not mounted, no role violation is logged, no toast is shown and
 * the user is not redirected. A route the release admits is judged by the role
 * check exactly as before.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, configure } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { RouteRelease } from '@/hooks/useReleaseAdmission';

// A real lazy chunk, the navigation graph and a loaded CI worker can each take
// longer than Testing Library's one-second default to settle.
configure({ asyncUtilTimeout: 5000 });

const state = vi.hoisted(() => ({
  release: { kind: 'inactive' } as RouteRelease,
  canAccessRoute: vi.fn((_path: string) => true),
  navigate: vi.fn(),
  logUnauthorizedAccess: vi.fn(),
  toastInfo: vi.fn(),
  auth: {
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
  },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => state.auth }));
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    getHomeRoute: () => '/dashboard',
    canAccessRoute: state.canAccessRoute,
    isCapabilityLoading: false,
  }),
}));
vi.mock('@/hooks/useReleaseAdmission', () => ({ useRouteRelease: () => state.release }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => state.navigate, Navigate: () => null };
});
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: state.logUnauthorizedAccess }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { info: state.toastInfo, error: vi.fn() } }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="spinner" /> }));
vi.mock('@/components/release/ReleaseRouteState', () => ({
  default: ({ release, withLayout }: { release: RouteRelease; withLayout?: boolean }) => (
    <div
      data-testid="release-state"
      data-kind={release.kind}
      data-with-layout={String(withLayout)}
    />
  ),
}));

import { RBACRoute } from '@/components/RBACRoute';

const PAGE = <div data-testid="page" />;
const renderGuard = (path = '/admin/audit-logs') =>
  render(
    <MemoryRouter>
      <RBACRoute path={path}>{PAGE}</RBACRoute>
    </MemoryRouter>,
  );

describe('RBACRoute with profile-driven navigation', () => {
  beforeEach(() => {
    state.release = { kind: 'inactive' };
    state.canAccessRoute.mockReset().mockReturnValue(true);
    state.navigate.mockReset();
    state.logUnauthorizedAccess.mockReset();
    state.toastInfo.mockReset();
  });

  it('renders the page when the release is inactive or admits the route', () => {
    for (const release of [{ kind: 'inactive' }, { kind: 'allowed' }] as RouteRelease[]) {
      state.release = release;
      const { unmount } = renderGuard();
      expect(screen.getByTestId('page')).toBeInTheDocument();
      expect(screen.queryByTestId('release-state')).toBeNull();
      unmount();
    }
  });

  it.each<RouteRelease>([
    { kind: 'denied', reason: 'NOT_ADMITTED' },
    { kind: 'denied', reason: 'NOTHING_AVAILABLE' },
    { kind: 'error', retry: () => undefined },
  ])('renders the release state in place, inside the shell, for %j', async (release) => {
    state.release = release;
    state.canAccessRoute.mockReturnValue(false); // the combined predicate also says no
    renderGuard();
    const blocked = await screen.findByTestId('release-state');
    expect(blocked).toHaveAttribute('data-kind', release.kind);
    expect(blocked).toHaveAttribute('data-with-layout', 'false');
    expect(screen.queryByTestId('page')).toBeNull();
    expect(screen.queryByText('Access Denied')).toBeNull();

    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(state.navigate).not.toHaveBeenCalled();
    expect(state.logUnauthorizedAccess).not.toHaveBeenCalled();
    expect(state.toastInfo).not.toHaveBeenCalled();
  });

  it('still shows Access Denied and redirects when the release admits the route but the role does not', async () => {
    state.release = { kind: 'allowed' };
    state.canAccessRoute.mockReturnValue(false);
    renderGuard('/platform-admin/tenants');
    expect(screen.getByText('Access Denied')).toBeInTheDocument();
    expect(screen.queryByTestId('page')).toBeNull();
    expect(screen.queryByTestId('release-state')).toBeNull();
    await waitFor(() => expect(state.navigate).toHaveBeenCalledWith('/dashboard', { replace: true }));
    expect(state.logUnauthorizedAccess).toHaveBeenCalledWith('u1', '/platform-admin/tenants', 'access');
  });
});
