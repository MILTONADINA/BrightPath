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
const completeHook = vi.hoisted(() => ({
  value: { invoices: [] } as any,
}));

vi.mock('@/hooks/useBillingDashboard', () => ({
  useBillingDashboard: () => dashboardHook.value,
}));

vi.mock('@/hooks/useCompleteSubscriptionBilling', () => ({
  useCompleteSubscriptionBilling: () => completeHook.value,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/owner/billing/InvoiceStatusTracker', () => ({
  InvoiceStatusTracker: (props: any) => (
    <div data-testid="InvoiceStatusTracker">{props.invoices?.map((invoice: any) => invoice.id).join(',')}</div>
  ),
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

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div role="alert">{title}<button onClick={retry}>Retry</button></div>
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
    completeHook.value = { invoices: [], isLoading: false, error: null, retry: vi.fn() };
  });

  it('with no billing totals and no invoices shows an em dash per amount, 0 overdue and no notifications', () => {
    wrap(<BillingDashboard />);
    const valueOf = (label: string) => screen.getByText(label).nextElementSibling;
    expect(valueOf('Total Revenue')).toHaveTextContent(/^—$/);
    expect(valueOf('This Month')).toHaveTextContent(/^—$/);
    expect(valueOf('Pending Amount')).toHaveTextContent(/^—$/);
    expect(valueOf('Overdue Invoices')).toHaveTextContent(/^0$/);
    expect(screen.getByTestId('BillingNotifications')).toHaveTextContent(/^$/);
    expect(screen.getByTestId('InvoiceStatusTracker')).toHaveTextContent(/^$/);
    expect(screen.getByTestId('QuickActionsCard')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the dashboard loading until both authoritative reads complete', () => {
    dashboardHook.value = { stats: undefined, isLoading: false, retry: vi.fn() };
    completeHook.value = { invoices: undefined, isLoading: true, retry: vi.fn() };

    wrap(<BillingDashboard />);

    expect(screen.getByText('Loading dashboard...')).toBeTruthy();
    expect(screen.queryByTestId('QuickActionsCard')).toBeNull();
  });

  it('renders USD subscription totals and payments without KES labels', () => {
    dashboardHook.value = {
      stats: {
        amountsByCurrency: [{
          currency: 'USD',
          totalRevenue: '125.50',
          thisMonthRevenue: '125.50',
          pendingAmount: '0.00',
        }],
        overdueInvoices: 0,
      },
      isLoading: false,
    };
    completeHook.value = {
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

  it('does not render zero totals or quick actions when either authoritative read fails', () => {
    const dashboardRetry = vi.fn();
    const billingRetry = vi.fn();
    dashboardHook.value = {
      stats: undefined,
      isLoading: false,
      error: new Error('summary offline'),
      retry: dashboardRetry,
    };
    completeHook.value = {
      invoices: undefined,
      error: null,
      retry: billingRetry,
    };

    wrap(<BillingDashboard />);

    expect(screen.getByRole('alert').textContent).toMatch(/could not be loaded/i);
    expect(screen.queryByTestId('QuickActionsCard')).toBeNull();
    fireEvent.click(screen.getByText('Retry'));
    expect(dashboardRetry).toHaveBeenCalledOnce();
    expect(billingRetry).toHaveBeenCalledOnce();
  });

  it('passes later-page invoices to the status distribution', () => {
    dashboardHook.value = {
      stats: { amountsByCurrency: [], overdueInvoices: 0 },
      isLoading: false,
      retry: vi.fn(),
    };
    completeHook.value = {
      invoices: [
        { id: 'invoice-new', status: 'paid' },
        { id: 'invoice-from-later-page', status: 'overdue' },
      ],
      isLoading: false,
      error: null,
      retry: vi.fn(),
    };

    wrap(<BillingDashboard />);

    expect(screen.getByTestId('InvoiceStatusTracker')).toHaveTextContent(
      'invoice-new,invoice-from-later-page',
    );
  });
});
