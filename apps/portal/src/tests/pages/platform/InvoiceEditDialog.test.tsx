import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

import { InvoiceEditDialog } from '@/pages/platform/InvoiceEditDialog';
import type { Invoice } from '@/pages/platform/InvoiceEditDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleInvoice: Invoice = {
  id: 'inv-1',
  tenant_id: 'tenant-1',
  tenant_name: 'Test School',
  invoice_number: 'INV-00001',
  amount: '50000.00',
  currency: 'KES',
  status: 'pending',
  due_date: '2026-05-01',
  items: [{ description: 'Subscription', amount: '50000.00' }],
};

describe('InvoiceEditDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <InvoiceEditDialog
        open={false}
        onOpenChange={vi.fn()}
        selectedInvoice={sampleInvoice}
        onInvoiceChange={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open with an invoice', () => {
    const { getByTestId } = wrap(
      <InvoiceEditDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedInvoice={sampleInvoice}
        onInvoiceChange={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders with no selectedInvoice', () => {
    const { getByTestId } = wrap(
      <InvoiceEditDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedInvoice={null}
        onInvoiceChange={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });
});
