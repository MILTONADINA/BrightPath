/**
 * Feature 24 SV-AC4/SV-AC5, feature 41 FR-010.a: the way in to the two schema
 * variant screens. The real route guard, sidebar, capability hook and
 * projection store; the signed-in user, the transport and the
 * page shell are stubbed, and the transport answers only ids the server can emit.
 */
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const state = vi.hoisted(() => ({ tenant: null as string | null, get: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: state.tenant, school_id: null },
    roles: [],
    grantSchools: state.tenant ? ['00000000-0000-4000-8000-000000000002'] : [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentTenantId: () => state.tenant,
    refreshUserData: async () => undefined,
  }),
}));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));

import { AppSidebar } from '@/components/layout/AppSidebar';
import ProvisioningStatusPage from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPage';
import { emittable, stagingFor } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

const SCHOOL_ENTRY = 'School schema variants';
const OPERATOR_LINK = 'Institution schema variants';

/**
 * The named school capability is answered by the server for its stored holder
 * (staging-release-catalogue.adapter.ts publishes SCHOOL_CAPABILITIES), but the
 * generated stand-in list does not read that catalogue, so it is named here.
 */
const NAMED = 'academic.level.read';

function serves(grants: string[]) {
  const ids = new Set([...emittable(grants), ...grants.filter((id) => id === NAMED)]);
  // A grant the server cannot emit would make a test pass for nobody.
  expect([...ids].sort()).toEqual([...grants].sort());
  state.get.mockImplementation(async (url: string) =>
    url === '/me/capabilities'
      ? {
          data: {
            release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
            items: [...ids].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
            meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
          },
        }
      : { data: { data: [], items: [], next_cursor: null } },
  );
}

const open = (ui: JSX.Element) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.tenant = '00000000-0000-4000-8000-000000000001';
  state.get.mockReset();
});

describe('the school list entry', () => {
  it('is shown to a person who holds the level read grant, under its own group', async () => {
    serves([NAMED]);
    open(<AppSidebar />);
    expect(await screen.findByRole('link', { name: SCHOOL_ENTRY })).toHaveAttribute(
      'href', '/settings/locale-policy/schema-variants',
    );
  });

  it('is absent without that grant', async () => {
    serves(['BP-ACADEMIC-COHORT-001']);
    open(<AppSidebar />);
    await screen.findByRole('link', { name: 'Classes and Cohorts' });
    expect(screen.queryByRole('link', { name: SCHOOL_ENTRY })).not.toBeInTheDocument();
  });
});

describe('the operator link on the provisioning screen', () => {
  it('is shown to a bootstrap operator', async () => {
    state.tenant = null;
    serves([...stagingFor('platform_operator')]);
    open(<ProvisioningStatusPage />);
    expect(await screen.findByRole('link', { name: OPERATOR_LINK })).toHaveAttribute(
      'href', '/platform-admin/tenants/provisioning/schema-variants',
    );
  });

  it('is absent without the provisioning grant', async () => {
    serves([NAMED]);
    open(<ProvisioningStatusPage />);
    await screen.findByRole('heading', { level: 1, name: 'Provisioning status' });
    expect(screen.queryByRole('link', { name: OPERATOR_LINK })).not.toBeInTheDocument();
  });
});
