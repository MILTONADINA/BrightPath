import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const assetMocks = vi.hoisted(() => ({
  useAssets: vi.fn(),
  assets: {
    data: { data: [] as any[], meta: { total: 45, page: 1, limit: 20, totalPages: 3, hasNextPage: true, hasPreviousPage: false } },
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  categories: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
  listProps: null as any,
  viewedAsset: {
    id: 'asset-1',
    asset_name: 'Projector',
    asset_code: 'AST-1',
    current_value: 50000,
    status: 'in_use',
    condition: 'good',
    location: 'Lab',
    serial_number: null,
    manufacturer: null,
    model: null,
    purchase_date: null,
    description: null,
  },
}));

vi.mock('@/hooks/useAssets', () => ({
  useAssets: (...args: unknown[]) => {
    assetMocks.useAssets(...args);
    return assetMocks.assets;
  },
  useAssetCategories: () => assetMocks.categories,
  useDeleteAsset: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ currency: { code: 'NGN' } }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ sx: _sx, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/admin/assets/AssetList', () => ({
  AssetList: (props: any) => {
    assetMocks.listProps = props;
    return (
      <button data-testid="assetlist" onClick={() => props.onView(assetMocks.viewedAsset)}>
        View asset
      </button>
    );
  }
}));

vi.mock('@/components/admin/assets/AssetForm', () => ({
  AssetForm: ({ children, ...props }: any) => <div data-testid="assetform" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="asset-error">{title}<button onClick={retry}>Retry</button></div>,
}));

import AssetManagementPage from '@/pages/admin/AssetManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssetManagementPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assetMocks.assets = { data: { data: [], meta: { total: 45, page: 1, limit: 20, totalPages: 3, hasNextPage: true, hasPreviousPage: false } }, isLoading: false, error: null, refetch: vi.fn() };
    assetMocks.categories = { data: [], error: null, refetch: vi.fn() };
  });

  it('renders without crashing', () => {
    const { container } = wrap(<AssetManagementPage />);
    expect(container).toBeTruthy();
  });

  it('sends search to the backend instead of filtering only page one', async () => {
    wrap(<AssetManagementPage />);

    fireEvent.change(screen.getByPlaceholderText(/search by name/i), {
      target: { value: 'projector' },
    });

    await waitFor(() => expect(assetMocks.useAssets).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'projector', page: 1, limit: 20 }),
    ));
  });

  it('requests later backend pages from pagination metadata', async () => {
    wrap(<AssetManagementPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }));

    await waitFor(() => expect(assetMocks.useAssets).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, limit: 20 }),
    ));
  });

  it('uses tenant currency in both the list and asset detail', () => {
    wrap(<AssetManagementPage />);

    expect(assetMocks.listProps.currency).toBe('NGN');
    fireEvent.click(screen.getByTestId('assetlist'));
    expect(screen.getByText('₦ 50,000')).toBeInTheDocument();
    expect(screen.queryByText(/KES/)).toBeNull();
  });

  it.each(['assets', 'categories'] as const)('renders and retries a %s rejection before the asset list', (key) => {
    assetMocks[key].error = new Error(`${key} outage`);
    wrap(<AssetManagementPage />);
    expect(screen.getByTestId('asset-error')).toHaveTextContent('Asset data unavailable');
    expect(screen.queryByTestId('assetlist')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(assetMocks[key].refetch).toHaveBeenCalledTimes(1);
  });
});
