/**
 * Feature 41 FR-010.a for feature 58: a stored holder of one asset stage duty,
 * with no role label, follows the menu to the workspace; a person holding every
 * other id sees no entry. Only the user and the transport are stubbed.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', school_id: null },
    roles: [],
    grantSchools: ['00000000-0000-4000-8000-000000000002'],
    getCurrentOrganizationId: () => '00000000-0000-4000-8000-000000000002',
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentTenantId: () => '00000000-0000-4000-8000-000000000001',
    refreshUserData: async () => undefined,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    shouldRedirect: false,
    redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ hasFeature: async () => false }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({
  logUnauthorizedAccess: vi.fn(async () => undefined),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock(import('@/lib/api/backend-api-client'), async (importOriginal) => {
  const client = await importOriginal();
  vi.spyOn(client.backendApi, 'get').mockImplementation(state.get);
  return client;
});

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import AssetJourneysWorkspace from '@/pages/asset-journeys/AssetJourneysWorkspace';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';

const HREF = '/admin/asset-journeys';
const LABEL = 'Assets and stock';
const DUTIES = [
  'asset.report.view',
  'asset.receipt.record',
  'procurement.commitment.record',
  'asset.assignment.reserve',
  'asset.handover.create',
  'asset.assignment.transition',
  'maintenance.fault.report',
  'maintenance.workorder.issue',
  'maintenance.inspection.accept',
  'asset.disposal.request',
  'asset.disposal.approve',
  'asset.disposal.reverse',
  'asset.disposal.correct',
  'asset.class.activate',
  'asset.scan.capture',
  'asset.advisory.view',
];

function serves(grants: string[]) {
  const ids = emittable(grants);
  // A grant the server cannot emit would make a test pass for nobody.
  expect([...ids].sort()).toEqual([...grants].sort());
  state.get.mockImplementation(async (url: string) =>
    url === '/me/capabilities'
      ? {
          data: {
            release_state: 'ADMITTED',
            reason_code: 'admitted',
            surface: 'portal',
            items: [...ids].map((operation_id) => ({
              operation_id,
              release_state: 'ADMITTED',
              reason_code: 'admitted',
            })),
            meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
          },
        }
      : { data: { data: [], items: [], next_cursor: null } }
  );
}

function open() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/start']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <>
                  <AppSidebar />
                  <Outlet />
                </>
              }
            >
              <Route path="/start" element={<p>start page</p>} />
              <Route
                path={HREF}
                element={
                  <RBACRoute path={HREF}>
                    <AssetJourneysWorkspace />
                  </RBACRoute>
                }
              />
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.get.mockReset();
});

describe('feature 58 workspace menu entry', () => {
  it.each(DUTIES)('a holder of only %s follows the menu to the workspace', async (duty) => {
    serves([duty]);
    open();
    fireEvent.click(await screen.findByRole('link', { name: LABEL }));
    expect(await screen.findByRole('heading', { level: 1, name: LABEL })).toBeInTheDocument();
  });

  it('a person who holds every other id has no entry', async () => {
    serves([...EMITTABLE_CAPABILITY_IDS].filter((id) => !DUTIES.includes(id)));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AppSidebar />
        </MemoryRouter>
      </QueryClientProvider>
    );
    // Another bound entry shows the projection has answered.
    expect(await screen.findByRole('link', { name: 'Staff Invitations' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: LABEL })).not.toBeInTheDocument();
  });
});
