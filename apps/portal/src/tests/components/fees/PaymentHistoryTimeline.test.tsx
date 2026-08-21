import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fetchPaymentHistoryForTimeline = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/financial', () => ({ fetchPaymentHistoryForTimeline }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount}`,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { PaymentHistoryTimeline } from '@/components/fees/PaymentHistoryTimeline';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('PaymentHistoryTimeline', () => {
  beforeEach(() => {
    fetchPaymentHistoryForTimeline.mockReset();
    fetchPaymentHistoryForTimeline.mockResolvedValue([]);
  });

  it('renders the honest empty state', async () => {
    wrap(<PaymentHistoryTimeline studentId="id1" invoiceId="id1" />);
    expect(await screen.findByText('No payment history available')).toBeInTheDocument();
  });

  // INV-MONEY-001 regression: keep a Decimal wire string and the payment row's
  // own currency together instead of converting it to a guessed KES number.
  it('renders a payment using its row currency', async () => {
    fetchPaymentHistoryForTimeline.mockResolvedValue([{
      id: 'pay-1', amount: '5000.25', currency: 'NGN', payment_method: 'card',
      payment_date: '2026-08-20T12:00:00.000Z', transaction_id: 'txn-1', status: 'completed',
    }]);
    wrap(<PaymentHistoryTimeline studentId="id1" />);
    expect(await screen.findByText('NGN 5000.25')).toBeInTheDocument();
  });

  it('fails closed when the payment-history contract omits currency', async () => {
    fetchPaymentHistoryForTimeline.mockResolvedValue([{
      id: 'pay-2', amount: 700, payment_method: 'cash',
      payment_date: '2026-08-20T12:00:00.000Z', transaction_id: 'txn-2', status: 'completed',
    }]);
    wrap(<PaymentHistoryTimeline studentId="id1" />);
    expect(await screen.findByText('Currency unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/KES 700/)).not.toBeInTheDocument();
  });
});
