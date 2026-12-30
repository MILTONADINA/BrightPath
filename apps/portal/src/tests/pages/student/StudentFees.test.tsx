import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Student', currency: 'KES' }, roles: [{ role: 'student' }], hasRole: () => false, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { queryState } = vi.hoisted(() => ({
  queryState: {
    student: { data: { id: 'stu1', user_id: 'u1' } as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn() },
    invoices: { data: [{ id: 'inv1', invoice_number: 'INV-001', total_amount: 5000, paid_amount: 2500, status: 'partial', due_date: '2025-06-01', description: 'Term 1 Fees', terms: { name: 'Term 1' }, academic_years: { name: '2025' } }] as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn() },
    payments: { data: [] as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  },
}));

const hookArgs = vi.hoisted(() => ({ invoices: vi.fn(), payments: vi.fn() }));

vi.mock('@/hooks/useStudentPortal', () => ({
  useStudentProfile: () => queryState.student,
  useStudentInvoices: (studentId: unknown) => { hookArgs.invoices(studentId); return queryState.invoices; },
  useStudentPayments: (invoices: unknown) => { hookArgs.payments(invoices); return queryState.payments; },
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="page-header"><h1>{title}</h1><p>{description}</p></div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: any) => (
    <div role="alert"><span>{title}</span><span>{message}</span><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/pages/student/StudentPaymentHistory', () => ({
  StudentPaymentHistory: ({ fallbackCurrency }: any) => (
    <div data-testid="payment-history" data-fallback-currency={fallbackCurrency ?? ''}>
      PaymentHistory
    </div>
  ),
}));

import StudentFees from '@/pages/student/StudentFees';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentFees', () => {
  beforeEach(() => {
    queryState.student = { data: { id: 'stu1', user_id: 'u1' }, isLoading: false, error: null, refetch: vi.fn() };
    queryState.invoices = {
      data: [{ id: 'inv1', invoice_number: 'INV-001', total_amount: 5000, paid_amount: 2500, currency: 'KES', status: 'partial', due_date: '2025-06-01', description: 'Term 1 Fees', terms: { name: 'Term 1' }, academic_years: { name: '2025' } }],
      isLoading: false, error: null, refetch: vi.fn(),
    };
    queryState.payments = { data: [], isLoading: false, error: null, refetch: vi.fn() };
  });

  it('reads invoices for the loaded student id and payments for exactly those invoices', () => {
    hookArgs.invoices.mockClear();
    hookArgs.payments.mockClear();
    const { getByText } = wrap(<StudentFees />);
    expect(hookArgs.invoices).toHaveBeenLastCalledWith('stu1');
    expect(hookArgs.payments).toHaveBeenLastCalledWith(queryState.invoices.data);
    expect(getByText('INV-001')).toBeInTheDocument();
  });

  it('renders page header', () => {
    const { getByTestId } = wrap(<StudentFees />);
    expect(getByTestId('page-header')).toBeTruthy();
  });

  it('renders My Fees title', () => {
    const { getByText } = wrap(<StudentFees />);
    expect(getByText('My Fees')).toBeTruthy();
  });

  it('renders invoice number', () => {
    const { getByText } = wrap(<StudentFees />);
    expect(getByText('INV-001')).toBeTruthy();
  });

  it('renders payment history component', () => {
    const { getByTestId } = wrap(<StudentFees />);
    expect(getByTestId('payment-history')).toBeTruthy();
  });

  it('renders fee statements section', () => {
    const { getByText } = wrap(<StudentFees />);
    expect(getByText('Fee Statements')).toBeTruthy();
  });

  it('distinguishes a profile read failure from a missing student and retries it', () => {
    queryState.student.error = new Error('profile outage');
    queryState.student.data = undefined;
    const { getByRole, getByText, queryByText } = wrap(<StudentFees />);

    expect(getByRole('alert').textContent).toContain('Unable to load student profile');
    expect(queryByText('Student profile not found. Please contact your administrator.')).toBeNull();
    expect(queryByText('INV-001')).toBeNull();
    fireEvent.click(getByText('Retry'));
    expect(queryState.student.refetch).toHaveBeenCalledTimes(1);
  });

  it('hides totals and history when the invoice request fails', () => {
    queryState.invoices.error = new Error('invoice outage');
    queryState.invoices.data = undefined;
    const { getByRole, getByText, queryByText } = wrap(<StudentFees />);

    expect(getByRole('alert').textContent).toContain('Unable to load invoices');
    expect(queryByText('Total Invoiced')).toBeNull();
    expect(queryByText('No invoices found.')).toBeNull();
    fireEvent.click(getByText('Retry'));
    expect(queryState.invoices.refetch).toHaveBeenCalledTimes(1);
  });

  it('hides totals and history when the payment request fails', () => {
    queryState.payments.error = new Error('payment outage');
    queryState.payments.data = undefined;
    const { getByRole, getByText, queryByTestId, queryByText } = wrap(<StudentFees />);

    expect(getByRole('alert').textContent).toContain('Unable to load payment history');
    expect(queryByText('Total Paid')).toBeNull();
    expect(queryByTestId('payment-history')).toBeNull();
    fireEvent.click(getByText('Retry'));
    expect(queryState.payments.refetch).toHaveBeenCalledTimes(1);
  });

  it('still renders a genuine empty invoice response as an empty zero ledger', () => {
    queryState.invoices.data = [];
    queryState.payments.data = [];
    const { getAllByText, getByText, queryByRole } = wrap(<StudentFees />);

    expect(queryByRole('alert')).toBeNull();
    expect(getByText('No invoices found.')).toBeTruthy();
    // A bare "0" — with no invoices there is no unit to name, and naming one
    // anyway is how "KSh" ended up on a Nigerian student's page.
    expect(getAllByText('0').length).toBeGreaterThan(0);
  });

  /**
   * The three tiles sum EVERY owing invoice, then labelled the sum with
   * `owing[0].currency`. Nothing filters the feed by currency —
   * invoice-list-where.helper adds only tenant_id + deleted_at — so a mixed set
   * really does reach this page, and it was rendered as one cross-currency
   * number in whichever unit happened to sort first.
   */
  it('REGRESSION: refuses to sum across currencies under one label', () => {
    queryState.invoices.data = [
      { id: 'a', invoice_number: 'A', total_amount: 300000, paid_amount: 0, currency: 'KES', status: 'pending' },
      { id: 'b', invoice_number: 'B', total_amount: 10000, paid_amount: 0, currency: 'USD', status: 'pending' },
    ];
    const { getAllByText, queryByText } = wrap(<StudentFees />);

    expect(getAllByText('Mixed currencies').length).toBe(3);
    expect(queryByText('KES 310,000')).toBeNull();
    expect(queryByText('USD 310,000')).toBeNull();
  });

  it('labels a single-currency ledger with that currency', () => {
    queryState.invoices.data = [
      { id: 'a', invoice_number: 'A', total_amount: 3000, paid_amount: 1000, currency: 'NGN', status: 'partial' },
      { id: 'b', invoice_number: 'B', total_amount: 2000, paid_amount: 0, currency: 'NGN', status: 'pending' },
    ];
    const { getAllByText, getByTestId } = wrap(<StudentFees />);

    // getAllByText: the invoice TABLE below repeats some of these figures.
    expect(getAllByText('NGN 5000.00').length).toBeGreaterThan(0); // invoiced
    expect(getAllByText('NGN 1000.00').length).toBeGreaterThan(0); // paid
    expect(getAllByText('NGN 4000.00').length).toBeGreaterThan(0); // outstanding
    // The payment list is told the ledger unit only as a FALLBACK; each row
    // still labels itself from payments.currency.
    expect(
      getByTestId('payment-history').getAttribute('data-fallback-currency'),
    ).toBe('NGN');
  });

  it('REGRESSION: subtracts Decimal strings in minor units without float residue', () => {
    queryState.invoices.data = [
      { id: 'a', invoice_number: 'A', total_amount: '100.30', paid_amount: '100.20', currency: 'KES', status: 'partial' },
    ];
    const { getAllByText, queryByText } = wrap(<StudentFees />);

    expect(getAllByText('KES 0.10').length).toBeGreaterThan(0);
    expect(queryByText(/0\.099999/)).toBeNull();
  });

  it('gives the payment list no fallback unit when the ledger is mixed', () => {
    queryState.invoices.data = [
      { id: 'a', invoice_number: 'A', total_amount: 1, paid_amount: 0, currency: 'KES', status: 'pending' },
      { id: 'b', invoice_number: 'B', total_amount: 1, paid_amount: 0, currency: 'USD', status: 'pending' },
    ];
    const { getByTestId } = wrap(<StudentFees />);
    expect(
      getByTestId('payment-history').getAttribute('data-fallback-currency'),
    ).toBe('');
  });
});

describe('StudentFees loading state', () => {
  it('renders skeletons and no ledger, totals or history while the profile loads', () => {
    queryState.student = { data: undefined, isLoading: true, error: null, refetch: vi.fn() };
    queryState.invoices = { data: undefined, isLoading: false, error: null, refetch: vi.fn() };
    queryState.payments = { data: undefined, isLoading: false, error: null, refetch: vi.fn() };
    const { getAllByTestId, queryByTestId, queryByText } = wrap(<StudentFees />);
    expect(getAllByTestId('skeleton').length).toBeGreaterThanOrEqual(4);
    expect(queryByTestId('page-header')).not.toBeInTheDocument();
    expect(queryByTestId('payment-history')).not.toBeInTheDocument();
    expect(queryByText('INV-001')).not.toBeInTheDocument();
  });
});
