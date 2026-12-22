import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: string, currency: string) => `${currency} ${amount}`,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { FeesInvoiceList, type InvoiceWithDetails } from '@/pages/parent/FeesInvoiceList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeesInvoiceList', () => {
  const invoice = (overrides: Partial<InvoiceWithDetails>): InvoiceWithDetails => ({
    id: 'inv-1', invoice_number: 'INV-001', total_amount: '1000.00', paid_amount: '400.00',
    balance: '600.00', status: 'partial', due_date: '2026-03-15', student_id: 'id1', ...overrides,
  });

  it('asks the parent to select a child when none is selected', () => {
    const { getByText, queryByText } = wrap(
      <FeesInvoiceList invoices={[]} selectedChildId={undefined} childName={undefined} currency="KES" onPayNow={vi.fn()} onDownloadReceipt={vi.fn()} />
    );
    expect(getByText('Select a child to view invoices')).toBeTruthy();
    expect(getByText('Please select a child to view invoices')).toBeTruthy();
    expect(queryByText('No invoices found for this child')).toBeNull();
  });

  it('shows "No invoices found for this child" for a selected child with no invoices', () => {
    const { getByText } = wrap(
      <FeesInvoiceList invoices={[]} selectedChildId="id1" childName="Ada Obi" currency="KES" onPayNow={vi.fn()} onDownloadReceipt={vi.fn()} />
    );
    expect(getByText('Invoices for Ada Obi')).toBeTruthy();
    expect(getByText('No invoices found for this child')).toBeTruthy();
  });

  it('lists invoices with amounts, offers Pay Now only for a positive balance, and wires Pay Now/Receipt', () => {
    const onPayNow = vi.fn();
    const onDownloadReceipt = vi.fn();
    const owing = invoice({});
    const settled = invoice({ id: 'inv-2', invoice_number: 'INV-002', due_date: '2026-04-01', paid_amount: '1000.00', balance: '0.00', status: 'paid' });
    const { getByText, getAllByText } = wrap(
      <FeesInvoiceList invoices={[owing, settled]} selectedChildId="id1" childName="Ada Obi" currency="KES" onPayNow={onPayNow} onDownloadReceipt={onDownloadReceipt} />
    );
    expect(getByText('INV-001')).toBeTruthy();
    expect(getByText('INV-002')).toBeTruthy();
    expect(getByText('KES 600.00')).toBeTruthy();
    expect(getByText('Due: Mar 15, 2026')).toBeTruthy();
    expect(getAllByText('Pay Now')).toHaveLength(1);

    fireEvent.click(getByText('Pay Now'));
    expect(onPayNow).toHaveBeenCalledWith(owing);
    fireEvent.click(getAllByText('Receipt')[1]);
    expect(onDownloadReceipt).toHaveBeenCalledWith('inv-2');
  });
});
