import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({
      pathname: '/',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    }),
  };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

// Only the data layer is stubbed. PageHeader, Card, Table and Badge stay real so
// the page's own markup is what these assertions read.
const net = vi.hoisted(() => ({
  orgs: {
    data: undefined as unknown,
    isLoading: false,
    error: null as unknown,
  },
  analytics: {
    data: undefined as any,
    isLoading: false,
    error: null as unknown,
  },
  tenants: { data: undefined as any, isLoading: false, error: null as unknown },
  orgIdSeenByAnalytics: undefined as unknown,
  orgIdSeenByTenants: undefined as unknown,
}));

vi.mock('@/hooks/useNetworkAnalytics', () => ({
  useOrganizations: () => net.orgs,
  useNetworkAnalytics: (orgId?: string) => {
    net.orgIdSeenByAnalytics = orgId;
    return net.analytics;
  },
  useOrganizationTenants: (orgId?: string) => {
    net.orgIdSeenByTenants = orgId;
    return net.tenants;
  },
}));

import NetworkAnalyticsDashboard from '@/pages/org/NetworkAnalyticsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const TENANTS = [
  {
    id: 't1',
    name: 'Sunrise Academy',
    institution_level: 'primary',
    plan_instances: [{ status: 'active' }],
  },
  {
    id: 't2',
    name: 'Valley High',
    institution_level: 'secondary',
    plan_instances: [{ status: 'cancelled' }],
  },
];

const rowFor = (name: string) => screen.getByText(name).closest('tr') as HTMLElement;

beforeEach(() => {
  net.orgs = {
    data: [{ id: 'm1', role: 'owner', organization_id: 'org-1' }],
    isLoading: false,
    error: null,
  };
  net.analytics = { data: undefined, isLoading: false, error: null };
  net.tenants = { data: TENANTS, isLoading: false, error: null };
  net.orgIdSeenByAnalytics = undefined;
  net.orgIdSeenByTenants = undefined;
});

describe('NetworkAnalyticsDashboard', () => {
  it('renders the real page header', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('Network Analytics')).toBeTruthy();
    expect(screen.getByText('View organization-wide analytics')).toBeTruthy();
  });

  it('automatically scopes a single-organization owner', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(net.orgIdSeenByAnalytics).toBe('org-1');
    expect(net.orgIdSeenByTenants).toBe('org-1');
  });

  it('requires an explicit selection for a multi-organization owner', () => {
    net.orgs = {
      data: [
        {
          id: 'm1',
          role: 'owner',
          organization_id: 'org-1',
          organizations: { id: 'org-1', name: 'North' },
        },
        {
          id: 'm2',
          role: 'owner',
          organization_id: 'org-2',
          organizations: { id: 'org-2', name: 'South' },
        },
      ],
      isLoading: false,
      error: null,
    };
    wrap(<NetworkAnalyticsDashboard />);

    expect(net.orgIdSeenByAnalytics).toBe('');
    expect(net.orgIdSeenByTenants).toBe('');
    expect(screen.getByText(/select an organization to view/i)).toBeTruthy();

    fireEvent.mouseDown(screen.getByLabelText('Organization'));
    fireEvent.click(screen.getByText('South'));
    expect(net.orgIdSeenByAnalytics).toBe('org-2');
    expect(net.orgIdSeenByTenants).toBe('org-2');
  });

  it('renders the four stat labels', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getAllByText('Institutions').length).toBeGreaterThan(0);
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('Active Invoices')).toBeTruthy();
    expect(screen.getByText('Revenue (Month)')).toBeTruthy();
  });

  it('renders analytics figures when the aggregate query returns', () => {
    net.analytics = {
      data: {
        total_institutions: 7,
        total_students: 1234,
        total_active_invoices: 9,
        total_revenue_month: 987654,
      },
      isLoading: false,
      error: null,
    };
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('1234')).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.getByText('987,654')).toBeTruthy();
  });

  it('falls back to the tenant count when analytics has no institution total', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('2 schools')).toBeTruthy();
  });

  it('renders one table row per tenant with its level and plan status', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(within(rowFor('Sunrise Academy')).getByText('primary')).toBeTruthy();
    expect(within(rowFor('Sunrise Academy')).getByText('Active')).toBeTruthy();
    expect(within(rowFor('Valley High')).getByText('secondary')).toBeTruthy();
    expect(within(rowFor('Valley High')).getByText('Inactive')).toBeTruthy();
  });

  it('renders every institution returned by the complete bounded directory', () => {
    net.tenants = {
      data: Array.from({ length: 25 }, (_, i) => ({
        id: `t${i}`,
        name: `School ${i}`,
        plan_instances: [],
      })),
      isLoading: false,
      error: null,
    };
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('25 schools')).toBeTruthy();
    expect(screen.getByText('School 19')).toBeTruthy();
    expect(screen.getByText('School 20')).toBeTruthy();
    expect(screen.getByText('School 24')).toBeTruthy();
  });

  it('shows the empty state instead of a table when there are no tenants', () => {
    net.tenants = { data: [], isLoading: false, error: null };
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('No institutions')).toBeTruthy();
    expect(screen.getByText('0 schools')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows a spinner, not a zeroed dashboard, while any query loads', () => {
    net.tenants = { data: undefined, isLoading: true, error: null };
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.queryByText('Network Analytics')).toBeNull();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it.each([
    ['organizations', 'orgs'],
    ['analytics', 'analytics'],
    ['tenants', 'tenants'],
  ] as const)(
    'surfaces a %s failure as an error state, not an all-zero dashboard',
    (_label, key) => {
      (net as any)[key] = {
        data: undefined,
        isLoading: false,
        error: new Error('boom'),
      };
      wrap(<NetworkAnalyticsDashboard />);
      expect(screen.queryByText('Network Analytics')).toBeNull();
      expect(screen.getByText('Failed to load')).toBeTruthy();
    }
  );
});
