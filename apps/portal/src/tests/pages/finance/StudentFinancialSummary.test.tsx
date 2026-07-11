import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mutable summary the useStudentFinancialSummary mock returns, so individual
// tests can feed a camelCase API response (the real getStudentFinancialSummary
// shape) and assert the cards render real numbers — R75 field-drift guard.
const summaryState: { data: unknown } = { data: [] };

// Mutable payments the useStudentPayments mock returns, so tests can feed the
// real wire shape (Payment[] uses `payment_method`) and assert the Method
// badge renders — field-drift guard for the payments table.
const paymentsState: { data: unknown } = { data: [] };

// Mutable invoices the useStudentInvoices mock returns, so tests can feed the
// real wire shape (Invoice[] uses `total_amount`) and assert the Amount cell
// renders — field-drift guard for the invoices table.
const invoicesState: { data: unknown } = { data: [] };

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useFinancial', () => ({
  useStudentFinancialSummary: () => ({ data: summaryState.data, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentInvoices: () => ({ data: invoicesState.data, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentPayments: () => ({ data: paymentsState.data, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import StudentFinancialSummary from '@/pages/finance/StudentFinancialSummary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentFinancialSummary', () => {
  it('renders without crashing', () => {
    summaryState.data = [];
    const { container } = wrap(<StudentFinancialSummary />);
    expect(container).toBeTruthy();
  });

  it('renders real card values from a camelCase API response (R75 field-drift guard)', () => {
    // getStudentFinancialSummary returns camelCase — the page previously read
    // snake_case keys (total_invoiced/total_paid/outstanding_balance) and so
    // every card showed $0 / 0%. Feed the real shape and assert real numbers.
    summaryState.data = {
      totalInvoiced: 50000,
      totalPaid: 30000,
      totalBalance: 20000,
      invoiceCount: 3,
      paymentCount: 2,
    };
    const { getByTestId, getByText } = wrap(<StudentFinancialSummary />);

    // Setting a student id reveals the summary cards.
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-123' } });

    expect(getByText('$50,000')).toBeTruthy();
    expect(getByText('$30,000')).toBeTruthy();
    expect(getByText('$20,000')).toBeTruthy();
    // Payment rate = 30000 / 50000 = 60%.
    expect(getByText('60%')).toBeTruthy();
  });

  it('renders the payment method in the Method badge (wire field is payment_method)', () => {
    // Payment[] wire shape exposes `payment_method`; the page previously read
    // `pay.method` (undefined) so the Method badge was always blank.
    summaryState.data = { totalInvoiced: 0, totalPaid: 0, totalBalance: 0, invoiceCount: 0, paymentCount: 1 };
    paymentsState.data = [
      { id: 'pay-1', amount: 12000, payment_date: '2026-07-01', payment_method: 'mpesa' },
    ];
    const { getByTestId, getByText } = wrap(<StudentFinancialSummary />);
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-123' } });

    expect(getByText('mpesa')).toBeTruthy();
    paymentsState.data = [];
  });

  it('renders the invoice amount from total_amount (wire field is total_amount)', () => {
    // Invoice[] wire shape exposes `total_amount`; the page previously read a
    // non-existent `amount` field so the Amount cell was always blank.
    summaryState.data = { totalInvoiced: 0, totalPaid: 0, totalBalance: 0, invoiceCount: 1, paymentCount: 0 };
    invoicesState.data = [
      { id: 'inv-1', invoice_number: 'INV-001', total_amount: 45000, status: 'issued', due_date: '2026-08-01' },
    ];
    const { getByTestId, getByText } = wrap(<StudentFinancialSummary />);
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-123' } });

    expect(getByText('INV-001')).toBeTruthy();
    expect(getByText('$45,000')).toBeTruthy();
    invoicesState.data = [];
  });
});
