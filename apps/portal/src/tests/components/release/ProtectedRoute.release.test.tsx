/**
 * INV-AUTHZ-034 — ProtectedRoute under profile-driven navigation.
 *
 * A route the active release does not admit renders "not available" (or a
 * retryable error when we could not check) and is NEVER a redirect or a
 * role-violation log entry; a route it admits is judged by the role check
 * exactly as before. The loading state waits instead of denying.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, configure } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { RouteRelease } from '@/hooks/useReleaseAdmission';

// The auth object must keep one identity across renders: ProtectedRoute's
// password-status effect depends on `user` and `profile`, so fresh objects on
// every call would restart that effect forever.
// A real lazy chunk, the navigation graph and a loaded CI worker can each take
// longer than Testing Library's one-second default to settle.
configure({ asyncUtilTimeout: 5000 });

const state = vi.hoisted(() => ({
  release: { kind: 'inactive' } as RouteRelease,
  canAccessRoute: vi.fn(() => true),
  logUnauthorizedAccess: vi.fn().mockResolvedValue(undefined),
  auth: {
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    hasAnyRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
  },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => state.auth }));
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ getHomeRoute: () => '/dashboard', canAccessRoute: state.canAccessRoute }),
}));
vi.mock('@/hooks/useReleaseAdmission', () => ({ useRouteRelease: () => state.release }));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false,
    shouldRedirect: false,
    redirectPath: null,
    error: null,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn().mockResolvedValue({ must_change_password: false }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: state.logUnauthorizedAccess }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/components/auth/EmailVerificationGate', () => ({ EmailVerificationGate: () => null }));
vi.mock('@/components/auth/SetupWizard', () => ({ SetupWizard: () => null }));
vi.mock('@/components/auth/ChangePasswordPrompt', () => ({ ChangePasswordPrompt: () => null }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => null }));
vi.mock('@/components/release/ReleaseRouteState', () => ({
  default: ({ release }: { release: RouteRelease }) => (
    <div
      data-testid="release-state"
      data-kind={release.kind}
      data-reason={release.kind === 'denied' ? release.reason : ''}
    />
  ),
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="*" element={<div data-testid="page" />} />
        </Route>
        <Route path="/" element={<div data-testid="redirected-to-root" />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute with profile-driven navigation', () => {
  beforeEach(() => {
    state.release = { kind: 'inactive' };
    state.canAccessRoute.mockReset().mockReturnValue(true);
    state.logUnauthorizedAccess.mockReset();
    state.logUnauthorizedAccess.mockResolvedValue(undefined);
  });

  it('shows the page when the release is inactive or admits the route', async () => {
    for (const release of [{ kind: 'inactive' }, { kind: 'allowed' }] as RouteRelease[]) {
      state.release = release;
      const { unmount } = renderAt('/admin/audit-logs');
      expect(await screen.findByTestId('page')).toBeInTheDocument();
      expect(screen.queryByTestId('release-state')).toBeNull();
      unmount();
    }
  });

  it('renders "not available" for a route the release does not admit, without redirecting', async () => {
    state.release = { kind: 'denied', reason: 'NOT_ADMITTED' };
    renderAt('/finance/invoices');
    const blocked = await screen.findByTestId('release-state');
    expect(blocked).toHaveAttribute('data-kind', 'denied');
    expect(blocked).toHaveAttribute('data-reason', 'NOT_ADMITTED');
    expect(screen.queryByTestId('page')).toBeNull();
    expect(screen.queryByTestId('redirected-to-root')).toBeNull();
  });

  it('renders "nothing available" for a refusal, again without redirecting', async () => {
    state.release = { kind: 'denied', reason: 'NOTHING_AVAILABLE' };
    renderAt('/admin/audit-logs');
    expect(await screen.findByTestId('release-state')).toHaveAttribute('data-reason', 'NOTHING_AVAILABLE');
    expect(screen.queryByTestId('page')).toBeNull();
  });

  it('renders a retryable error, not an empty release, when availability could not be checked', async () => {
    state.release = { kind: 'error', retry: vi.fn() };
    renderAt('/admin/audit-logs');
    expect(await screen.findByTestId('release-state')).toHaveAttribute('data-kind', 'error');
    expect(screen.queryByTestId('page')).toBeNull();
  });

  it.each(['/dashboard', '/teacher/home', '/admin/dashboard'])(
    'does not loop between home routes when the release denies the home route %s',
    async (home) => {
      state.release = { kind: 'denied', reason: 'NOT_ADMITTED' };
      state.canAccessRoute.mockReturnValue(false);
      renderAt(home);
      expect(await screen.findByTestId('release-state')).toHaveAttribute('data-reason', 'NOT_ADMITTED');
      // A bounce to the home route or to "/" would mount the page or the redirect target.
      expect(screen.queryByTestId('page')).toBeNull();
      expect(screen.queryByTestId('redirected-to-root')).toBeNull();
      expect(screen.getAllByTestId('release-state')).toHaveLength(1);
    },
  );

  it('is not a role violation: nothing is logged and the role check is not consulted', async () => {
    state.release = { kind: 'denied', reason: 'NOT_ADMITTED' };
    state.canAccessRoute.mockReturnValue(false);
    renderAt('/finance/invoices');
    await screen.findByTestId('release-state');
    expect(state.logUnauthorizedAccess).not.toHaveBeenCalled();
    expect(state.canAccessRoute).not.toHaveBeenCalled();
  });

  it('waits while availability loads instead of denying or showing the page', async () => {
    state.release = { kind: 'loading' };
    renderAt('/admin/audit-logs');
    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(screen.queryByTestId('page')).toBeNull();
    expect(screen.queryByTestId('release-state')).toBeNull();
  });

  it('still applies the role check to a route the release admits', async () => {
    state.release = { kind: 'allowed' };
    state.canAccessRoute.mockReturnValue(false);
    renderAt('/admin/audit-logs');
    expect(await screen.findByTestId('redirected-to-root')).toBeInTheDocument();
    expect(screen.queryByTestId('page')).toBeNull();
    expect(screen.queryByTestId('release-state')).toBeNull();
    expect(state.logUnauthorizedAccess).toHaveBeenCalledWith('u1', '/admin/audit-logs', 'route_access');
  });
});
