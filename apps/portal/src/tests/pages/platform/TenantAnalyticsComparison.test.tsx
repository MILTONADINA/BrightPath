import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mutable so a test can supply converted multi-currency rows; default [] keeps
// the existing render tests unchanged.
const fx = vi.hoisted(() => ({ rows: [] as any[] }));

vi.mock('@/hooks/usePlatformSettings', () => ({
  useTenantAnalyticsComparison: () => ({ data: fx.rows, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

import TenantAnalyticsComparison from '@/pages/platform/TenantAnalyticsComparison';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TenantAnalyticsComparison', () => {
  it('lists each tenant row and shows rounded per-tenant averages for students, staff and engagement', () => {
    fx.rows = [
      {
        id: 'a', name: 'Alpha School', level: 'primary', students: 10, staff: 2,
        revenue: '100.00', revenueCurrency: 'USD', revenueByCurrency: [],
        revenueUnconvertedCurrencies: [], engagement: 50,
      },
      {
        id: 'b', name: 'Beta College', level: 'secondary', students: 31, staff: 5,
        revenue: '300.00', revenueCurrency: 'USD', revenueByCurrency: [],
        revenueUnconvertedCurrencies: [], engagement: 71,
      },
    ];
    const { getByText, getAllByTestId } = wrap(<TenantAnalyticsComparison />);
    expect(getByText('Alpha School')).toBeTruthy();
    expect(getByText('Beta College')).toBeTruthy();
    const tiles = getAllByTestId('cardcontent').map((c) => c.textContent);
    expect(tiles).toContain('21per tenant');
    expect(tiles).toContain('4per tenant');
    expect(tiles).toContain('61%score');
    fx.rows = [];
  });

  it('labels revenue with the reporting currency instead of hardcoding KES', () => {
    // The cell printed "KES {revenue}" for every row, so a Nigerian school's
    // total was labelled KES — a ~130x misstatement to a platform admin.
    fx.rows = [
      {
        id: 'ng', name: 'Lagos College', level: 'k12', students: 10, staff: 2,
        revenue: '320.00', revenueCurrency: 'USD',
        revenueByCurrency: [{ currency: 'NGN', revenue: '500000.00' }],
        revenueUnconvertedCurrencies: [], engagement: 50,
      },
    ];
    const { getAllByText } = wrap(<TenantAnalyticsComparison />);
    // The cell (and the average tile) render "<currency> <amount>" from the API,
    // not a literal prefix — a hardcoded "KES" would leave no USD text at all.
    expect(getAllByText(/^USD 320$/).length).toBe(2);
    fx.rows = [];
  });
});
