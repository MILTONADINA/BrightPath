import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { platformState } = vi.hoisted(() => ({
  platformState: { tenants: [] as Array<Record<string, unknown>> },
}));

vi.mock('@/hooks/usePlatform', () => ({
  useTenants: () => ({ data: platformState.tenants, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children, data }: any) => <div data-testid="bar-chart" data-chart={JSON.stringify(data)}>{children}</div>,
  PieChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Pie: ({ children }: any) => <div>{children}</div>,
  Cell: () => null,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

import GeographicMapView from '@/pages/platform/GeographicMapView';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GeographicMapView', () => {
  beforeEach(() => {
    platformState.tenants = [];
  });

  it('shows the Geographic Distribution heading and zero tenant/country/region tiles when no tenants exist', () => {
    wrap(<GeographicMapView />);
    expect(screen.getByRole('heading', { level: 1, name: 'Geographic Distribution' })).toBeInTheDocument();
    const tile = (title: string) => screen.getAllByText(title)[0].closest('[data-testid="card"]');
    expect(tile('Total Tenants')).toHaveTextContent(/^Total Tenants0$/);
    expect(tile('Countries')).toHaveTextContent(/^Countries0$/);
    expect(tile('Regions')).toHaveTextContent(/^Regions0$/);
  });

  it('does not classify missing geography as Kenya or a missing type as primary', () => {
    platformState.tenants = [
      { id: 'unknown', name: 'Unknown School', status: 'active' },
      { id: 'ng-university', name: 'Lagos University', status: 'active', country_code: 'NG', type: 'university' },
    ];

    wrap(<GeographicMapView />);

    expect(screen.queryByText('Kenya')).toBeNull();
    expect(screen.getAllByText('Unknown').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('bar-chart')[1]).toHaveAttribute(
      'data-chart',
      JSON.stringify([
        { level: 'Unknown', count: 1 },
        { level: 'University', count: 1 },
      ]),
    );
  });
});
