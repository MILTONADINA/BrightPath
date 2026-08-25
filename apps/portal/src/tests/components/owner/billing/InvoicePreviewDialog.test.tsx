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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button data-testid="button" onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ ...props }: any) => <hr data-testid="separator" {...props} />,
}));

import { InvoicePreviewDialog } from '@/components/owner/billing/InvoicePreviewDialog';
import { BillingInvoice, Organization } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockInvoice: BillingInvoice & { currency: string } = {
  id: 'inv1',
  tenant_id: 't1',
  organization_id: 'o1',
  plan_instance_id: 'pi1',
  invoice_number: 'INV-2024-001',
  billing_period_start: '2024-01-01',
  billing_period_end: '2024-01-31',
  total_amount: '15000.00',
  paid_amount: '0.00',
  status: 'pending',
  due_date: '2024-02-15',
  paid_at: null,
  created_at: '2024-01-05T10:00:00Z',
  updated_at: '2024-01-05T10:00:00Z',
  base_amount: '15000.00',
  currency: 'UGX',
  tenant_name: 'Acme School',
  plan_name: 'Professional Plan',
};

const mockOrganization: Organization = {
  id: 'o1',
  name: 'BrightPath Ltd',
  billing_contact_email: 'billing@brightpath.com',
  billing_contact_phone: '+254712345678',
  currency: 'KES',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

describe('InvoicePreviewDialog', () => {
  it('does not render when open is false', () => {
    const { queryByTestId } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    const { getByTestId } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Invoice Preview title', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Invoice Preview')).toBeTruthy();
  });

  it('shows INVOICE heading', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('INVOICE')).toBeTruthy();
  });

  it('displays the invoice number', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('#INV-2024-001')).toBeTruthy();
  });

  it('displays organization name', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('BrightPath Ltd')).toBeTruthy();
  });

  it('shows Bill To section', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Bill To:')).toBeTruthy();
  });

  it('shows Close Preview button', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Close Preview')).toBeTruthy();
  });

  it('shows Confirm & Generate Invoice button when onConfirm provided', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} onConfirm={vi.fn()} />
    );
    expect(getByText('Confirm & Generate Invoice')).toBeTruthy();
  });

  it('does not show Confirm button when onConfirm not provided', () => {
    const { queryByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(queryByText('Confirm & Generate Invoice')).toBeNull();
  });

  it('shows payment instructions', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Payment Instructions')).toBeTruthy();
  });

  it('shows tenant name in bill to section', () => {
    const { getByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Acme School')).toBeTruthy();
  });

  it('renders every amount in the invoice row currency', () => {
    const { getAllByText, queryByText } = wrap(
      <InvoicePreviewDialog invoice={mockInvoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );
    expect(getAllByText('USh 15,000').length).toBeGreaterThan(0);
    expect(queryByText(/KSh/)).toBeNull();
  });

  it('uses a neutral tax caption when the invoice carries no payer tax snapshot', () => {
    const invoice = { ...mockInvoice, tax_amount: '500.00' };
    const { getByText, queryByText } = wrap(
      <InvoicePreviewDialog invoice={invoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );

    expect(getByText('Tax')).toBeTruthy();
    expect(queryByText(/VAT \(16%\)/)).toBeNull();
  });

  it('renders the payer tax type and rate stamped on the invoice', () => {
    const invoice = {
      ...mockInvoice,
      tax_amount: '500.00',
      tax_snapshot: { enabled: true, type: 'gst', rate: '18.00' },
    };
    const { getByText, queryByText } = wrap(
      <InvoicePreviewDialog invoice={invoice} organization={mockOrganization} open={true} onOpenChange={vi.fn()} />
    );

    expect(getByText('Tax (GST 18%)')).toBeTruthy();
    expect(queryByText(/VAT \(16%\)/)).toBeNull();
  });
});
