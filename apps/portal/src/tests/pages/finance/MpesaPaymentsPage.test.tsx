import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const paymentsState = vi.hoisted(() => ({
  data: [] as unknown[],
  isLoading: false,
  error: null as Error | null,
  hookArgs: [] as unknown[],
}));

vi.mock('@/hooks/useMpesa', () => ({
  useInvoicePayments: (invoiceId: unknown) => {
    paymentsState.hookArgs.push(invoiceId);
    return { data: paymentsState.data, isLoading: paymentsState.isLoading, error: paymentsState.error };
  },
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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

import MpesaPaymentsPage from '@/pages/finance/MpesaPaymentsPage';
import { sumPaymentAmounts } from '@/pages/finance/mpesa-payment-totals';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MpesaPaymentsPage', () => {
  beforeEach(() => {
    paymentsState.data = [];
    paymentsState.isLoading = false;
    paymentsState.error = null;
    paymentsState.hookArgs = [];
  });

  it('reads all payments (no invoice filter) and shows the empty state with zero counts', () => {
    wrap(<MpesaPaymentsPage />);
    expect(paymentsState.hookArgs).toEqual([undefined]);
    expect(screen.getByText('No payments')).toBeInTheDocument();
    expect(screen.getByText('0 payments')).toBeInTheDocument();
    expect(screen.getByTestId('pageheader')).toHaveAttribute('description', 'View M-Pesa payments');
    expect(screen.queryByTestId('table')).not.toBeInTheDocument();
  });

  it('shows only a spinner while payments load', () => {
    paymentsState.isLoading = true;
    wrap(<MpesaPaymentsPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('No payments')).not.toBeInTheDocument();
  });

  it('shows the load-failure state instead of a zero ledger when the read errors', () => {
    paymentsState.error = new Error('mpesa offline');
    wrap(<MpesaPaymentsPage />);
    expect(screen.getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(screen.queryByText('No payments')).not.toBeInTheDocument();
    expect(screen.queryByText('0 payments')).not.toBeInTheDocument();
  });

  it('sums Decimal payment strings in exact minor units', () => {
    paymentsState.data = [
      { id: 'p1', amount: '1500.00', currency: 'KES', status: 'completed', created_at: '2026-08-24T10:00:00Z' },
      { id: 'p2', amount: '2000.00', currency: 'KES', status: 'paid', created_at: '2026-08-24T11:00:00Z' },
    ];

    wrap(<MpesaPaymentsPage />);

    expect(sumPaymentAmounts(paymentsState.data as any)).toBe('3500.00');
    expect(screen.getByText(/3,500/)).toBeTruthy();
    expect(screen.queryByText(/01500\.002000\.00/)).toBeNull();
  });
});
