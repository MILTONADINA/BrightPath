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

// This stub used to be `(n) => `KES ${n}`` — one argument, so it DROPPED the
// unit and every "KES …" assertion below was true no matter what the table
// asked for. A stub must honour the signature of what it replaces.
vi.mock('@/lib/utils', () => ({
  formatCurrency: (n: number, currency = 'KES') => `${currency} ${n}`
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

const receiptMutate = vi.fn();
vi.mock('@/hooks/usePdf', () => ({
  useGenerateReceiptPDF: () => ({ mutate: receiptMutate, isPending: false }),
}));

import { InvoicesTable, PaymentHistoryTable } from '@/pages/parent/ChildFeesComponents';
import { getStatusIcon, getStatusBadgeVariant } from '@/pages/parent/ChildFeesComponents.helpers';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('InvoicesTable', () => {
  it('with the invoices prop omitted shows the no-invoices message and no table', () => {
    const { getByText, queryByTestId, queryAllByTestId } = wrap(<InvoicesTable isLoading={false} />);
    expect(getByText('No invoices found for this student.')).toBeTruthy();
    expect(queryByTestId('table')).toBeNull();
    expect(queryAllByTestId('skeleton')).toHaveLength(0);
  });

  it('shows skeletons when loading', () => {
    const { getAllByTestId } = wrap(<InvoicesTable isLoading={true} />);
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('shows empty alert when no invoices', () => {
    const { getByTestId } = wrap(<InvoicesTable isLoading={false} invoices={[]} />);
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('renders table when invoices are provided', () => {
    const invoices = [{
      id: 'inv1',
      invoice_number: 'INV-001',
      description: 'Term 1 Fees',
      due_date: '2025-03-01',
      total_amount: '5000.00',
      paid_amount: '2500.00',
      status: 'partial',
      terms: { name: 'Term 1' },
      academic_years: { name: '2025' }
    }];
    const { getByTestId } = wrap(<InvoicesTable isLoading={false} invoices={invoices} childName="John Doe" />);
    expect(getByTestId('table')).toBeTruthy();
  });

  // R25-02: a part-paid invoice must render the REAL Paid and Balance, never 0 /
  // full-total. formatCurrency is mocked to echo `${currency} ${n}`, so we can
  // assert the exact money strings appear in the table.
  it('renders the real Paid and Balance for a part-paid invoice (R25-02)', () => {
    const invoices = [{
      id: 'inv1',
      invoice_number: 'INV-001',
      description: 'Term 1 Fees',
      due_date: '2025-03-01',
      total_amount: '5000.00',
      paid_amount: '2000.00',
      // GET /finance/students/:id/invoices selects no columns — it `include`s
      // relations — so every invoice scalar, currency among them, is on the
      // wire. The fixture states it because the real payload does.
      currency: 'KES',
      status: 'partial',
    }];
    const { getByText, queryByText } = wrap(
      <InvoicesTable isLoading={false} invoices={invoices} childName="John Doe" />,
    );
    // Amount, Paid and Balance cells render the real figures.
    expect(getByText('KES 5000.00')).toBeTruthy(); // total
    expect(getByText('KES 2000.00')).toBeTruthy(); // paid (would be "KES 0.00" if mis-read)
    expect(getByText('KES 3000.00')).toBeTruthy(); // balance = total - paid
    // Regression guard: Paid must not collapse to 0 and Balance must not be the
    // full face value.
    expect(queryByText('KES 0.00')).toBeNull();
  });

  /**
   * `invoices.currency` is `VARCHAR(3) DEFAULT 'KES'`. These three cells called
   * formatCurrency with ONE argument, so a Nigerian school's fee statement was
   * labelled "KSh" — while the summary tiles on the very same page already read
   * `invoice.currency`. The field was even declared on this component's own
   * Invoice interface and never read.
   */
  it("REGRESSION: labels each row in the INVOICE's own currency", () => {
    const invoices = [{
      id: 'inv-ngn',
      invoice_number: 'INV-NGN',
      total_amount: '5000.00',
      paid_amount: '2000.00',
      currency: 'NGN',
      status: 'partial',
    }];
    const { getByText, queryByText } = wrap(
      <InvoicesTable isLoading={false} invoices={invoices} childName="Ada" />,
    );
    expect(getByText('NGN 5000.00')).toBeTruthy();
    expect(getByText('NGN 2000.00')).toBeTruthy();
    expect(getByText('NGN 3000.00')).toBeTruthy();
    expect(queryByText('KES 5000.00')).toBeNull();
  });

  it('treats a stored NULL currency as the legacy KES default', () => {
    const invoices = [{
      id: 'inv-legacy',
      invoice_number: 'INV-LEGACY',
      total_amount: '100.00',
      paid_amount: '0.00',
      currency: null,
      status: 'pending',
    }];
    const { getAllByText, getByText } = wrap(
      <InvoicesTable isLoading={false} invoices={invoices} childName="Ada" />,
    );
    // total and balance are both 100 (nothing paid).
    expect(getAllByText('KES 100.00')).toHaveLength(2);
    expect(getByText('KES 0.00')).toBeTruthy();
  });

  it('fails closed rather than inventing a unit when the field is absent', () => {
    const invoices = [{
      id: 'inv-nofield',
      invoice_number: 'INV-NOFIELD',
      total_amount: '100.00',
      paid_amount: '0.00',
      status: 'pending',
    }];
    const { getAllByText, queryByText } = wrap(
      <InvoicesTable isLoading={false} invoices={invoices} childName="Ada" />,
    );
    expect(getAllByText('Currency unavailable').length).toBeGreaterThan(0);
    expect(queryByText('KES 100.00')).toBeNull();
  });
});

describe('PaymentHistoryTable', () => {
  it('with the payments prop omitted shows the no-payment-history message and no table', () => {
    const { getByText, queryByTestId, queryAllByTestId } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={false} />);
    expect(getByText('No payment history found.')).toBeTruthy();
    expect(queryByTestId('table')).toBeNull();
    expect(queryAllByTestId('skeleton')).toHaveLength(0);
  });

  it('shows skeletons when loading', () => {
    const { getAllByTestId } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={true} />);
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('shows empty alert when no payments', () => {
    const { getByTestId } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={false} payments={[]} />);
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('renders payment rows when payments provided', () => {
    const payments = [{
      id: 'p1',
      payment_date: '2025-02-15',
      created_at: '2025-02-15',
      payment_method: 'mpesa',
      payment_reference: 'REF123',
      amount: '2500.00',
      // payments.currency is its own column, not the invoice's.
      currency: 'KES',
      status: 'completed',
      invoices: { invoice_number: 'INV-001', notes: 'Term 1' }
    }];
    const { getByTestId } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={false} payments={payments} />);
    expect(getByTestId('table')).toBeTruthy();
  });

  // The Date cell must show the actual business payment_date, not the row's
  // created_at, and the invoice sub-line reads invoices.notes (backend shape).
  it('shows the payment_date and invoice notes sub-line', () => {
    const payments = [{
      id: 'p1',
      payment_date: '2025-02-15',
      created_at: '2025-05-30',
      payment_method: 'mpesa',
      payment_reference: 'REF123',
      amount: '2500.00',
      status: 'completed',
      invoices: { invoice_number: 'INV-001', notes: 'Term 1 tuition' }
    }];
    const { getByText, queryByText } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={false} payments={payments} />);
    expect(getByText('Feb 15, 2025')).toBeTruthy();
    expect(queryByText('May 30, 2025')).toBeNull();
    expect(getByText('Term 1 tuition')).toBeTruthy();
  });

  // payments.payment_date is @db.Date, so Prisma puts the UTC-midnight instant
  // "2025-02-15T00:00:00.000Z" on the wire (see GET /finance/payments/by-invoices
  // -> payments-query.service.findByInvoiceIds, which returns raw rows). The
  // calendar date must survive a viewer WEST of UTC — before the fix this cell
  // read "Feb 14, 2025" for every parent in Cape Verde or the Americas.
  it('renders payment_date as a calendar date west of UTC', () => {
    const previousTimezone = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    process.env.TZ = 'America/Chicago';
    try {
      const payments = [{
        id: 'p4',
        payment_date: '2025-02-15T00:00:00.000Z',
        created_at: '2025-02-16T04:00:00.000Z',
        payment_method: 'mpesa',
        amount: '2500.00',
        status: 'completed',
      }];
      const { getByText, queryByText } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={false} payments={payments} />);
      expect(getByText('Feb 15, 2025')).toBeTruthy();
      expect(queryByText('Feb 14, 2025')).toBeNull();
    } finally {
      process.env.TZ = previousTimezone;
    }
  });

  // Falls back to created_at only when payment_date is absent. created_at is
  // payments.created_at (@db.Timestamptz(6)) — a real instant, NOT a calendar
  // date — so it is rendered in the viewer's own zone. The zone is pinned here
  // because the previous fixture ('2025-05-30', a shape a timestamptz column
  // never puts on the wire) only matched east of UTC.
  it('falls back to created_at when payment_date is missing', () => {
    const previousTimezone = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    process.env.TZ = 'Africa/Nairobi';
    try {
      const payments = [{
        id: 'p3',
        created_at: '2025-05-30T09:15:00.000Z', // 12:15 on 30 May in Nairobi
        payment_method: 'mpesa',
        amount: '2500.00',
        status: 'completed',
      }];
      const { getByText } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={false} payments={payments} />);
      expect(getByText('May 30, 2025')).toBeTruthy();
    } finally {
      process.env.TZ = previousTimezone;
    }
  });

  // Dead-UI fix: the parent-facing "Receipt" button must invoke the receipt-PDF
  // hook with the row's payment id (was previously an inert no-op).
  it('downloads the receipt for a completed payment when clicked', () => {
    receiptMutate.mockClear();
    const payments = [{
      id: 'p1',
      payment_date: '2025-02-15',
      created_at: '2025-02-15',
      payment_method: 'mpesa',
      payment_reference: 'REF123',
      amount: '2500.00',
      status: 'completed',
      invoices: { invoice_number: 'INV-001', notes: 'Term 1' }
    }];
    const { getAllByTestId } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={false} payments={payments} />);
    const receiptButtons = getAllByTestId('button');
    const completedBtn = receiptButtons[receiptButtons.length - 1];
    expect((completedBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(completedBtn);
    expect(receiptMutate).toHaveBeenCalledWith({ paymentId: 'p1', studentId: 'stu-1' });
  });

  // Receipts are only valid for completed payments — the button is disabled and
  // does not fire the mutation for a pending payment.
  it('disables the receipt button for a non-completed payment', () => {
    receiptMutate.mockClear();
    const payments = [{
      id: 'p2',
      created_at: '2025-02-15',
      payment_method: 'mpesa',
      amount: '2500.00',
      status: 'pending',
    }];
    const { getAllByTestId } = wrap(<PaymentHistoryTable studentId="stu-1" isLoading={false} payments={payments} />);
    const receiptButtons = getAllByTestId('button');
    const pendingBtn = receiptButtons[receiptButtons.length - 1];
    expect((pendingBtn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(pendingBtn);
    expect(receiptMutate).not.toHaveBeenCalled();
  });
});

describe('getStatusIcon', () => {
  it('returns an element for known statuses', () => {
    expect(getStatusIcon('paid')).toBeTruthy();
    expect(getStatusIcon('partial')).toBeTruthy();
    expect(getStatusIcon('pending')).toBeTruthy();
    expect(getStatusIcon('overdue')).toBeTruthy();
  });

  it('returns default icon for unknown status', () => {
    expect(getStatusIcon('unknown')).toBeTruthy();
  });
});

describe('getStatusBadgeVariant', () => {
  it('returns correct variants', () => {
    expect(getStatusBadgeVariant('paid')).toBe('default');
    expect(getStatusBadgeVariant('partial')).toBe('secondary');
    expect(getStatusBadgeVariant('overdue')).toBe('destructive');
    expect(getStatusBadgeVariant('pending')).toBe('outline');
  });
});
