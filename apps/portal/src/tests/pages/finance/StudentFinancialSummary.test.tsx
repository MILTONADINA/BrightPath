import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mutable summary the useStudentFinancialSummary mock returns, so individual
// tests can feed a camelCase API response (the real getStudentFinancialSummary
// shape) and assert the cards render real numbers — R75 field-drift guard.
const summaryState: { data: unknown; error: Error | null } = { data: [], error: null };

// Mutable payments the useStudentPayments mock returns, so tests can feed the
// real wire shape (Payment[] uses `payment_method`) and assert the Method
// badge renders — field-drift guard for the payments table.
const paymentsState: { data: unknown; error: Error | null } = { data: [], error: null };

// Mutable invoices the useStudentInvoices mock returns, so tests can feed the
// real wire shape (Invoice[] uses `total_amount`) and assert the Amount cell
// renders — field-drift guard for the invoices table.
const invoicesState: { data: unknown; error: Error | null } = { data: [], error: null };

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useFinancial', () => ({
  useStudentFinancialSummary: () => ({ data: summaryState.data, isLoading: false, error: summaryState.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentInvoices: () => ({ data: invoicesState.data, isLoading: false, error: invoicesState.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentPayments: () => ({ data: paymentsState.data, isLoading: false, error: paymentsState.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/finance/CreditNotesCard', () => ({
  CreditNotesCard: ({ studentId }: { studentId: string }) => (
    <div data-testid="credit-notes-card">Credits for {studentId}</div>
  ),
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
  beforeEach(() => {
    summaryState.data = [];
    invoicesState.data = [];
    paymentsState.data = [];
    summaryState.error = null;
    invoicesState.error = null;
    paymentsState.error = null;
  });

  it('before a student ID is entered, prompts for one and shows no ledger, credits or alert', () => {
    const { getByTestId, getByRole, queryByText, queryByTestId, queryByRole } = wrap(<StudentFinancialSummary />);
    expect(getByTestId('input')).toHaveValue('');
    expect(getByTestId('input')).toHaveAttribute('placeholder', 'Enter student ID to view financials...');
    expect(getByRole('heading', { level: 3, name: 'Enter Student ID' })).toBeInTheDocument();
    expect(queryByText('Total Invoiced')).toBeNull();
    expect(queryByTestId('credit-notes-card')).toBeNull();
    expect(queryByRole('alert')).toBeNull();
  });

  it.each([
    ['summary', summaryState],
    ['invoice history', invoicesState],
    ['payment history', paymentsState],
  ])('fails closed when the %s request fails', (label, state) => {
    state.error = new Error(`${label} unavailable`);
    const { getByTestId, getByRole, queryByText } = wrap(<StudentFinancialSummary />);

    fireEvent.change(getByTestId('input'), { target: { value: 'stu-123' } });

    expect(getByRole('alert').textContent).toContain(label);
    expect(queryByText('Total Invoiced')).toBeNull();
    expect(queryByText('No invoices')).toBeNull();
    expect(queryByText('No payments')).toBeNull();
  });

  it('still renders a genuine empty ledger as zero rather than an error', () => {
    summaryState.data = {
      totalInvoiced: 0, totalPaid: 0, totalBalance: 0,
      invoiceCount: 0, paymentCount: 0,
    };
    const { getByTestId, getByText, getAllByText, queryByRole } = wrap(<StudentFinancialSummary />);

    fireEvent.change(getByTestId('input'), { target: { value: 'stu-empty' } });

    expect(queryByRole('alert')).toBeNull();
    expect(getByText('Total Invoiced')).toBeTruthy();
    expect(getAllByText('No invoices')).toHaveLength(1);
    expect(getAllByText('No payments')).toHaveLength(1);
    expect(getByText('Credits for stu-empty')).toBeTruthy();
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
    invoicesState.data = [{
      id: 'inv-usd', invoice_number: 'INV-USD', total_amount: 50000, amount_paid: 30000,
      currency: 'USD', status: 'pending', due_date: '2026-08-01',
    }];
    const { getByTestId, getByText, getAllByText } = wrap(<StudentFinancialSummary />);

    // Setting a student id reveals the summary cards.
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-123' } });

    expect(getAllByText('$ 50,000')).toHaveLength(2);
    expect(getByText('$ 30,000')).toBeTruthy();
    expect(getByText('$ 20,000')).toBeTruthy();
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
      { id: 'inv-1', invoice_number: 'INV-001', total_amount: 45000, currency: 'USD', status: 'draft', due_date: '2026-08-01' },
    ];
    const { getByTestId, getByText } = wrap(<StudentFinancialSummary />);
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-123' } });

    expect(getByText('INV-001')).toBeTruthy();
    expect(getByText('$ 45,000')).toBeTruthy();
    invoicesState.data = [];
  });

  it('formats an NGN student ledger from stored invoice and payment currencies', () => {
    summaryState.data = {
      totalInvoiced: 15000,
      totalPaid: 5000,
      totalBalance: 10000,
      invoiceCount: 1,
      paymentCount: 1,
    };
    invoicesState.data = [{
      id: 'inv-ng', invoice_number: 'INV-NG', total_amount: 15000,
      amount_paid: 5000, currency: 'NGN', status: 'pending', due_date: '2026-08-01',
    }];
    paymentsState.data = [{
      id: 'pay-ng', amount: 5000, currency: 'NGN',
      payment_date: '2026-07-01', payment_method: 'bank_transfer',
    }];

    const { getByTestId, container } = wrap(<StudentFinancialSummary />);
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-ng' } });

    expect(container.textContent).toContain('₦ 15,000');
    expect(container.textContent).toContain('₦ 5,000');
    expect(container.textContent).not.toContain('$15,000');
    expect(container.textContent).not.toContain('KES');
  });

  it('does not attach one denomination to a mixed-currency aggregate', () => {
    summaryState.data = {
      totalInvoiced: 30000, totalPaid: 5000, totalBalance: 25000,
      invoiceCount: 2, paymentCount: 1,
    };
    invoicesState.data = [
      { id: 'inv-ng', invoice_number: 'INV-NG', total_amount: 10000, amount_paid: 0, currency: 'NGN', status: 'pending', due_date: '2026-08-01' },
      { id: 'inv-us', invoice_number: 'INV-US', total_amount: 20000, amount_paid: 5000, currency: 'USD', status: 'paid', due_date: '2026-08-01' },
    ];

    const { getByTestId, container } = wrap(<StudentFinancialSummary />);
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-mixed' } });

    expect(container.textContent?.match(/Mixed currencies/g)).toHaveLength(3);
    expect(container.textContent).toContain('₦ 10,000');
    expect(container.textContent).toContain('$ 20,000');
    expect(container.textContent).toContain('—');
  });

  it('does not use stale row currency when the summary ledger has changed', () => {
    summaryState.data = {
      totalInvoiced: 20000, totalPaid: 5000, totalBalance: 15000,
      invoiceCount: 2, paymentCount: 1,
    };
    invoicesState.data = [{
      id: 'inv-stale', invoice_number: 'INV-STALE', total_amount: 15000,
      amount_paid: 5000, currency: 'NGN', status: 'pending', due_date: '2026-08-01',
    }];

    const { getByTestId, container } = wrap(<StudentFinancialSummary />);
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-race' } });

    expect(container.textContent?.match(/Currency unavailable/g)).toHaveLength(3);
    expect(container.textContent).toContain('₦ 15,000');
    expect(container.textContent).toContain('—');
  });

  it('REGRESSION: accepts an exactly 100-row exhaustive ledger when it reconciles', () => {
    summaryState.data = {
      totalInvoiced: 100000, totalPaid: 0, totalBalance: 100000,
      invoiceCount: 100, paymentCount: 0,
    };
    invoicesState.data = Array.from({ length: 100 }, (_, index) => ({
      id: `inv-${index}`, invoice_number: `INV-${index}`, total_amount: 1000, amount_paid: 0,
      currency: 'NGN', status: 'pending', due_date: '2026-08-01',
    }));

    const { getByTestId, container } = wrap(<StudentFinancialSummary />);
    fireEvent.change(getByTestId('input'), { target: { value: 'stu-capped' } });

    expect(container.textContent?.match(/₦ 100,000/g)).toHaveLength(2);
    expect(container.textContent).toContain('₦ 0');
    expect(container.textContent).toContain('₦ 1,000');
    expect(container.textContent).toContain('0%');
  });
});
