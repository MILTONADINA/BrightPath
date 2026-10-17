import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const inventoryMocks = vi.hoisted(() => ({
  assets: [{
    id: 'asset-1',
    asset_name: 'Generator',
    serial_number: 'GEN-1',
    status: 'available',
    condition: 'good',
    location: 'Store',
    purchase_price: '50000.00',
    asset_categories: { category_name: 'Equipment' },
  }],
  assetsError: null as Error | null,
  categoriesError: null as Error | null,
  refetchAssets: vi.fn(),
  refetchCategories: vi.fn(),
}));

vi.mock('@/hooks/useAssets', () => ({
  useAssets: () => ({ data: { data: inventoryMocks.assets }, isLoading: false, error: inventoryMocks.assetsError, refetch: inventoryMocks.refetchAssets }),
  useAssetCategories: () => ({ data: [], isLoading: false, error: inventoryMocks.categoriesError, refetch: inventoryMocks.refetchCategories })
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ currency: { code: 'NGN' } }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="errorstate" onClick={retry}>{title}</button>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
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

import AssetInventory from '@/pages/admin/AssetInventory';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  inventoryMocks.assetsError = null;
  inventoryMocks.categoriesError = null;
  inventoryMocks.refetchAssets.mockReset();
  inventoryMocks.refetchCategories.mockReset();
});

describe('AssetInventory', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AssetInventory />);
    expect(container).toBeTruthy();
  });

  it('formats both the aggregate and each asset in the tenant currency', () => {
    const { getAllByText, queryByText } = wrap(<AssetInventory />);

    expect(getAllByText('₦ 50,000')).toHaveLength(2);
    expect(queryByText(/^\$/)).toBeNull();
  });

  it('REGRESSION INV-TRUTH-001: renders and retries a category outage before category facts', () => {
    inventoryMocks.categoriesError = new Error('categories unavailable');
    const { getByTestId, queryByText } = wrap(<AssetInventory />);

    expect(getByTestId('errorstate')).toHaveTextContent('Failed to load');
    expect(queryByText('No assets')).toBeNull();
    fireEvent.click(getByTestId('errorstate'));
    expect(inventoryMocks.refetchAssets).toHaveBeenCalledTimes(1);
    expect(inventoryMocks.refetchCategories).toHaveBeenCalledTimes(1);
  });
});
