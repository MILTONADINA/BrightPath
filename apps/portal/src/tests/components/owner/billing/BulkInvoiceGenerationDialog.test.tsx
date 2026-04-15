import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/owner', () => ({
  fetchActivePlanInstances: vi.fn().mockResolvedValue([]),
  generateBulkInvoice: vi.fn().mockResolvedValue({ invoiceId: 'inv-new' }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ ...props }: any) => <input type="checkbox" data-testid="checkbox" {...props} />,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>,
}));

import { BulkInvoiceGenerationDialog } from '@/components/owner/billing/BulkInvoiceGenerationDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BulkInvoiceGenerationDialog', () => {
  it('does not render when open is false', () => {
    const { queryByTestId } = wrap(
      <BulkInvoiceGenerationDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    const { getByTestId } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('displays Bulk Invoice Generation title when open', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Bulk Invoice Generation')).toBeTruthy();
  });

  it('shows selected count of 0 by default', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('0 selected')).toBeTruthy();
  });

  it('shows generate invoices button', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Generate 0 Invoices')).toBeTruthy();
  });

  it('shows cancel button', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange when cancel is clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={onOpenChange} />
    );
    getByText('Cancel').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows select all or deselect all button', () => {
    const { container } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    // When no plan instances loaded, both 0 === 0 so it shows "Deselect All"
    expect(container.textContent).toMatch(/Select All|Deselect All/);
  });

  it('shows billing period label', () => {
    const { getByText } = wrap(
      <BulkInvoiceGenerationDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Billing Period')).toBeTruthy();
  });
});
