import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

import { WorkOrderDialog } from '@/pages/support/maintenance/WorkOrderDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultOrder = {
  title: '',
  category: '',
  priority: 'normal' as const,
  location: '',
  description: '',
};

describe('WorkOrderDialog', () => {
  it('does not render when open=false', () => {
    const { queryByTestId } = wrap(
      <WorkOrderDialog
        open={false}
        onOpenChange={vi.fn()}
        newWorkOrder={defaultOrder}
        setNewWorkOrder={vi.fn()}
        onCreate={vi.fn()}
        isPending={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open=true', () => {
    const { getByTestId } = wrap(
      <WorkOrderDialog
        open={true}
        onOpenChange={vi.fn()}
        newWorkOrder={defaultOrder}
        setNewWorkOrder={vi.fn()}
        onCreate={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders dialog title', () => {
    const { getByTestId } = wrap(
      <WorkOrderDialog
        open={true}
        onOpenChange={vi.fn()}
        newWorkOrder={defaultOrder}
        setNewWorkOrder={vi.fn()}
        onCreate={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('dialog-title').textContent).toContain('Create Work Order');
  });

  it('renders Create Work Order submit button', () => {
    const { getAllByText } = wrap(
      <WorkOrderDialog
        open={true}
        onOpenChange={vi.fn()}
        newWorkOrder={defaultOrder}
        setNewWorkOrder={vi.fn()}
        onCreate={vi.fn()}
        isPending={false}
      />
    );
    // "Create Work Order" appears in both title and submit button
    expect(getAllByText('Create Work Order').length).toBeGreaterThanOrEqual(1);
  });

  it('renders Cancel button', () => {
    const { getByText } = wrap(
      <WorkOrderDialog
        open={true}
        onOpenChange={vi.fn()}
        newWorkOrder={defaultOrder}
        setNewWorkOrder={vi.fn()}
        onCreate={vi.fn()}
        isPending={false}
      />
    );
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('shows Creating... when isPending=true', () => {
    const { getByText } = wrap(
      <WorkOrderDialog
        open={true}
        onOpenChange={vi.fn()}
        newWorkOrder={defaultOrder}
        setNewWorkOrder={vi.fn()}
        onCreate={vi.fn()}
        isPending={true}
      />
    );
    expect(getByText('Creating...')).toBeTruthy();
  });

  it('renders category, priority selects', () => {
    const { getAllByTestId } = wrap(
      <WorkOrderDialog
        open={true}
        onOpenChange={vi.fn()}
        newWorkOrder={defaultOrder}
        setNewWorkOrder={vi.fn()}
        onCreate={vi.fn()}
        isPending={false}
      />
    );
    expect(getAllByTestId('select').length).toBeGreaterThanOrEqual(2);
  });

  it('renders location input', () => {
    const { getByPlaceholderText } = wrap(
      <WorkOrderDialog
        open={true}
        onOpenChange={vi.fn()}
        newWorkOrder={defaultOrder}
        setNewWorkOrder={vi.fn()}
        onCreate={vi.fn()}
        isPending={false}
      />
    );
    expect(getByPlaceholderText('Building/Room number')).toBeTruthy();
  });
});
