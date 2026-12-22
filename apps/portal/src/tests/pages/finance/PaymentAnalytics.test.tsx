import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({
  analytics: { data: null as unknown, isLoading: true, error: null as unknown },
  tenant: { formatCurrency: (n: number) => String(n), error: null as unknown },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePaymentAnalytics', () => ({
  usePaymentAnalytics: () => state.analytics,
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => state.tenant,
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

import PaymentAnalytics from '@/pages/finance/PaymentAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentAnalytics', () => {
  it('shows only the labelled payment-analytics spinner while loading', () => {
    state.analytics = { data: null, isLoading: true, error: null };
    state.tenant = { formatCurrency: (n: number) => String(n), error: null };
    const { getByRole, queryByTestId } = wrap(<PaymentAnalytics />);
    expect(getByRole('progressbar', { name: 'Loading payment analytics' })).toBeInTheDocument();
    expect(queryByTestId('errorstate')).toBeNull();
    expect(queryByTestId('pageheader')).toBeNull();
  });

  it('shows ErrorState when the payment-analytics fetch errors', () => {
    state.analytics = { data: null, isLoading: false, error: new Error('analytics down') };
    state.tenant = { formatCurrency: (n: number) => String(n), error: null };
    const { queryByTestId } = wrap(<PaymentAnalytics />);
    expect(queryByTestId('errorstate')).toBeTruthy();
  });

  it('does NOT show ErrorState when only tenant-config errors (error wired to the analytics hook)', () => {
    state.analytics = { data: { payment_method_breakdown: [] }, isLoading: false, error: null };
    state.tenant = { formatCurrency: (n: number) => String(n), error: new Error('tenant config down') };
    const { queryByTestId } = wrap(<PaymentAnalytics />);
    expect(queryByTestId('errorstate')).toBeNull();
  });
});
