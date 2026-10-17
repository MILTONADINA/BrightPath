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

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table data-testid="table" {...props}>{children}</table>,
  TableBody: ({ children, ...props }: any) => <tbody data-testid="tablebody" {...props}>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td data-testid="tablecell" {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th data-testid="tablehead" {...props}>{children}</th>,
  TableHeader: ({ children, ...props }: any) => <thead data-testid="tableheader" {...props}>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr data-testid="tablerow" {...props}>{children}</tr>,
}));

import { PaymentHistoryCard } from '@/components/owner/billing/PaymentHistoryCard';
import { Payment } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockPayments: Array<Payment & { currency: string }> = [
  {
    id: 'pay1',
    invoice_id: 'inv1',
    amount: '10000.00',
    currency: 'GHS',
    payment_method: 'mpesa',
    reference: 'REF-001',
    status: 'completed',
    payment_date: '2024-01-20',
    transaction_id: 'TXN-123',
    metadata: null,
    tenant_id: 't1',
    created_at: '2024-01-20T10:00:00Z',
    payment_reference: 'PAY-REF-001',
    transaction_ref: 'TXN-123',
    paid_at: '2024-01-20T10:00:00Z',
  },
  {
    id: 'pay2',
    invoice_id: 'inv2',
    amount: '5000.00',
    currency: 'GHS',
    payment_method: 'bank_transfer',
    reference: 'REF-002',
    status: 'pending',
    payment_date: '2024-02-15',
    transaction_id: null,
    metadata: null,
    tenant_id: 't1',
    created_at: '2024-02-15T09:00:00Z',
    payment_reference: 'PAY-REF-002',
    transaction_ref: null,
    paid_at: null,
  },
];

describe('PaymentHistoryCard', () => {
  it('renders without crashing with empty payments', () => {
    const { container } = wrap(<PaymentHistoryCard payments={[]} />);
    expect(container).toBeTruthy();
  });

  it('shows empty state when no payments', () => {
    const { getByText } = wrap(<PaymentHistoryCard payments={[]} />);
    expect(getByText('No payments found')).toBeTruthy();
  });

  it('shows Payment History card title', () => {
    const { getByText } = wrap(<PaymentHistoryCard payments={[]} />);
    expect(getByText('Payment History')).toBeTruthy();
  });

  it('shows table headers', () => {
    const { getByText } = wrap(<PaymentHistoryCard payments={[]} />);
    expect(getByText('Date')).toBeTruthy();
    expect(getByText('Reference')).toBeTruthy();
    expect(getByText('Method')).toBeTruthy();
    expect(getByText('Amount')).toBeTruthy();
    expect(getByText('Status')).toBeTruthy();
  });

  it('renders payment rows when payments provided', () => {
    const { getByText } = wrap(<PaymentHistoryCard payments={mockPayments} />);
    expect(getByText('PAY-REF-001')).toBeTruthy();
    expect(getByText('PAY-REF-002')).toBeTruthy();
  });

  it('shows M-Pesa label for mpesa payment method', () => {
    const { getByText } = wrap(<PaymentHistoryCard payments={mockPayments} />);
    expect(getByText('M-Pesa')).toBeTruthy();
  });

  it('shows Bank Transfer label for bank_transfer payment method', () => {
    const { getByText } = wrap(<PaymentHistoryCard payments={mockPayments} />);
    expect(getByText('Bank Transfer')).toBeTruthy();
  });

  it('shows status badges for each payment', () => {
    const { getAllByTestId } = wrap(<PaymentHistoryCard payments={mockPayments} />);
    const badges = getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('displays each payment in its stored non-KES currency', () => {
    const { getByText } = wrap(<PaymentHistoryCard payments={mockPayments} />);
    expect(getByText('GH₵ 10,000')).toBeTruthy();
    expect(getByText('GH₵ 5,000')).toBeTruthy();
  });

  it('shows transaction ref or dash', () => {
    const { getByText } = wrap(<PaymentHistoryCard payments={mockPayments} />);
    expect(getByText('TXN-123')).toBeTruthy();
    expect(getByText('-')).toBeTruthy();
  });

  it('renders the canonical subscription-payment fields without a lossy cast', () => {
    const { getAllByText, getByText } = wrap(<PaymentHistoryCard payments={[{
      id: 'subscription-payment-1',
      amount: '25.00',
      currency: 'USD',
      method: 'card',
      status: 'completed',
      transaction_id: 'SUB-TXN-1',
      processed_at: '2024-03-05T12:00:00Z',
      created_at: '2024-03-04T12:00:00Z',
    }]} />);

    expect(getAllByText('SUB-TXN-1')).toHaveLength(2);
    expect(getByText('Card')).toBeTruthy();
    expect(getByText('Mar 05, 2024')).toBeTruthy();
  });
});
