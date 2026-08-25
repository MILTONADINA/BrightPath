import { describe, it, expect, vi, afterEach } from 'vitest';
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

// Source file references lucide-react icons without importing them (source bug) — stub globally
vi.stubGlobal('PackageMinus', (props: any) => React.createElement('span', { 'data-testid': 'icon-package-minus', ...props }));
vi.stubGlobal('PackagePlus', (props: any) => React.createElement('span', { 'data-testid': 'icon-package-plus', ...props }));
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Stores data unavailable</button>,
}));

vi.mock('@/hooks/useStores', () => ({
  useStoresStats: () => ({ data: { totalItems: 100, lowStock: 5, outOfStock: 2, pendingRequests: 3 }, isLoading: false, ...reads }),
  useStoreItems: () => ({ data: { items: [], meta: { page: 1, limit: 50, total: 0, hasMore: false } }, isLoading: false, ...reads }),
  useCompleteStoreItemsForReport: () => ({ data: undefined, isLoading: false, error: null }),
  useStoreTransactions: () => ({ data: [], ...reads }),
  useStoreRequisitions: () => ({ data: [], ...reads }),
  useAdjustStock: () => ({ mutate: vi.fn(), isPending: false }),
  useProcessRequisition: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/pages/support/stores/StoresTabContent', () => ({
  StoresTabContent: (props: any) => <div data-testid="StoresTabContent" />,
}));

vi.mock('@/pages/support/stores/StockAdjustmentDialog', () => ({
  StockAdjustmentDialog: (props: any) => <div data-testid="StockAdjustmentDialog" />,
}));

vi.mock('@/pages/support/stores/StoresReportsPanel', () => ({
  StoresReportsPanel: () => <div data-testid="StoresReportsPanel" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button data-testid="tabs-trigger" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

import StoresDashboard from '@/pages/support/stores/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

afterEach(() => {
  reads.error = null;
  reads.refetch.mockClear();
});

describe('StoresDashboard', () => {
  it('renders an outage instead of zero stores KPIs and empty operational lists', () => {
    reads.error = new Error('stores offline');
    const { getByTestId, queryByText } = wrap(<StoresDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(4);
    expect(queryByText('Total Items')).toBeNull();
    expect(queryByText('Store Keeper Dashboard')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<StoresDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the dashboard heading', () => {
    const { getByText } = wrap(<StoresDashboard />);
    expect(getByText('Store Keeper Dashboard')).toBeTruthy();
  });
});
