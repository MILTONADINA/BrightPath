vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mutable so a test can change the tenant's denomination without a second
// copy of this mock tree.
const money = vi.hoisted(() => ({ currency: 'KES' as string | null }));

// Same trick for the outstanding row's due date, so the overdue-label tests can
// move the invoice around the tenant's calendar day without a second mock tree.
const outstanding = vi.hoisted(() => ({ due_date: '2025-12-31' as string | null }));
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Finance data unavailable</button>,
}));

vi.mock('@/hooks/useBursar', () => ({
  useBursarStats: () => ({
    data: {
      currency: money.currency,
      totalExpected: 1000000,
      totalCollected: 720000,
      outstanding: 280000,
      todayCollections: 45000,
      collectionRate: 72,
      paidInvoices: 85,
      pendingInvoices: 12,
    },
    isLoading: false,
    error: reads.error,
    refetch: reads.refetch,
  }),
  useRecentPayments: () => ({
    data: [
      {
        id: 'p1',
        amount: 15000,
        currency: money.currency,
        payment_method: 'mpesa',
        reference_number: 'MP123',
        created_at: '2026-04-01T10:00:00Z',
        students: { first_name: 'Alice', last_name: 'Kamau', admission_number: 'ADM001' },
      },
    ],
    error: reads.error,
    refetch: reads.refetch,
  }),
  // R24-01: rows carry total_amount / paid_amount (mapped at the api boundary
  // from the backend total_amount / amount_paid columns). The dashboard balance
  // = total_amount - paid_amount must render a real, non-zero figure.
  useOutstandingAccounts: () => ({
    data: [
      {
        id: 'inv1',
        currency: money.currency,
        total_amount: 30000,
        paid_amount: 10000,
        due_date: outstanding.due_date,
        students: { first_name: 'Bob', last_name: 'Osei', admission_number: 'ADM002' },
      },
    ],
    error: reads.error,
    refetch: reads.refetch,
  }),
  useSendPaymentReminder: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

import BursarDashboard from '@/pages/support/bursar/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BursarDashboard', () => {
  afterEach(() => {
    reads.error = null;
    reads.refetch.mockClear();
  });

  // INV-TRUTH-001: a rejected outstanding-account read previously reached the
  // green "All fees collected" branch, while rejected KPIs rendered as zero.
  it('renders a retryable error instead of financial zero/success claims', () => {
    reads.error = new Error('finance offline');
    const { getByTestId, queryByText } = wrap(<BursarDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    expect(queryByText('All fees collected')).toBeNull();
    expect(queryByText('Total Expected')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<BursarDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<BursarDashboard />);
    expect(getByText('Bursar Dashboard')).toBeTruthy();
  });

  it('renders stat card labels', () => {
    const { getByText, getAllByText } = wrap(<BursarDashboard />);
    expect(getByText('Total Expected')).toBeTruthy();
    expect(getByText('Collected')).toBeTruthy();
    // "Outstanding" appears in stat card and tab trigger
    expect(getAllByText('Outstanding').length).toBeGreaterThan(0);
    expect(getByText("Today's Collections")).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<BursarDashboard />);
    expect(getByTestId('tab-overview')).toBeTruthy();
    expect(getByTestId('tab-outstanding')).toBeTruthy();
    expect(getByTestId('tab-reports')).toBeTruthy();
  });

  it('renders recent payment data', () => {
    const { getByText } = wrap(<BursarDashboard />);
    expect(getByText('Alice Kamau')).toBeTruthy();
  });

  it('renders outstanding account data', () => {
    const { getByText } = wrap(<BursarDashboard />);
    expect(getByText('Bob Osei')).toBeTruthy();
  });

  // R24-01 regression: the outstanding balance must be the real
  // total_amount - paid_amount (30000 - 10000 = 20000), not 0, and the paid
  // figure must reflect paid_amount (10000) rather than rendering 0.
  it('renders a non-zero outstanding balance from total_amount/paid_amount', () => {
    const { getByText } = wrap(<BursarDashboard />);
    // Formatted from the ROW's own currency column (KES here), not from a
    // hard-coded en-KE formatter.
    expect(getByText('KSh 20,000')).toBeTruthy();
    expect(getByText('Paid: KSh 10,000')).toBeTruthy();
  });

  it('renders Export button', () => {
    const { getByText } = wrap(<BursarDashboard />);
    expect(getByText('Export')).toBeTruthy();
  });

  it('renders Record Payment button', () => {
    const { getByText } = wrap(<BursarDashboard />);
    expect(getByText('Record Payment')).toBeTruthy();
  });

  it('renders collection progress', () => {
    const { getByText } = wrap(<BursarDashboard />);
    expect(getByText('Collection Progress')).toBeTruthy();
  });

  // The page hard-coded `new Intl.NumberFormat("en-KE", { currency: "KES" })`
  // for every figure, while /financial/stats narrows its aggregate to the
  // TENANT's configured currency. A Nigerian school's naira totals were
  // rendered "KSh" — the wrong unit on every fee number on the page.
  describe('REGRESSION: labels the unit the backend actually summed', () => {
    afterEach(() => {
      money.currency = 'KES';
    });

    it('renders a naira tenant in naira, not shillings', () => {
      money.currency = 'NGN';
      const { getAllByText, queryAllByText } = wrap(<BursarDashboard />);
      expect(getAllByText('₦ 1,000,000').length).toBeGreaterThan(0);
      expect(queryAllByText(/KSh/)).toHaveLength(0);
    });

    it('falls back to the tenant config when the backend sent no currency', () => {
      // `null` means "the backend did not say" — the page must not invent KES
      // out of thin air; it uses the tenant's configured formatter instead.
      money.currency = null;
      const { getAllByText } = wrap(<BursarDashboard />);
      expect(getAllByText(/1,000,000/).length).toBeGreaterThan(0);
    });
  });

  /**
   * REGRESSION (R113-24): the row predicate was
   * `new Date(account.due_date) < new Date()`. `invoices.due_date` is `@db.Date`,
   * so Prisma serialises it as UTC midnight and that comparison turned true the
   * moment UTC rolled over — 03:00 in Nairobi, 01:00 in Lagos. Every tenant east
   * of UTC saw an invoice due TODAY labelled "(Overdue)" and painted red for its
   * entire working day, while the server's own rule
   * (`due_date: { lt: startOfTenantLocalDay(...) }`) still counted it current.
   */
  describe('REGRESSION: an invoice due TODAY is not overdue in the tenant zone', () => {
    // Tenant default zone is Africa/Nairobi (UTC+3): 00:30 UTC on the 21st is
    // 03:30 ON the 21st there — hours INTO the due date, not past it.
    const AT_0030_UTC = new Date('2026-08-21T00:30:00.000Z');

    afterEach(() => {
      vi.useRealTimers();
      outstanding.due_date = '2025-12-31';
    });

    it('does not label an invoice due today "(Overdue)"', () => {
      vi.useFakeTimers();
      vi.setSystemTime(AT_0030_UTC);
      outstanding.due_date = '2026-08-21T00:00:00.000Z';

      const { queryByText } = wrap(<BursarDashboard />);
      expect(queryByText(/\(Overdue\)/)).toBeNull();
    });

    it('still labels an invoice whose due DAY has passed "(Overdue)"', () => {
      vi.useFakeTimers();
      vi.setSystemTime(AT_0030_UTC);
      outstanding.due_date = '2026-08-20T00:00:00.000Z';

      const { getByText } = wrap(<BursarDashboard />);
      expect(getByText(/\(Overdue\)/)).toBeTruthy();
    });
  });
});
