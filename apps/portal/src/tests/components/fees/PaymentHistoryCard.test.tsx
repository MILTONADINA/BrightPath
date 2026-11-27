import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const refetchPayments = vi.fn();
let paymentsResult: { data: any; isLoading: boolean; error: Error | null; refetch: typeof refetchPayments } = {
  data: null,
  isLoading: true,
  error: null,
  refetch: refetchPayments,
};
vi.mock('@/hooks/useMpesa', () => ({
  useInvoicePayments: () => paymentsResult,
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

import { PaymentHistoryCard } from '@/components/fees/PaymentHistoryCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentHistoryCard', () => {
  beforeEach(() => {
    refetchPayments.mockReset();
    paymentsResult = { data: null, isLoading: true, error: null, refetch: refetchPayments };
  });

  it('renders PaymentHistoryCard without crashing', () => {
    const { container } = wrap(<PaymentHistoryCard invoiceId="id1" />);
    expect(container).toBeTruthy();
  });

  it('renders a Decimal-string payment in its stored currency', () => {
    paymentsResult = {
      isLoading: false,
      error: null,
      refetch: refetchPayments,
      data: [{
        id: 'p1', amount: '5000.00', currency: 'NGN', created_at: '2026-08-01T10:00:00Z',
        method: 'cash', transaction_ref: 'REF-1', payment_reference: 'REF-1', status: 'completed',
      }],
    };
    wrap(<PaymentHistoryCard invoiceId="id1" />);
    expect(screen.getByText('₦ 5,000')).toBeInTheDocument();
    expect(screen.queryByText(/KES 5,000/)).toBeNull();
  });

  it('renders a retryable error instead of claiming there are no payments', () => {
    paymentsResult = {
      data: [],
      isLoading: false,
      error: new Error('offline'),
      refetch: refetchPayments,
    };

    wrap(<PaymentHistoryCard invoiceId="id1" />);

    expect(screen.getByText('Payment history unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No payments recorded yet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetchPayments).toHaveBeenCalledTimes(1);
  });
});
