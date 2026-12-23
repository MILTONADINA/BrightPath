/**
 * INV-AUTHZ-343: a platform operator has no tenant and, from the CLI bootstrap,
 * no role label. The real root guard, route guard, capability hook and
 * projection store; only the signed-in user and the transport are stubbed.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  roles: [] as { role: string }[],
  onboardingRedirect: null as string | null,
  get: vi.fn(),
}));
const auth = vi.hoisted(() => ({
  user: { id: 'operator-1' },
  profile: { id: 'operator-1', tenant_id: null as string | null },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    ...auth, roles: state.roles, isLoading: false,
    hasRole: (role: string) => state.roles.some((held) => held.role === role),
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(),
    shouldRedirect: state.onboardingRedirect !== null, redirectPath: state.onboardingRedirect,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { __resetProjectionStoreForTests } from './capabilityProjectionStore';

const SIGNALS = '/platform-admin/signals';

const projection = (ids: string[]) => ({
  data: {
    release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
    items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
    meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
  },
});
function admits(ids: string[]) {
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') return projection(ids);
    throw new Error(`unexpected ${url}`);
  });
}

function open(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path={path} element={<RBACRoute path={path}><p>operator page</p></RBACRoute>} />
          </Route>
          <Route path="/setup-required" element={<p>setup required</p>} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.roles = [];
  state.onboardingRedirect = null;
  state.get.mockReset();
});

describe('INV-AUTHZ-343 a tenant-less operator passes the root guard by grant', () => {
  it('opens an operator page its live grant admits, with no role label', async () => {
    admits(['BP-OPS-SIGNAL-001']);
    open(SIGNALS);
    expect(await screen.findByText('operator page')).toBeInTheDocument();
    expect(screen.queryByText('setup required')).not.toBeInTheDocument();
  });

  it('is not sent to onboarding from that page', async () => {
    state.onboardingRedirect = '/onboarding/school-admin';
    admits(['BP-OPS-SIGNAL-001']);
    open(SIGNALS);
    expect(await screen.findByText('operator page')).toBeInTheDocument();
  });

  it.each([
    ['an empty projection', () => admits([])],
    ['a failed projection read', () => state.get.mockRejectedValue(new Error('down'))],
    ['a projection that admits only another page', () => admits(['BP-TENANT-PROVISION-001'])],
  ])('still goes to setup with %s', async (_name, arrange) => {
    arrange();
    open(SIGNALS);
    expect(await screen.findByText('setup required')).toBeInTheDocument();
    expect(screen.queryByText('operator page')).not.toBeInTheDocument();
  });

  it('decides nothing while the projection is being read', async () => {
    state.get.mockReturnValue(new Promise(() => undefined));
    open(SIGNALS);
    await waitFor(() => expect(state.get).toHaveBeenCalled());
    expect(screen.queryByText('operator page')).not.toBeInTheDocument();
    expect(screen.queryByText('setup required')).not.toBeInTheDocument();
  });

  it('does not pass a school page its grant also admits', async () => {
    admits(['BP-GRANT-REVOKE-001']);
    open('/admin/role-grants');
    expect(await screen.findByText('setup required')).toBeInTheDocument();
  });
});
