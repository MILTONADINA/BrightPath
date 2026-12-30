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

const assetQueries = vi.hoisted(() => ({
  assetsError: null as Error | null,
  categoriesError: null as Error | null,
  refetchAssets: vi.fn(),
  refetchCategories: vi.fn(),
}));

vi.mock('@/hooks/useAssets', () => ({
  useAssets: () => ({ data: { data: [] }, isLoading: false, error: assetQueries.assetsError, refetch: assetQueries.refetchAssets }),
  useAssetCategories: () => ({ data: [], isLoading: false, error: assetQueries.categoriesError, refetch: assetQueries.refetchCategories })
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

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import AssetsDashboard from '@/pages/admin/AssetsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  assetQueries.assetsError = null;
  assetQueries.categoriesError = null;
  assetQueries.refetchAssets.mockReset();
  assetQueries.refetchCategories.mockReset();
});

describe('AssetsDashboard', () => {
  it('shows the no-assets and no-categories empty states when both reads succeed empty', () => {
    const { getByText, queryByTestId } = wrap(<AssetsDashboard />);
    expect(getByText('No assets')).toBeTruthy();
    expect(getByText('No categories')).toBeTruthy();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('REGRESSION INV-TRUTH-001: renders and retries a category outage before empty tabs', () => {
    assetQueries.categoriesError = new Error('categories unavailable');
    const { getByTestId, queryByText } = wrap(<AssetsDashboard />);

    expect(getByTestId('errorstate')).toHaveTextContent('Failed to load');
    expect(queryByText('No categories')).toBeNull();
    fireEvent.click(getByTestId('errorstate'));
    expect(assetQueries.refetchAssets).toHaveBeenCalledTimes(1);
    expect(assetQueries.refetchCategories).toHaveBeenCalledTimes(1);
  });
});
