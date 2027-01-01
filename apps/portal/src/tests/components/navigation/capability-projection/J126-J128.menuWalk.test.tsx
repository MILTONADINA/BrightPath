/**
 * Feature 24 J126, J127, J128: from the menu to each screen, as a person who
 * holds only what opens it. The real sidebar, route guards, routes, pages and
 * projection store; the signed-in user, the transport and the layout shells are
 * stubbed, and the transport answers only ids the server can emit.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const state = vi.hoisted(() => ({ tenant: null as string | null, get: vi.fn() }));
const ORG = '00000000-0000-4000-8000-000000000002';
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: state.tenant, school_id: null },
    roles: [],
    grantSchools: state.tenant ? [ORG] : [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentTenantId: () => state.tenant,
    getCurrentOrganizationId: () => (state.tenant ? ORG : null),
    refreshUserData: async () => undefined,
  }),
}));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));

import { AppSidebar } from '@/components/layout/AppSidebar';
import { localePolicyRoutes } from '@/routes/locale-policy.routes';
import { platformRoutes } from '@/routes/platform.routes';
import { NAMED_ONLY_CAPABILITY_IDS, emittable, stagingFor } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

function serves(grants: string[]) {
  const ids = [...new Set([...emittable(grants), ...grants.filter((id) => NAMED_ONLY_CAPABILITY_IDS.has(id))])];
  state.get.mockImplementation(async (url: string) =>
    url === '/me/capabilities'
      ? {
          data: {
            release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
            items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
            meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
          },
        }
      : { data: { data: [], meta: { complete: true, nextCursor: null }, next_cursor: null } },
  );
}

function Pages() {
  return useRoutes([...platformRoutes, ...localePolicyRoutes, { path: '*', element: <p>start</p> }]);
}
const open = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/start']}>
        <AppSidebar />
        <Pages />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const follow = async (name: string) =>
  userEvent.setup().click(await screen.findByRole('link', { name }, { timeout: 5000 }));
const arrived = (name: string) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: 5000 });

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.get.mockReset();
});

describe('from the menu to the screen', () => {
  it.each([
    ['Institution schema variants', 'Institution schema variants'],
    ['Jurisdiction profiles', 'Jurisdiction profiles'],
  ])('a platform operator grant alone reaches %s', async (link, heading) => {
    state.tenant = null;
    serves([...stagingFor('platform_operator')]);
    open();
    await follow('Tenant Provisioning');
    await follow(link);
    expect(await arrived(heading)).toBeInTheDocument();
  });

  it('a person the school named for legal holds reaches Legal holds', async () => {
    state.tenant = '00000000-0000-4000-8000-000000000001';
    serves(['privacy.legal_hold.list']);
    open();
    await follow('Legal holds');
    expect(await arrived('Legal holds')).toBeInTheDocument();
  });

  it('a person with no nomination is offered no Legal holds entry', async () => {
    state.tenant = '00000000-0000-4000-8000-000000000001';
    serves(['BP-ACADEMIC-COHORT-001']);
    open();
    await screen.findByRole('link', { name: 'Classes and Cohorts' }, { timeout: 5000 });
    expect(screen.queryByRole('link', { name: 'Legal holds' })).not.toBeInTheDocument();
  });
});
