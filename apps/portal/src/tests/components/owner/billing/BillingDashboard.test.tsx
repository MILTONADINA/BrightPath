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

vi.mock('@/hooks/useBillingDashboard', () => ({
  useBillingDashboard: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useSubscriptionBilling', () => ({
  useSubscriptionBilling: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/owner/billing/InvoiceStatusTracker', () => ({
  InvoiceStatusTracker: (props: any) => <div data-testid="InvoiceStatusTracker">{props.children || 'InvoiceStatusTracker'}</div>
}));

vi.mock('@/components/owner/billing/QuickActionsCard', () => ({
  QuickActionsCard: (props: any) => <div data-testid="QuickActionsCard">{props.children || 'QuickActionsCard'}</div>
}));

vi.mock('@/components/owner/billing/BillingNotifications', () => ({
  BillingNotifications: (props: any) => <div data-testid="BillingNotifications">{props.children || 'BillingNotifications'}</div>
}));

import { BillingDashboard } from '@/components/owner/billing/BillingDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BillingDashboard', () => {
  it('renders BillingDashboard without crashing', () => {
    const { container } = wrap(<BillingDashboard />);
    expect(container).toBeTruthy();
  });
});
