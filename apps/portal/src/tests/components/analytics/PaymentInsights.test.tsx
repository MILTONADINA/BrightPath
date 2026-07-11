import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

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

  it('renders the real /finance/analytics/payments shape (total_collected + payment_method_breakdown)', () => {
    mockState.current = {
      isLoading: false,
      error: null,
      data: {
        total_collected: 12500,
        total_pending: 3000,
        total_overdue: 1500,
        collection_rate: 82.5,
        avg_payment_time_days: 4.2,
        payment_method_breakdown: [
          { method: 'mpesa', amount: 8000, count: 40 },
          { method: 'card', amount: 4500, count: 10 },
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
        total_collected: 0,
        total_pending: 0,
        total_overdue: 0,
        collection_rate: 0,
        avg_payment_time_days: 0,
        payment_method_breakdown: [],
      },
    };
    const { container } = wrap(<PaymentInsights startDate={undefined as any} endDate={undefined as any} />);
    expect(container.textContent).toContain('No payment transactions yet');
  });
});
