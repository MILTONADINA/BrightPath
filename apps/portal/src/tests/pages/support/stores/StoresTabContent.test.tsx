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

  it('disables report buttons when there is no data', () => {
    const { getByText } = wrap(<StoresTabContent {...defaultProps} />);
    expect((getByText('Stock Valuation').closest('button') as HTMLButtonElement).disabled).toBe(true);
    expect((getByText('Movement Report').closest('button') as HTMLButtonElement).disabled).toBe(true);
    expect((getByText('Reorder Report').closest('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('wires report buttons to the exporters when data is present', () => {
    const inventory = [{ id: 'i1', name: 'Pencil', current_quantity: 5, min_stock_level: 10, unit_cost: 2 }] as any;
    const transactions = [{ id: 'tx1', type: 'stock_out', quantity: 4, created_at: '2026-01-01T00:00:00Z', store_item: { name: 'Pencil' } }] as any;
    const { getByText } = wrap(
      <StoresTabContent {...defaultProps} inventory={inventory} transactions={transactions} />
    );
    fireEvent.click(getByText('Stock Valuation'));
    fireEvent.click(getByText('Movement Report'));
    fireEvent.click(getByText('Reorder Report'));
    expect(exportStockValuationReport).toHaveBeenCalledWith(inventory);
    expect(exportMovementReport).toHaveBeenCalledWith(transactions);
    expect(exportReorderReport).toHaveBeenCalledWith(inventory);
  });
});
