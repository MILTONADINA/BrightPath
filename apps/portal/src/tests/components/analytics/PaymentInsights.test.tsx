import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { mockState } = vi.hoisted(() => ({ mockState: { current: { data: null, isLoading: true, error: null } as any } }));

vi.mock('@/hooks/usePaymentAnalytics', () => ({
  usePaymentAnalytics: () => mockState.current
}));

vi.mock('@/lib/utils/time', () => ({
  formatNumber: (n: number) => String(n)
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { PaymentInsights } from '@/components/analytics/PaymentInsights';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentInsights', () => {
  it('renders loading state without crashing', () => {
    mockState.current = { data: null, isLoading: true, error: null };
    const { container } = wrap(<PaymentInsights startDate={undefined as any} endDate={undefined as any} />);
    expect(container.textContent).toContain('Loading payment analytics');
  });

  it('renders a retryable error instead of a blank panel when analytics fails', () => {
    const refetch = vi.fn();
    mockState.current = { data: null, isLoading: false, error: new Error('analytics read failed'), refetch };
    const { container } = wrap(<PaymentInsights startDate={undefined as any} endDate={undefined as any} />);
    expect(container.textContent).toContain('Payment analytics unavailable');
    expect(container.textContent).not.toContain('No payment transactions yet');
  });

  it('renders the real /finance/analytics/payments shape (total_collected + payment_method_breakdown)', () => {
    mockState.current = {
      isLoading: false,
      error: null,
      data: {
        total_collected: '12500.00',
        total_pending: '3000.00',
        total_overdue: '1500.00',
        collection_rate: 82.5,
        avg_payment_time_days: 4.2,
        payment_method_breakdown: [
          { method: 'mpesa', amount: '8000.00', count: 40 },
          { method: 'card', amount: '4500.00', count: 10 },
        ],
      },
    };
    const { container } = wrap(<PaymentInsights startDate={undefined as any} endDate={undefined as any} />);
    // KPIs from real payload
    expect(container.textContent).toContain('Total Collected');
    expect(container.textContent).toContain('82.5%');
    // Method breakdown table renders each real method (no phantom by_gateway crash)
    expect(container.textContent).toContain('mpesa');
    expect(container.textContent).toContain('card');
  });

  it('renders an empty state when there are no payment methods', () => {
    mockState.current = {
      isLoading: false,
      error: null,
      data: {
        total_collected: '0.00',
        total_pending: '0.00',
        total_overdue: '0.00',
        collection_rate: 0,
        avg_payment_time_days: 0,
        payment_method_breakdown: [],
      },
    };
    const { container } = wrap(<PaymentInsights startDate={undefined as any} endDate={undefined as any} />);
    expect(container.textContent).toContain('No payment transactions yet');
  });

  // This panel hard-coded en-US/USD: a Kenyan school's collections rendered
  // "$12,500" for a KES figure — roughly a 130x misstatement. The endpoint
  // narrows its aggregate to ONE currency and returns which one.
  describe('REGRESSION: currency label', () => {
    const payload = (currency: string | null) => ({
      isLoading: false,
      error: null,
      data: {
        currency,
        total_collected: '12500.00',
        total_pending: '0.00',
        total_overdue: '0.00',
        collection_rate: 50,
        avg_payment_time_days: 1,
        payment_method_breakdown: [{ method: 'mpesa', amount: '12500.00', count: 5 }],
      },
    });

    it('labels a KES tenant in shillings, never dollars', () => {
      mockState.current = payload('KES');
      const { container } = wrap(
        <PaymentInsights startDate={undefined as any} endDate={undefined as any} />,
      );
      expect(container.textContent).toContain('KSh 12,500');
      expect(container.textContent).not.toContain('$12,500');
    });

    it('labels a naira tenant in naira', () => {
      mockState.current = payload('NGN');
      const { container } = wrap(
        <PaymentInsights startDate={undefined as any} endDate={undefined as any} />,
      );
      expect(container.textContent).toContain('₦ 12,500');
    });

    it('fails closed instead of inventing a currency when the aggregate unit is absent', () => {
      mockState.current = payload(null);
      const { container } = wrap(
        <PaymentInsights startDate={undefined as any} endDate={undefined as any} />,
      );
      expect(container.textContent).toContain('Currency unavailable');
      expect(container.textContent).not.toContain('KSh 12,500');
    });
  });
});
