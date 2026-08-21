import { describe, it, expect, vi } from 'vitest';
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

const assetMocks = vi.hoisted(() => ({ useAssets: vi.fn() }));

vi.mock('@/hooks/useAssets', () => ({
  useAssets: (...args: unknown[]) => {
    assetMocks.useAssets(...args);
    return {
      data: {
        data: [],
        meta: { total: 45, page: 1, limit: 20, totalPages: 3, hasNextPage: true, hasPreviousPage: false },
      },
      isLoading: false,
      error: null,
    };
  },
  useAssetCategories: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDeleteAsset: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })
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
  AssetList: ({ children, ...props }: any) => <div data-testid="assetlist" {...props}>{children}</div>
}));

vi.mock('@/components/admin/assets/AssetForm', () => ({
  AssetForm: ({ children, ...props }: any) => <div data-testid="assetform" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

import AssetManagementPage from '@/pages/admin/AssetManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssetManagementPage', () => {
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
});
