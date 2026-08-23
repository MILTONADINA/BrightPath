import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) }
}));

const fetchInvoiceRows = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/financial/invoice-list-pages', () => ({
  fetchInvoiceRows: (...args: unknown[]) => fetchInvoiceRows(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/parents/SubscriptionInvoiceList', () => ({
  SubscriptionInvoiceList: (props: any) => <div data-testid="SubscriptionInvoiceList">{props.children || 'SubscriptionInvoiceList'}</div>
}));

vi.mock('@/components/parents/SubscriptionPlanCard', () => ({
  SubscriptionPlanCard: (props: any) => <div data-testid="SubscriptionPlanCard">{props.children || 'SubscriptionPlanCard'}</div>
}));

vi.mock('@/components/parents/PaymentMethodManager', () => ({
  PaymentMethodManager: (props: any) => <div data-testid="PaymentMethodManager">{props.children || 'PaymentMethodManager'}</div>
}));

import { SubscriptionBillingView } from '@/components/parents/SubscriptionBillingView';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('SubscriptionBillingView', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockGet.mockResolvedValue({ data: [] });
    fetchInvoiceRows.mockReset().mockResolvedValue([]);
  });

  it('renders SubscriptionBillingView without crashing', () => {
    const { container } = wrap(<SubscriptionBillingView />);
    expect(container).toBeTruthy();
  });

  it('fetches invoices WITHOUT the non-whitelisted tenant_id query param', async () => {
    wrap(<SubscriptionBillingView />);
    await waitFor(() =>
      expect(fetchInvoiceRows).toHaveBeenCalledWith({ limit: 100 }),
    );
    // Guard against both regressions: the shared decoder owns the envelope and
    // tenant_id must never be sent (the backend derives it from the JWT).
    expect(fetchInvoiceRows.mock.calls[0][0]).not.toHaveProperty('tenant_id');
    expect(mockGet.mock.calls.some((c) => c[0] === '/finance/invoices')).toBe(false);
  });

  it('surfaces a visible error when the invoices fetch fails', async () => {
    fetchInvoiceRows.mockRejectedValue(new Error('boom'));
    const { findByTestId } = wrap(<SubscriptionBillingView />);
    expect(await findByTestId('invoices-load-error')).toBeTruthy();
  });
});
