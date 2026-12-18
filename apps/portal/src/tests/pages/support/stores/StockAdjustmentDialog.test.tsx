import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="select-item" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
}));

vi.mock('@/hooks/useStores', () => ({}));

import { StockAdjustmentDialog } from '@/pages/support/stores/StockAdjustmentDialog';

const defaultStockEntry = { itemId: '', quantity: '', reason: '', reference: '' };

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StockAdjustmentDialog', () => {
  it('renders no dialog content when closed', () => {
    const { queryByTestId, queryByText } = wrap(
      <StockAdjustmentDialog
        open={false}
        onOpenChange={vi.fn()}
        stockAction="in"
        stockEntry={defaultStockEntry}
        setStockEntry={vi.fn()}
        inventory={undefined}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
    expect(queryByText('Stock In')).toBeNull();
  });

  it('renders stock in dialog when open', () => {
    const { getByText } = wrap(
      <StockAdjustmentDialog
        open={true}
        onOpenChange={vi.fn()}
        stockAction="in"
        stockEntry={defaultStockEntry}
        setStockEntry={vi.fn()}
        inventory={[]}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(getByText('Stock In')).toBeTruthy();
  });

  it('renders stock out dialog when open', () => {
    const { getByText } = wrap(
      <StockAdjustmentDialog
        open={true}
        onOpenChange={vi.fn()}
        stockAction="out"
        stockEntry={defaultStockEntry}
        setStockEntry={vi.fn()}
        inventory={[]}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(getByText('Stock Out')).toBeTruthy();
  });
});
