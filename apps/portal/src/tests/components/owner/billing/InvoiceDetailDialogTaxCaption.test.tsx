/**
 * INV-MONEY-005 — the tax caption on an invoice must come from the PAYER's
 * configuration, never from a jurisdiction-specific literal.
 *
 * This dialog is mounted from Owner Console -> Billing -> View Details
 * (InvoiceListCard) and from the parent subscription-billing list
 * (SubscriptionInvoiceList). It used to print "Tax (16% VAT)" against any
 * non-zero `tax_amount`, so a 7.5% Nigerian VAT line, or a GST line, was
 * captioned as Kenyan VAT.
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User', email: 'owner@example.com' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePDFInvoiceGeneration', () => ({
  usePDFInvoiceGeneration: () => ({
    generatePDF: { mutate: vi.fn(), isPending: false },
    generateAndEmailPDF: { mutate: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/separator', () => ({ Separator: () => <hr /> }));

import { InvoiceDetailDialog } from '@/components/owner/billing/InvoiceDetailDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseInvoice = {
  id: 'inv1',
  tenant_id: 't1',
  organization_id: 'o1',
  plan_instance_id: 'pi1',
  invoice_number: 'INV-2026-001',
  billing_period_start: '2026-01-01',
  billing_period_end: '2026-01-31',
  total_amount: '10750.00',
  paid_amount: '0.00',
  status: 'pending',
  due_date: '2026-02-15',
  paid_at: null,
  created_at: '2026-01-05T10:00:00Z',
  updated_at: '2026-01-05T10:00:00Z',
  base_amount: '10000.00',
  usage_charges: '0.00',
  addon_charges: '0.00',
  discount_amount: '0.00',
  subtotal: '10000.00',
  tax_amount: '750.00',
  currency: 'NGN',
};

describe('InvoiceDetailDialog tax caption', () => {
  it('does not assert Kenyan VAT on an invoice that carries no tax configuration', () => {
    const { getByText, queryByText } = wrap(
      <InvoiceDetailDialog invoice={baseInvoice} open onOpenChange={vi.fn()} />
    );

    expect(queryByText('Tax (16% VAT)')).toBeNull();
    expect(queryByText(/16%/)).toBeNull();
    expect(queryByText(/VAT/i)).toBeNull();
    // The amount is real and still shown; only the invented rate is gone.
    expect(getByText('Tax')).toBeTruthy();
  });

  it('captions the line with the payer’s own stamped rate and tax type', () => {
    const nigerianInvoice = {
      ...baseInvoice,
      line_items: [
        { description: 'Subscription charge', tax_snapshot: { enabled: true, type: 'vat', rate: 7.5 } },
      ],
    };

    const { getByText, queryByText } = wrap(
      <InvoiceDetailDialog invoice={nigerianInvoice} open onOpenChange={vi.fn()} />
    );

    expect(getByText('Tax (VAT 7.5%)')).toBeTruthy();
    expect(queryByText(/16%/)).toBeNull();
  });

  it('captions a GST payer as GST, not as VAT', () => {
    const gstInvoice = { ...baseInvoice, tax_snapshot: { enabled: true, type: 'gst', rate: 18 } };

    const { getByText, queryByText } = wrap(
      <InvoiceDetailDialog invoice={gstInvoice} open onOpenChange={vi.fn()} />
    );

    expect(getByText('Tax (GST 18%)')).toBeTruthy();
    expect(queryByText(/VAT/)).toBeNull();
  });
});
