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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

import { InvoiceStatusTracker } from '@/components/owner/billing/InvoiceStatusTracker';
import { BillingInvoice } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockInvoices: BillingInvoice[] = [
  { id: 'i1', tenant_id: 't1', organization_id: 'o1', plan_instance_id: null, invoice_number: 'INV-001', billing_period_start: '2024-01-01', billing_period_end: '2024-01-31', total_amount: '1000.00', paid_amount: '1000.00', status: 'paid', due_date: null, paid_at: '2024-01-20', created_at: '2024-01-05T00:00:00Z', updated_at: '2024-01-20T00:00:00Z' },
  { id: 'i2', tenant_id: 't1', organization_id: 'o1', plan_instance_id: null, invoice_number: 'INV-002', billing_period_start: '2024-02-01', billing_period_end: '2024-02-29', total_amount: '2000.00', paid_amount: '0.00', status: 'pending', due_date: '2024-03-15', paid_at: null, created_at: '2024-02-05T00:00:00Z', updated_at: '2024-02-05T00:00:00Z' },
  { id: 'i3', tenant_id: 't1', organization_id: 'o1', plan_instance_id: null, invoice_number: 'INV-003', billing_period_start: '2024-03-01', billing_period_end: '2024-03-31', total_amount: '1500.00', paid_amount: '0.00', status: 'overdue', due_date: '2024-04-01', paid_at: null, created_at: '2024-03-05T00:00:00Z', updated_at: '2024-03-05T00:00:00Z' },
  { id: 'i4', tenant_id: 't1', organization_id: 'o1', plan_instance_id: null, invoice_number: 'INV-004', billing_period_start: '2024-04-01', billing_period_end: '2024-04-30', total_amount: '1800.00', paid_amount: '0.00', status: 'draft', due_date: null, paid_at: null, created_at: '2024-04-05T00:00:00Z', updated_at: '2024-04-05T00:00:00Z' },
];

describe('InvoiceStatusTracker', () => {
  it('defaults to no invoices: total badge 0 and every status bar at 0%', () => {
    const { getByTestId, getAllByTestId } = wrap(<InvoiceStatusTracker />);
    expect(getByTestId('badge')).toHaveTextContent('0');
    expect(getAllByTestId('progress').map((p) => p.getAttribute('data-value'))).toEqual(['0', '0', '0', '0']);
  });

  it('shows total 4, 33.3% collection rate and 25% per status for one invoice of each status', () => {
    const { getByTestId, getAllByTestId, getByText } = wrap(<InvoiceStatusTracker invoices={mockInvoices} />);
    expect(getByTestId('badge')).toHaveTextContent('4');
    expect(getByText('33.3%')).toBeInTheDocument();
    expect(getAllByTestId('progress').map((p) => p.getAttribute('data-value'))).toEqual(['25', '25', '25', '25']);
  });

  it('shows Invoice Status card title', () => {
    const { getByText } = wrap(<InvoiceStatusTracker />);
    expect(getByText('Invoice Status')).toBeTruthy();
  });

  it('shows all status labels', () => {
    const { getByText } = wrap(<InvoiceStatusTracker invoices={mockInvoices} />);
    expect(getByText('Draft')).toBeTruthy();
    expect(getByText('Pending')).toBeTruthy();
    expect(getByText('Paid')).toBeTruthy();
    expect(getByText('Overdue')).toBeTruthy();
  });

  it('shows correct count for paid invoices', () => {
    const { container } = wrap(<InvoiceStatusTracker invoices={mockInvoices} />);
    expect(container.textContent).toContain('1');
  });

  it('shows Total Invoices in summary', () => {
    const { getByText } = wrap(<InvoiceStatusTracker invoices={mockInvoices} />);
    expect(getByText('Total Invoices')).toBeTruthy();
  });

  it('shows Collection Rate in summary', () => {
    const { getByText } = wrap(<InvoiceStatusTracker invoices={mockInvoices} />);
    expect(getByText('Collection Rate')).toBeTruthy();
  });

  it('shows total count badge', () => {
    const { getAllByTestId } = wrap(<InvoiceStatusTracker invoices={mockInvoices} />);
    const badges = getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('renders progress bars for each status', () => {
    const { getAllByTestId } = wrap(<InvoiceStatusTracker invoices={mockInvoices} />);
    const progressBars = getAllByTestId('progress');
    expect(progressBars.length).toBe(4);
  });

  it('shows 0% collection rate when no invoices', () => {
    const { getByText } = wrap(<InvoiceStatusTracker invoices={[]} />);
    expect(getByText('0%')).toBeTruthy();
  });

  it('shows 0% (never NaN%) when only draft/cancelled invoices exist', () => {
    const draftOnly: BillingInvoice[] = [
      { ...mockInvoices[3], id: 'd1', status: 'draft' },
      { ...mockInvoices[3], id: 'c1', status: 'cancelled' },
    ];
    const { getByText, container } = wrap(<InvoiceStatusTracker invoices={draftOnly} />);
    expect(getByText('0%')).toBeTruthy();
    expect(container.textContent).not.toContain('NaN');
  });
});
