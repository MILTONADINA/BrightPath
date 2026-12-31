// features/feature-48 SL-7: the portal resolves this feature's capabilities
// only from GET /me/capabilities.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ORG_ID } from './alumni-oec-test-helpers';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post: vi.fn() } }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get, post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'person-1', tenant_id: 't1' },
    getCurrentOrganizationId: () => ORG_ID,
    getCurrentTenantId: () => 't1',
  }),
}));
vi.mock('@/pages/alumni/contributions/ContributionFamilyTabs', () => ({ ContributionFamilyTabs: () => null }));

import AlumniDonations from '@/pages/alumni/AlumniDonations';
import FundAllocationPage from '@/pages/alumni/fund-allocation/FundAllocationPage';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import { governedRoutes } from '@/routes/governed.routes';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

function answers(ids: string[]) {
  get.mockImplementation(async (url: string) => {
    if (url !== '/me/capabilities') throw new Error(`unexpected ${url}`);
    return {
      data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      },
    };
  });
}

const page = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/alumni/donations']}>
        <AlumniDonations />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const PAGE = '/admin/fund-allocation';

function menu(ids: string[]) {
  const projection = { status: 'ready' as const, admitted: new Set(ids), fetchedAtMs: Date.now() };
  const items = buildNavigationItems((route) => routeAdmittedByGrant(route, projection), 'development');
  return filterNavigation(items, projection, { mode: 'development' }).items.map((item) => item.href);
}

describe('SL-7 the allocate action follows the server capability answer', () => {
  beforeEach(() => {
    get.mockReset();
    __resetProjectionStoreForTests();
  });

  it('shows the action to a holder of finance.fund.allocate', async () => {
    answers(['finance.fund.allocate']);
    page();
    expect(await screen.findByRole('button', { name: /allocate to restricted fund/i })).toBeInTheDocument();
  });

  it('shows none to a person the server answers without it', async () => {
    answers(['finance.fund.correct']);
    page();
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    await new Promise((done) => setTimeout(done, 20));
    expect(screen.queryByRole('button', { name: /allocate to restricted fund/i })).not.toBeInTheDocument();
  });

  it('offers the action on its own page', async () => {
    answers(['finance.fund.allocate']);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><FundAllocationPage /></MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('button', { name: /allocate to restricted fund/i })).toBeInTheDocument();
  });

  it('mounts that page and puts it in the menu of the grant holder only', () => {
    expect(governedRoutes.map((route) => route.path)).toContain(PAGE);
    expect(menu(['finance.fund.allocate'])).toContain(PAGE);
    expect(menu(['finance.fund.correct'])).not.toContain(PAGE);
    expect(menu([])).not.toContain(PAGE);
    expect(portalRouteInBuild(PAGE, 'production')).toBe(false);
  });
});
