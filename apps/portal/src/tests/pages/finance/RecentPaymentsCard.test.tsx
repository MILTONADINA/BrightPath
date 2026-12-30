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

// This stub was `formatCurrency: vi.fn()` — it returned UNDEFINED, so no
// assertion about a rendered amount (or its unit) was even possible. It now
// honours the real signature: (amount, currency = "KES").
vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency = 'KES') =>
    `${currency} ${amount.toLocaleString()}`,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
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

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

import { RecentPaymentsCard } from '@/pages/finance/RecentPaymentsCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RecentPaymentsCard', () => {
  it('shows "No payments yet" for an empty list and View All calls onViewAll', () => {
    const onViewAll = vi.fn();
    const { getByText, queryByTestId } = wrap(<RecentPaymentsCard payments={[]} error={null} onViewAll={onViewAll} />);
    expect(getByText('Recent Payments')).toBeInTheDocument();
    expect(getByText('No payments yet')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).not.toBeInTheDocument();
    fireEvent.click(getByText('View All'));
    expect(onViewAll).toHaveBeenCalledTimes(1);
  });

  it('shows the load-failure state instead of rows or the empty message when the read errors', () => {
    const { getByTestId, queryByText } = wrap(
      <RecentPaymentsCard payments={[{ id: 'p1', amount: '10.00', currency: 'KES' }]} error={new Error('offline')} onViewAll={vi.fn()} />
    );
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load payments');
    expect(queryByText('No payments yet')).not.toBeInTheDocument();
    expect(queryByText('Unknown Student')).not.toBeInTheDocument();
  });

  it('renders the flat student name, payment_method, and linked invoice number', () => {
    const payments = [
      {
        id: 'p1',
        amount: 5000,
        payment_method: 'mpesa',
        payment_date: '2026-06-01T00:00:00.000Z',
        students: { first_name: 'Ada', last_name: 'Lovelace' },
        invoices: { invoice_number: 'INV-001' },
      },
    ];
    const { getByText } = wrap(
      <RecentPaymentsCard payments={payments as any} error={undefined as any} onViewAll={() => {}} />,
    );
    // Backend returns flat student fields (not students.profiles.full_name).
    expect(getByText('Ada Lovelace')).toBeTruthy();
    // Method comes from payment_method (not payment.method).
    expect(getByText('mpesa')).toBeTruthy();
    // Invoice number now comes through the included relation.
    expect(getByText(/INV-001/)).toBeTruthy();
  });

  it('falls back to "Unknown Student"/"N/A" when relations are absent', () => {
    const payments = [
      { id: 'p2', amount: 1000, payment_method: null, payment_date: '2026-06-02T00:00:00.000Z' },
    ];
    const { getByText } = wrap(
      <RecentPaymentsCard payments={payments as any} error={undefined as any} onViewAll={() => {}} />,
    );
    expect(getByText('Unknown Student')).toBeTruthy();
    expect(getByText(/N\/A/)).toBeTruthy();
  });

  /**
   * `payments.currency` is its own VARCHAR(3) column and this card is not
   * currency-filtered anywhere on its path, yet every amount was rendered by
   * `formatCurrency(paymentAmount)` — the one-argument form, whose default is
   * KES. A Nigerian school's receipts were labelled in Kenyan shillings.
   */
  it("REGRESSION: labels each payment in the ROW's own currency", () => {
    const payments = [
      { id: 'p1', amount: 2500, currency: 'NGN', payment_method: 'cash', payment_date: '2026-03-01' },
      { id: 'p2', amount: 700, currency: 'KES', payment_method: 'mpesa', payment_date: '2026-03-02' },
    ];
    const { getByText, queryByText } = wrap(
      <RecentPaymentsCard payments={payments as any} error={undefined as any} onViewAll={() => {}} />,
    );
    expect(getByText('NGN 2500.00')).toBeTruthy();
    expect(getByText('KES 700.00')).toBeTruthy();
    expect(queryByText('KES 2500.00')).toBeNull();
  });

  it('treats a stored NULL currency as the legacy KES default', () => {
    const payments = [
      { id: 'p1', amount: 100, currency: null, payment_method: 'cash', payment_date: '2026-03-01' },
    ];
    const { getByText } = wrap(
      <RecentPaymentsCard payments={payments as any} error={undefined as any} onViewAll={() => {}} />,
    );
    expect(getByText('KES 100.00')).toBeTruthy();
  });
});
