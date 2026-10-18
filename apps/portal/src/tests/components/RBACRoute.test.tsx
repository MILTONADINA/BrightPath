/**
 * INV-SEC-003 — a guard MUST have preservation tests.
 *
 * RBACRoute is the portal's route-level RBAC guard: `createRBACRoute`
 * (routes/route-helpers) wraps every teacher / nurse / university / shared page
 * in it. Its only test used to render `<RBACRoute path={undefined as any} />`
 * with NO children and assert `expect(container).toBeTruthy()` — RTL's
 * container is the wrapper div, truthy whether the guard admits, denies, or
 * renders nothing at all. Flipping the verdict line to `if (true)` (deny
 * everyone, on every route, for every role) left that test green.
 *
 * These tests pin the verdict in BOTH directions:
 *  - the ADMIT path (the preservation half the clause is about): an authorised
 *    user sees the page, and no Access Denied panel;
 *  - the DENY path: an unauthorised user sees Access Denied, does NOT see the
 *    page, is logged, and is redirected home;
 *  - and the two pre-verdict gates (still loading, not signed in).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const authState = {
  current: {
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'teacher' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' } as { id: string } | null,
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  },
};

const capabilityState = {
  canAccessRoute: (_path: string) => true,
  isCapabilityLoading: false,
};

const navigateSpy = vi.fn();
const logUnauthorizedAccess = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => authState.current }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateSpy,
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/teacher/classes', search: '', hash: '', state: null, key: 'default' }),
    Navigate: ({ to }: { to: string }) => <div data-testid="navigate">{to}</div>,
  };
});

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    getHomeRoute: () => '/dashboard',
    canAccessRoute: (path: string) => capabilityState.canAccessRoute(path),
    isCapabilityLoading: capabilityState.isCapabilityLoading,
    canUseFeature: async () => true,
    canPerformAction: () => true,
    capabilities: { routes: [], features: [], actions: [] },
  }),
}));

vi.mock('@/lib/auth/securityAuditLogger', () => ({
  logUnauthorizedAccess: (...args: unknown[]) => logUnauthorizedAccess(...args),
}));

vi.mock('sonner', () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn(), warning: vi.fn() } }));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: (props: { text?: string }) => <div data-testid="LoadingSpinner">{props.text ?? 'LoadingSpinner'}</div>
}));

import { RBACRoute } from '@/components/RBACRoute';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const PROTECTED = <div data-testid="protected-page">Class register</div>;

describe('RBACRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.current = {
      profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
      roles: [{ role: 'teacher' }],
      hasRole: () => true,
      isLoading: false,
      user: { id: 'u1' },
      tenantId: 't1',
      getCurrentTenantId: () => 't1',
    };
    capabilityState.canAccessRoute = () => true;
    capabilityState.isCapabilityLoading = false;
  });

  // --- PRESERVATION: the guard must still admit the legitimate path ---------
  it('renders the protected page for a user whose capabilities allow the route', () => {
    const { getByTestId, queryByText } = wrap(
      <RBACRoute path="/teacher/classes">{PROTECTED}</RBACRoute>
    );

    expect(getByTestId('protected-page').textContent).toBe('Class register');
    expect(queryByText('Access Denied')).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(logUnauthorizedAccess).not.toHaveBeenCalled();
  });

  it('asks the capability layer about the exact route it is guarding', () => {
    const asked: string[] = [];
    capabilityState.canAccessRoute = (path: string) => {
      asked.push(path);
      return true;
    };

    wrap(<RBACRoute path="/teacher/attendance">{PROTECTED}</RBACRoute>);

    expect(asked).toContain('/teacher/attendance');
  });

  // --- DENIAL: the guard must still refuse the unauthorised path ------------
  it('blocks the page and shows Access Denied when the route is not permitted', async () => {
    capabilityState.canAccessRoute = () => false;

    const { queryByTestId, getByText } = wrap(
      <RBACRoute path="/platform-admin/tenants">{PROTECTED}</RBACRoute>
    );

    expect(getByText('Access Denied')).toBeTruthy();
    expect(queryByTestId('protected-page')).toBeNull();
    await waitFor(() =>
      expect(logUnauthorizedAccess).toHaveBeenCalledWith('u1', '/platform-admin/tenants', 'access')
    );
    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/dashboard', { replace: true }));
  });

  // --- PRE-VERDICT GATES ----------------------------------------------------
  it('shows the permission check instead of the page while capabilities load', () => {
    capabilityState.isCapabilityLoading = true;
    capabilityState.canAccessRoute = () => true;

    const { getByTestId, queryByTestId } = wrap(
      <RBACRoute path="/teacher/classes">{PROTECTED}</RBACRoute>
    );

    expect(getByTestId('LoadingSpinner').textContent).toBe('Checking permissions...');
    expect(queryByTestId('protected-page')).toBeNull();
  });

  it('sends a signed-out visitor to /auth rather than to the page', () => {
    authState.current = { ...authState.current, user: null };

    const { getByTestId, queryByTestId } = wrap(
      <RBACRoute path="/teacher/classes">{PROTECTED}</RBACRoute>
    );

    expect(getByTestId('navigate').textContent).toBe('/auth');
    expect(queryByTestId('protected-page')).toBeNull();
  });
});
