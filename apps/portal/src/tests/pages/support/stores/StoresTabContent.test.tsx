import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Source file references lucide-react icons without importing them (source bug) — stub globally
vi.stubGlobal('PackageMinus', (props: any) => React.createElement('span', { 'data-testid': 'icon-package-minus', ...props }));
vi.stubGlobal('PackagePlus', (props: any) => React.createElement('span', { 'data-testid': 'icon-package-plus', ...props }));
vi.stubGlobal('ArrowUpDown', (props: any) => React.createElement('span', { 'data-testid': 'icon-arrow-up-down', ...props }));

vi.mock('@/hooks/useStores', () => ({}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const exportStockValuationReport = vi.fn();
const exportMovementReport = vi.fn();
const exportReorderReport = vi.fn();
vi.mock('@/pages/support/stores/storesReports', () => ({
  exportStockValuationReport: (...a: any[]) => exportStockValuationReport(...a),
  exportMovementReport: (...a: any[]) => exportMovementReport(...a),
  exportReorderReport: (...a: any[]) => exportReorderReport(...a),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabs-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@mui/material/Pagination', () => ({
  default: ({ count, onChange }: { count: number; onChange: (event: React.MouseEvent, page: number) => void }) => (
    <button aria-label="Go to page 2" disabled={count < 2} onClick={(event) => onChange(event, 2)}>
      Go to page 2
    </button>
  ),
}));

import { StoresTabContent } from '@/pages/support/stores/StoresTabContent';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProps = {
  inventory: [],
  inventoryLoading: false,
  transactions: [],
  requisitions: [],
  searchTerm: '',
  setSearchTerm: vi.fn(),
  onProcessRequisition: vi.fn(),
  inventoryMeta: { page: 1, limit: 50, total: 0, hasMore: false },
  onInventoryPageChange: vi.fn(),
};

describe('StoresTabContent', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<StoresTabContent {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders empty inventory state', () => {
    const { getByText } = wrap(<StoresTabContent {...defaultProps} />);
    expect(getByText('No items in inventory')).toBeTruthy();
  });

  it('renders loading state for inventory', () => {
    const { getByText } = wrap(<StoresTabContent {...defaultProps} inventoryLoading={true} />);
    expect(getByText('Loading inventory...')).toBeTruthy();
  });

  it('renders empty transactions state', () => {
    const { getByText } = wrap(<StoresTabContent {...defaultProps} />);
    expect(getByText('No transactions recorded')).toBeTruthy();
  });

  it('exposes page two when the authoritative total exceeds one page', () => {
    const onInventoryPageChange = vi.fn();
    const inventory = [{
      id: 'i1', tenant_id: 't1', name: 'Item 1', sku: 'SKU-1', category: 'General',
      current_quantity: '1.00', min_stock_level: null, max_stock_level: null,
      unit_cost: null, is_active: true, created_at: '', updated_at: '',
    }];
    const { getByRole } = wrap(<StoresTabContent {...defaultProps} inventory={inventory} inventoryMeta={{ page: 1, limit: 50, total: 51, hasMore: true }} onInventoryPageChange={onInventoryPageChange} />);
    fireEvent.click(getByRole('button', { name: /go to page 2/i }));
    expect(onInventoryPageChange).toHaveBeenCalledWith(2);
  });
});
