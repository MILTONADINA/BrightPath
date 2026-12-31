/**
 * Feature 41 FR-010.a: the pages about one tenant are reached from the tenant
 * the operator has just set up. The real provisioning page, route guards,
 * capability hook and projection store; only the signed-in operator, the page
 * shell and the transport are stubbed, and the transport answers only ids the
 * server can emit.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'operator-1' }, profile: { id: 'operator-1', tenant_id: null }, roles: [], isLoading: false,
    hasRole: () => false, hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(), shouldRedirect: false, redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import ProvisioningStatusPage from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPage';
import PlatformTenantLifecyclePage from '@/pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage';
import { emittable, stagingFor } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

const PROVISIONING = '/platform-admin/tenants/provisioning';
const TENANT = '5e1f0001-0000-4000-8000-000000000001';
const PROVISION = 'BP-TENANT-PROVISION-001';
const ACTIVATE = 'BP-SAAS-ACTIVATE-001';
const RESTRICT = 'BP-TENANT-RESTRICT-001';
const LIFECYCLE_LINK = 'Subscription and lifecycle';
const RESTRICTION_LINK = 'Restrict or restore';

function serves(grants: string[]) {
  const ids = emittable(grants);
  expect([...ids].sort()).toEqual([...grants].sort());
  state.get.mockImplementation(async (url: string) => {
    if (url !== '/me/capabilities') throw new Error(`unexpected ${url}`);
    return {
      data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...ids].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      },
    };
  });
  state.post.mockImplementation(async (url: string) => {
    if (url !== '/platform/tenants/provision') throw new Error(`unexpected ${url}`);
    return {
      data: {
        tenant_id: TENANT, organization_ids: [], state: 'COMMITTED', recovery_hint: null,
        owner_state: 'INVITED_NOT_ACCEPTED', owner_invitation_expires_at: '2026-12-04T02:01:03.322Z',
      },
    };
  });
}

async function provision() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[PROVISIONING]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path={PROVISIONING}
              element={<RBACRoute path={PROVISIONING}><ProvisioningStatusPage /></RBACRoute>} />
            {['lifecycle', 'restriction'].map((leaf) => (
              <Route key={leaf} path={`/platform-admin/tenants/:id/${leaf}`}
                element={<RBACRoute path={`/platform-admin/tenants/${TENANT}/${leaf}`}><p>{`page ${leaf}`}</p></RBACRoute>} />
            ))}
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.change(await screen.findByLabelText(/Owner work email/), { target: { value: 'synthetic.owner@example.org' } });
  fireEvent.change(screen.getByLabelText(/Country code/), { target: { value: 'KE' } });
  fireEvent.change(screen.getByLabelText(/Institution type/), { target: { value: 'secondary_school' } });
  fireEvent.change(screen.getByLabelText(/School name/), { target: { value: 'Synthetic school' } });
  fireEvent.click(screen.getByLabelText(/accepted the legal terms/));
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
  expect(await screen.findByText(`Tenant: ${TENANT}`)).toBeInTheDocument();
}

const link = (name: string) => screen.queryByRole('link', { name });

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.get.mockReset();
  state.post.mockReset();
});

describe('FR-010.a the tenant just set up leads to its own pages', () => {
  it('offers a bootstrap operator on a non-restricted stack the lifecycle link and no restriction link', async () => {
    serves([...stagingFor('platform_operator')]);
    await provision();
    expect(await screen.findByRole('link', { name: LIFECYCLE_LINK })).toBeInTheDocument();
    expect(link(RESTRICTION_LINK)).not.toBeInTheDocument();
  });

  it.each([
    [LIFECYCLE_LINK, ACTIVATE, 'lifecycle'],
    // Only a release runtime publishes the restriction id to a grant-only operator today.
    [RESTRICTION_LINK, RESTRICT, 'restriction'],
  ])('a grant-only operator whose projection admits it follows "%s"', async (name, grant, leaf) => {
    serves([PROVISION, grant]);
    await provision();
    fireEvent.click(await screen.findByRole('link', { name }));
    expect(await screen.findByText(`page ${leaf}`)).toBeInTheDocument();
  });

  it('shows neither link to an operator who holds only provisioning', async () => {
    serves([PROVISION]);
    await provision();
    await waitFor(() => expect(state.get).toHaveBeenCalled());
    expect(link(LIFECYCLE_LINK)).not.toBeInTheDocument();
    expect(link(RESTRICTION_LINK)).not.toBeInTheDocument();
  });

  it('shows only the link its binding admits', async () => {
    serves([PROVISION, RESTRICT]);
    await provision();
    expect(await screen.findByRole('link', { name: RESTRICTION_LINK })).toBeInTheDocument();
    expect(link(LIFECYCLE_LINK)).not.toBeInTheDocument();
  });
});

/**
 * The lifecycle page's own way to the restriction screen. The tenant read is
 * stubbed as answered, as it will be once it admits the live grant; today it
 * admits a role label only and a grant-only operator gets no action panel.
 */
describe('FR-010.a the lifecycle page offers restriction only when its binding admits it', () => {
  function lifecycle(grants: string[]) {
    serves(grants);
    const projection = state.get.getMockImplementation() as (url: string) => Promise<unknown>;
    state.get.mockImplementation(async (url: string) => {
      if (url === `/platform/tenants/${TENANT}/activation-subject`) return { data: { id: TENANT, name: 'Synthetic school' } };
      // The timeline admits a role label only: it is refused and the page renders around it.
      if (url === `/platform/tenants/${TENANT}/lifecycle`) {
        throw Object.assign(new Error('403'), { response: { status: 403, data: {} } });
      }
      return projection(url);
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[`/platform-admin/tenants/${TENANT}/lifecycle`]}>
          <Routes>
            <Route path="/platform-admin/tenants/:id/lifecycle" element={<PlatformTenantLifecyclePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }
  const restriction = 'Restrict or lift restriction';

  it('offers a bootstrap operator on a non-restricted stack the actions and no restriction link', async () => {
    lifecycle([...stagingFor('platform_operator')]);
    expect(await screen.findByRole('button', { name: 'Activate terms' })).toBeInTheDocument();
    await waitFor(() => expect(state.get).toHaveBeenCalledWith('/me/capabilities', expect.anything()));
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.queryByRole('link', { name: restriction })).not.toBeInTheDocument();
  });

  it('offers it to an operator whose projection admits the restriction screen', async () => {
    lifecycle([...stagingFor('platform_operator'), RESTRICT].sort());
    expect(await screen.findByRole('link', { name: restriction })).toBeInTheDocument();
  });
});
