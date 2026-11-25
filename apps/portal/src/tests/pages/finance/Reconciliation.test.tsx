import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/finance', () => ({
  fetchUnmatchedPayments: vi.fn(),
  fetchUnpaidInvoices: vi.fn(),
  fetchStudentInvoicesForMatch: vi.fn(),
  matchPaymentToInvoice: vi.fn()
}));

// This stub was `(value) => `KES ${value}`` — one argument, so it DROPPED the
// unit and hard-coded the very literal the page was wrong about.
vi.mock('@/lib/utils', () => ({
  formatCurrency: (value: number, currency = 'KES') => `${currency} ${value}`,
}));

const tenant = vi.hoisted(() => ({ timezone: 'Africa/Nairobi' }));
const tenantApi = vi.hoisted(() => ({
  getTenantIdFromAuth: vi.fn(),
  fetchTenantConfigTable: vi.fn(),
}));
vi.mock('@/lib/api/tenant', () => tenantApi);

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" role={props.role} {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/pages/finance/MatchPaymentDialog', () => ({
  MatchPaymentDialog: (props: any) => <div data-testid="MatchPaymentDialog">{props.children || 'MatchPaymentDialog'}</div>
}));

import Reconciliation from '@/pages/finance/Reconciliation';
import { fetchUnmatchedPayments, fetchUnpaidInvoices } from '@/lib/api/finance';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

const payment = {
  id: 'payment-outage-guard',
  receipt_number: 'PAY-TAGGED-101',
  payment_method: 'mpesa',
  amount: 4100,
  payment_date: '2026-08-01T10:00:00.000Z',
  payment_reference: 'MPESA-TAGGED',
  student_id: 'student-1',
  currency: 'KES',
  students: { first_name: 'Amina', last_name: 'Guard', admission_number: 'ADM-TAG' },
};

const invoice = {
  id: 'invoice-outage-guard',
  invoice_number: 'INV-TAGGED-202',
  status: 'partial',
  total_amount: 8000,
  amount_paid: 3900,
  balance: 4100,
  due_date: '2026-08-20T00:00:00.000Z',
  currency: 'KES',
  students: { first_name: 'Amina', last_name: 'Guard', admission_number: 'ADM-TAG' },
};

describe('Reconciliation', () => {
  beforeEach(() => {
    vi.mocked(fetchUnmatchedPayments).mockReset();
    vi.mocked(fetchUnpaidInvoices).mockReset();
    tenantApi.getTenantIdFromAuth.mockReset().mockResolvedValue('t1');
    tenantApi.fetchTenantConfigTable.mockReset().mockImplementation(async () => ({
      id: 't1',
      tenant_id: 't1',
      // The actual detailed-config wire contract is FLAT. Keep this page test
      // on that shape so it cannot bless a locale object the server never sends.
      timezone: tenant.timezone,
      language: 'en',
      date_format: 'DD/MM/YYYY',
      currency: 'KES',
    }));
  });

  it('renders a retryable payments error without declaring the failed ledger reconciled', async () => {
    vi.mocked(fetchUnmatchedPayments).mockRejectedValue(new Error('payments offline'));
    vi.mocked(fetchUnpaidInvoices).mockResolvedValue([]);

    wrap(<Reconciliation />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load unmatched payments');
    expect(screen.queryByText('All Reconciled')).not.toBeInTheDocument();
    expect(screen.queryByText('All payments have been matched to invoices.')).not.toBeInTheDocument();
    expect(screen.queryByText('0 Unmatched Payments')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry unmatched payments' }));
    await waitFor(() => expect(fetchUnmatchedPayments).toHaveBeenCalledTimes(2));
  });

  // FR-028 R6: POST /finance/reconciliation/auto-match is DISABLE-SPEC
  // (automatic allocation is off by default, FR-013). The page keeps its read
  // views but must offer no bulk Auto-Match action — restoring the button must
  // fail this spec.
  it('offers no Auto-Match action while the reconciliation lists stay readable', async () => {
    vi.mocked(fetchUnmatchedPayments).mockResolvedValue([payment] as never);
    vi.mocked(fetchUnpaidInvoices).mockResolvedValue([invoice] as never);

    wrap(<Reconciliation />);

    expect(await screen.findByText('PAY-TAGGED-101')).toBeInTheDocument();
    expect(screen.getByText('INV-TAGGED-202')).toBeInTheDocument();
    expect(screen.queryByText('Auto-Match')).not.toBeInTheDocument();
    expect(screen.queryByText('Matching...')).not.toBeInTheDocument();
  });

  it('preserves the genuine empty-ledger success state', async () => {
    vi.mocked(fetchUnmatchedPayments).mockResolvedValue([]);
    vi.mocked(fetchUnpaidInvoices).mockResolvedValue([]);

    wrap(<Reconciliation />);

    expect(await screen.findByText('All Reconciled')).toBeInTheDocument();
    expect(screen.getByText('0 Unmatched Payments')).toBeInTheDocument();
    expect(screen.getByText('0 Unpaid Invoices')).toBeInTheDocument();
    expect(screen.getByText('All payments have been matched to invoices.')).toBeInTheDocument();
    expect(screen.getByText('All invoices have been fully paid.')).toBeInTheDocument();
    expect(screen.queryByText(/Unable to load/)).not.toBeInTheDocument();
  });

  it('preserves tagged payment and invoice rows with truthful counts', async () => {
    vi.mocked(fetchUnmatchedPayments).mockResolvedValue([payment] as never);
    vi.mocked(fetchUnpaidInvoices).mockResolvedValue([invoice] as never);

    wrap(<Reconciliation />);

    expect(await screen.findByText('PAY-TAGGED-101')).toBeInTheDocument();
    expect(screen.getByText('INV-TAGGED-202')).toBeInTheDocument();
    expect(screen.getByText('1 Unmatched Payments')).toBeInTheDocument();
    expect(screen.getByText('1 Unpaid Invoices')).toBeInTheDocument();
    expect(screen.queryByText('All Reconciled')).not.toBeInTheDocument();
  });

  /**
   * Reconciliation is where an unlabelled amount is most dangerous: the whole
   * screen exists to decide whether a receipt settles an invoice. A UGX
   * payment of 4,100 against a KES invoice balance of 4,100 looks like a
   * perfect match when both are printed "KSh".
   */
  it("REGRESSION: labels each row in its OWN currency, not a KSh default", async () => {
    vi.mocked(fetchUnmatchedPayments).mockResolvedValue([
      { ...payment, currency: 'UGX' },
    ] as never);
    vi.mocked(fetchUnpaidInvoices).mockResolvedValue([
      { ...invoice, currency: 'KES' },
    ] as never);

    wrap(<Reconciliation />);

    expect(await screen.findByText('UGX 4100.00')).toBeInTheDocument();
    expect(screen.getByText(/Balance: KES 4100\.00/)).toBeInTheDocument();
    // The payment must NOT be dressed as the invoice's unit.
    expect(screen.queryByText('KES 4100.00')).not.toBeInTheDocument();
  });

  /**
   * INV-TRUTH-002: `/finance/invoices/unpaid` returns the raw Prisma row and
   * `invoices.balance` has no DEFAULT or generated expression, so an untouched
   * row carries NULL. `invoice.balance || 0` printed "Balance: KES 0" for a row
   * this very list titles "Unpaid Invoices" — a settled-looking figure on the
   * screen whose whole job is deciding what is still owed.
   */
  it('REGRESSION: derives the outstanding balance when the stored column is NULL', async () => {
    vi.mocked(fetchUnmatchedPayments).mockResolvedValue([] as never);
    vi.mocked(fetchUnpaidInvoices).mockResolvedValue([
      { ...invoice, balance: null },
    ] as never);

    wrap(<Reconciliation />);

    expect(await screen.findByText(/Balance: KES 4100\.00/)).toBeInTheDocument();
    expect(screen.queryByText(/Balance: KES 0\.00/)).not.toBeInTheDocument();
  });

  it('treats a stored NULL currency as the legacy KES row it is', async () => {
    vi.mocked(fetchUnmatchedPayments).mockResolvedValue([
      { ...payment, currency: null },
    ] as never);
    vi.mocked(fetchUnpaidInvoices).mockResolvedValue([] as never);

    wrap(<Reconciliation />);
    expect(await screen.findByText('KES 4100.00')).toBeInTheDocument();
  });

  /**
   * REGRESSION (R113-26): the flag was `new Date(invoice.due_date) < new Date()`.
   * `invoices.due_date` is `@db.Date`, so Prisma serialises it as UTC midnight
   * and that comparison turned true the instant UTC rolled over — 03:00 in
   * Nairobi, 01:00 in Lagos. A bursar reconciling ON the due date saw every
   * due-today invoice stamped "Overdue" for the whole local business day, on the
   * one screen whose entire job is deciding whether a receipt settles an
   * invoice. The server never agreed: finance-dashboard.service.ts filters
   * `due_date: { lt: startOfTenantLocalDay(...) }`.
   */
  describe('REGRESSION: "Overdue" waits for the tenant\'s due DAY to pass', () => {
    // 00:30 UTC on the 21st is 03:30 ON the 21st in Nairobi (UTC+3).
    const AT_0030_UTC = new Date('2026-08-21T00:30:00.000Z');

    afterEach(() => {
      vi.useRealTimers();
      tenant.timezone = 'Africa/Nairobi';
    });

    it('does not stamp an invoice due today Overdue east of UTC', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      vi.setSystemTime(AT_0030_UTC);
      vi.mocked(fetchUnmatchedPayments).mockResolvedValue([] as never);
      vi.mocked(fetchUnpaidInvoices).mockResolvedValue([
        { ...invoice, due_date: '2026-08-21T00:00:00.000Z' },
      ] as never);

      wrap(<Reconciliation />);

      expect(await screen.findByText('INV-TAGGED-202')).toBeInTheDocument();
      expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
    });

    it('still stamps an invoice whose due DAY has passed', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      vi.setSystemTime(AT_0030_UTC);
      vi.mocked(fetchUnmatchedPayments).mockResolvedValue([] as never);
      vi.mocked(fetchUnpaidInvoices).mockResolvedValue([
        { ...invoice, due_date: '2026-08-20T00:00:00.000Z' },
      ] as never);

      wrap(<Reconciliation />);

      expect(await screen.findByText('INV-TAGGED-202')).toBeInTheDocument();
      expect(screen.getByText('Overdue')).toBeInTheDocument();
    });

    it('uses the flat tenant timezone payload instead of the Nairobi default', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      vi.setSystemTime(new Date('2026-08-20T21:30:00.000Z'));
      tenant.timezone = 'Africa/Lagos'; // still Aug 20; Nairobi is already Aug 21
      vi.mocked(fetchUnmatchedPayments).mockResolvedValue([] as never);
      vi.mocked(fetchUnpaidInvoices).mockResolvedValue([
        { ...invoice, due_date: '2026-08-20T00:00:00.000Z' },
      ] as never);

      wrap(<Reconciliation />);

      expect(await screen.findByText('INV-TAGGED-202')).toBeInTheDocument();
      // R121-3 — INV-TIME-001: a Lagos due-today invoice is still current.
      await waitFor(() => expect(tenantApi.fetchTenantConfigTable).toHaveBeenCalled());
      expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
    });
  });
});
