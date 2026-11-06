import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, useRoutes, type RouteObject } from 'react-router-dom';

const state = vi.hoisted(() => ({
  auth: {
    user: { id: 'u1' } as { id: string } | null,
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
    hasRole: vi.fn((_role: string) => false),
    hasAnyRole: vi.fn(() => true),
  },
  // Capability routes of these roles omit /profile and /subscription-required.
  canAccessRoute: vi.fn(() => false),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => state.auth }));
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    getHomeRoute: () => '/dashboard',
    canAccessRoute: state.canAccessRoute,
  }),
}));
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
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn() }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/routes/route-helpers', async (importActual) => ({
  ...(await importActual<typeof import('@/routes/route-helpers')>()),
  RoleBasedLayout: () => <Outlet />,
}));
vi.mock('@/pages/Profile', () => ({ default: () => <h1>My Profile</h1> }));
vi.mock('@/pages/SubscriptionRequired', () => ({ default: () => <h1>Subscription not active</h1> }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { sharedRoutes } from '@/routes/shared.routes';

const routes: RouteObject[] = [
  { path: '/auth', element: <h1>Sign in</h1> },
  { path: '/', element: <ProtectedRoute />, children: sharedRoutes },
];

function Harness() {
  return useRoutes(routes);
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Harness />
    </MemoryRouter>,
  );

describe('universal routes mounted under ProtectedRoute', () => {
  beforeEach(() => {
    state.auth.user = { id: 'u1' };
  });

  it.each(['teacher', 'parent'])('/profile resolves to Profile for role %s', async (role) => {
    state.auth.hasRole.mockImplementation((r: string) => r === role);
    renderAt('/profile');
    expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeTruthy();
    expect(state.canAccessRoute).not.toHaveBeenCalledWith('/profile');
  });

  it('/profile is not reachable unauthenticated', async () => {
    state.auth.user = null;
    renderAt('/profile');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'My Profile' })).toBeNull();
  });

  it('/subscription-required resolves for an authenticated role without a capability entry', async () => {
    renderAt('/subscription-required');
    expect(await screen.findByRole('heading', { name: 'Subscription not active' })).toBeTruthy();
  });
});
