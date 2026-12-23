/**
 * OWNER-GRANT-001 Option A (CTO probe, local staging): an administrator who
 * arrives the real way (invitation -> setup -> acceptance) holds authority
 * only as a live access_grants school grant. GET /auth/roles reads legacy
 * user_roles only and returns [] for them, so the portal used to send them to
 * /setup-required "Role Assignment Pending".
 *
 * The landing and route gating now use the capability projection
 * (GET /me/capabilities) the sidebar already uses; a role label is never
 * inferred. These tests pin:
 *  - grant-only principal -> lands on the grant home route (/admin/role-grants,
 *    bound to BP-GRANT-REVOKE-001), never /setup-required;
 *  - neither roles nor grants -> the existing setup-required diagnosis;
 *  - SetupRequired never calls a grant holder "role pending".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { untrustedReadView } from '@/components/navigation/capability-projection/capabilityProjectionClient';
import { grantHomeRoute } from '@/components/navigation/capability-projection/grantRouting';

const state = vi.hoisted(() => ({
  projection: { status: 'loading' } as CapabilityProjection,
  fetchFlags: [] as boolean[],
  navigate: vi.fn(),
}));

const ready = (ids: string[]): CapabilityProjection => ({
  status: 'ready',
  admitted: new Set(ids),
  fetchedAtMs: Date.now(),
});

// The live first-school school_administrator grant (first-school-role.catalogue.ts).
const SCHOOL_ADMIN_GRANT = ready([
  'BP-SESSION-REVOKE-001',
  'BP-INVITATION-ISSUE-001',
  'BP-GRANT-ISSUE-001',
  'BP-GRANT-REVOKE-001',
  'BP-LEARNER-ONBOARD-BATCH-001',
  'BP-AUDIT-SEARCH-001',
]);
// A live teacher grant: both operations have a bound portal screen.
const TEACHER_GRANT = ready(['BP-ATTENDANCE-SESSION-001', 'BP-GRADE-DRAFT-001']);
// Live teacher grant operations that have no bound portal screen (session opening
// and grade drafting are bound since the teacher screens landed).
const CAPTURE_SUBMIT_GRANT = ready(['BP-ATTENDANCE-CAPTURE-001', 'BP-GRADE-SUBMIT-001']);
// A live grant whose operation no portal screen is bound to.
const UNBOUND_GRANT = ready(['BP-SESSION-REVOKE-001']);
const NO_GRANTS = ready([]);

const grantOnlyAuth = {
  user: { id: 'u1', email: 'admin@school.test' },
  hasRole: (_r: string) => false,
  hasAnyRole: () => false,
  isLoading: false,
  roles: [] as Array<{ role: string }>,
  profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
  signOut: vi.fn(),
  refreshUserData: vi.fn(),
};

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => grantOnlyAuth }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: (fetch = true) => {
    state.fetchFlags.push(fetch);
    return state.projection;
  },
}));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => state.navigate, useLocation: () => ({ pathname: '/auth', state: null }) };
});
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/web-session/mfa-requirement', () => ({ isMfaRequired: () => false }));
vi.mock('@/lib/api/settings', () => ({ fetchIncompleteOnboardingState: vi.fn(async () => null) }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true }) }));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: vi.fn(async () => ({ verifyGrades: false })) }));

import { useAuthRedirect } from '@/hooks/useAuthRedirect';
import { useCapabilities } from '@/hooks/useCapabilities';
import SetupRequired from '@/pages/SetupRequired';

function withQuery({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>;
}

beforeEach(() => {
  state.navigate.mockReset();
  state.fetchFlags.length = 0;
  state.projection = { status: 'loading' };
});

describe('post-login landing (useAuthRedirect)', () => {
  it('a grant-only principal lands on the grant home route, not /setup-required', async () => {
    state.projection = SCHOOL_ADMIN_GRANT;
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(state.navigate).toHaveBeenCalledWith('/admin/role-grants', { replace: true });
    });
    expect(state.navigate).not.toHaveBeenCalledWith('/setup-required', expect.anything());
    // The projection is fetched for a principal with no legacy role.
    expect(state.fetchFlags).toContain(true);
  });

  it('no roles and no grants still opens the setup-required diagnosis', async () => {
    state.projection = NO_GRANTS;
    renderHook(() => useAuthRedirect());
    await waitFor(() => {
      expect(state.navigate).toHaveBeenCalledWith('/setup-required', { replace: true });
    });
  });

  it('does not route while the projection is still loading', async () => {
    renderHook(() => useAuthRedirect());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(state.navigate).not.toHaveBeenCalled();
  });
});

describe('route gating (useCapabilities)', () => {
  it('admits the bound route of a granted operation and makes it the home route', () => {
    state.projection = SCHOOL_ADMIN_GRANT;
    const { result } = renderHook(() => useCapabilities(), { wrapper: withQuery });
    expect(result.current.canAccessRoute('/admin/role-grants')).toBe(true);
    expect(result.current.getHomeRoute()).toBe('/admin/role-grants');
    // A grant never widens into the legacy admin role's routes.
    expect(result.current.canAccessRoute('/admin/dashboard')).toBe(false);
    expect(result.current.canAccessRoute('/admin/users-roles')).toBe(false);
    expect(result.current.isCapabilityLoading).toBe(false);
  });

  it('admits nothing and holds the verdict while the projection loads', () => {
    const { result } = renderHook(() => useCapabilities(), { wrapper: withQuery });
    expect(result.current.canAccessRoute('/admin/role-grants')).toBe(false);
    expect(result.current.isCapabilityLoading).toBe(true);
  });

  it('no roles and no grants: no grant route, the generic home', () => {
    state.projection = NO_GRANTS;
    const { result } = renderHook(() => useCapabilities(), { wrapper: withQuery });
    expect(result.current.canAccessRoute('/admin/role-grants')).toBe(false);
    expect(result.current.getHomeRoute()).toBe('/dashboard');
  });
});

describe('SetupRequired diagnosis', () => {
  const renderPage = () => render(<SetupRequired />, { wrapper: withQuery });

  it('sends a grant-only principal to the grant home and never says "role pending"', async () => {
    state.projection = SCHOOL_ADMIN_GRANT;
    renderPage();
    await waitFor(() => {
      expect(state.navigate).toHaveBeenCalledWith('/admin/role-grants', { replace: true });
    });
    expect(screen.queryByText('Role Assignment Pending')).toBeNull();
  });

  it('sends a grant-only teacher to their first bound screen', async () => {
    state.projection = TEACHER_GRANT;
    renderPage();
    await waitFor(() => {
      expect(state.navigate).toHaveBeenCalledWith('/teacher/attendance/configured', { replace: true });
    });
    expect(screen.queryByText('Role Assignment Pending')).toBeNull();
  });

  it('capture and grade-submit grants have no bound screen and are explained', async () => {
    state.projection = CAPTURE_SUBMIT_GRANT;
    // The premise of this case: a later binding for these operations must fail here by name.
    expect(grantHomeRoute(CAPTURE_SUBMIT_GRANT)).toBeNull();
    renderPage();
    expect(await screen.findByText('No Portal Screen for Your Access Yet')).toBeTruthy();
    expect(screen.queryByText('Role Assignment Pending')).toBeNull();
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it('grants with no bound screen are explained, not called "role pending"', async () => {
    state.projection = UNBOUND_GRANT;
    // The premise of this case: a later binding for these operations must fail here by name.
    expect(grantHomeRoute(UNBOUND_GRANT)).toBeNull();
    renderPage();
    expect(await screen.findByText('No Portal Screen for Your Access Yet')).toBeTruthy();
    expect(screen.queryByText('Role Assignment Pending')).toBeNull();
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it('an unreadable projection is retryable, not "role pending"', async () => {
    state.projection = { status: 'unavailable', failure: 'load_failed', view: untrustedReadView(), atMs: Date.now() };
    renderPage();
    expect(await screen.findByText('Taking Longer Than Expected')).toBeTruthy();
    expect(screen.queryByText('Role Assignment Pending')).toBeNull();
  });

  it('no roles and no grants keeps the existing setup-required diagnosis', async () => {
    state.projection = NO_GRANTS;
    renderPage();
    expect(await screen.findByText('Role Assignment Pending')).toBeTruthy();
    expect(state.navigate).not.toHaveBeenCalled();
  });
});
