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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/inventory', () => ({
  fetchInventoryItems: vi.fn(),
  createInventoryItem: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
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

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogTrigger: ({ children, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="inventory-error">{title}<button onClick={retry}>Retry</button></div>,
}));

import InventoryManagement from '@/pages/inventory/InventoryManagement';
import { fetchInventoryItems } from '@/lib/api/inventory';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
};

describe('InventoryManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchInventoryItems).mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 50, total: 0, hasMore: false },
    });
  });

  it('requests page 1 of 50 with no search and shows the empty inventory row', async () => {
    wrap(<InventoryManagement />);
    expect(await screen.findByText('No items found')).toBeInTheDocument();
    expect(fetchInventoryItems).toHaveBeenCalledWith({ page: 1, limit: 50, search: '' });
    expect(screen.queryByTestId('inventory-error')).toBeNull();
  });

  it('renders and retries a read rejection before the empty inventory row', async () => {
    vi.mocked(fetchInventoryItems).mockRejectedValueOnce(new Error('inventory outage'));
    wrap(<InventoryManagement />);
    expect(await screen.findByTestId('inventory-error')).toHaveTextContent('Inventory unavailable');
    expect(screen.queryByText('No items found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(fetchInventoryItems).toHaveBeenCalledTimes(2));
  });

  it('uses completeness metadata to reach an older low-stock row on page two', async () => {
    vi.mocked(fetchInventoryItems)
      .mockResolvedValueOnce({
        data: [],
        meta: { page: 1, limit: 50, total: 51, hasMore: true },
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 'older-low-stock',
            tenant_id: 't1',
            item_name: 'Older projector',
            quantity: 0,
            reorder_level: 1,
            created_at: '2025-01-01T00:00:00Z',
            updated_at: '2025-01-01T00:00:00Z',
          },
        ],
        meta: { page: 2, limit: 50, total: 51, hasMore: false },
      });

    wrap(<InventoryManagement />);
    fireEvent.click(await screen.findByRole('button', { name: 'Go to page 2' }));

    expect(await screen.findByText('Older projector')).toBeInTheDocument();
    expect(screen.getByText('Low Stock')).toBeInTheDocument();
    expect(fetchInventoryItems).toHaveBeenLastCalledWith({
      page: 2,
      limit: 50,
      search: '',
    });
  });

  // INV-MONEY-002: CreateInventoryItemDto.unit_price is a @db.Decimal column
  // guarded by @IsExactMoney — POST /assets/inventory rejects a JSON number
  // outright, so the typed text must reach the request body as a string.
  describe('unit_price wire contract', () => {
    const renderWithRealInputs = async () => {
      vi.resetModules();
      vi.doMock('@/components/ui/input', () => ({
        Input: (props: any) => <input {...props} />,
      }));
      const api = await import('@/lib/api/inventory');
      vi.mocked(api.fetchInventoryItems).mockResolvedValue({
        data: [],
        meta: { page: 1, limit: 50, total: 0, hasMore: false },
      });
      const Page = (await import('@/pages/inventory/InventoryManagement')).default;
      const view = wrap(<Page />);
      // The dialog form only mounts once the inventory read settles.
      await waitFor(() =>
        expect(view.container.querySelector('input[step="0.01"]')).toBeTruthy(),
      );
      return { view, api };
    };

    const submit = (view: ReturnType<typeof wrap>, price: string) => {
      const priceInput = view.container.querySelector('input[step="0.01"]');
      expect(priceInput).toBeTruthy();
      fireEvent.change(priceInput!, { target: { value: price } });
      const buttons = screen.getAllByText('Add Item');
      fireEvent.click(buttons[buttons.length - 1]);
    };

    it('sends the typed price as an exact decimal string, never a float', async () => {
      const { view, api } = await renderWithRealInputs();
      vi.mocked(api.createInventoryItem).mockResolvedValue({} as never);

      submit(view, '1234.05');

      await waitFor(() => expect(api.createInventoryItem).toHaveBeenCalledTimes(1));
      const payload = vi.mocked(api.createInventoryItem).mock.calls[0][0];
      expect(payload.unit_price).toBe('1234.05');
      expect(typeof payload.unit_price).toBe('string');

      vi.doUnmock('@/components/ui/input');
      vi.resetModules();
    });

    it('omits unit_price when the field is left blank (@IsOptional does not skip "")', async () => {
      const { view, api } = await renderWithRealInputs();
      vi.mocked(api.createInventoryItem).mockResolvedValue({} as never);

      submit(view, '');

      await waitFor(() => expect(api.createInventoryItem).toHaveBeenCalledTimes(1));
      const payload = vi.mocked(api.createInventoryItem).mock.calls[0][0];
      expect(payload.unit_price).toBeUndefined();

      vi.doUnmock('@/components/ui/input');
      vi.resetModules();
    });
  });
});
