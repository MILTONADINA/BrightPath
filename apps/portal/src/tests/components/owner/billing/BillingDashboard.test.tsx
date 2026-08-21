import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

const dashboardHook = vi.hoisted(() => ({
  value: { stats: undefined, isLoading: false } as any,
}));
const subscriptionHook = vi.hoisted(() => ({
  value: { invoices: [] } as any,
}));

vi.mock('@/hooks/useBillingDashboard', () => ({
  useBillingDashboard: () => dashboardHook.value,
}));

vi.mock('@/hooks/useSubscriptionBilling', () => ({
  useSubscriptionBilling: () => subscriptionHook.value,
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
  BillingNotifications: ({ notifications }: any) => (
    <div data-testid="BillingNotifications">
      {notifications.map((notification: any) => notification.message).join(' | ')}
    </div>
  ),
}));

import { BillingDashboard } from '@/components/owner/billing/BillingDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BillingDashboard', () => {
  beforeEach(() => {
    dashboardHook.value = { stats: undefined, isLoading: false };
    subscriptionHook.value = { invoices: [] };
  });

  it('renders BillingDashboard without crashing', () => {
    const { container } = wrap(<BillingDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders USD subscription totals and payments without KES labels', () => {
    dashboardHook.value = {
      stats: {
        amountsByCurrency: [{
          currency: 'USD',
          totalRevenue: 125.5,
          thisMonthRevenue: 125.5,
          pendingAmount: 0,
        }],
        overdueInvoices: 0,
      },
      isLoading: false,
    };
    subscriptionHook.value = {
      invoices: [{
        id: 'invoice-1',
        amount: 125.5,
        currency: 'USD',
        status: 'paid',
        paid_date: '2026-08-01T00:00:00.000Z',
        due_date: '2026-08-01T00:00:00.000Z',
      }],
    };

    const { container } = wrap(<BillingDashboard />);

    expect(container.textContent).toContain('$ 125.5');
    expect(container.textContent).toContain('$ 125.5 received');
    expect(container.textContent).not.toContain('KES');
    expect(container.textContent).not.toContain('KSh');
  });
});
