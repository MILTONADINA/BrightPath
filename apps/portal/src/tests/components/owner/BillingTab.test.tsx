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

vi.mock('@/hooks/useSubscriptionBilling', () => ({
  useSubscriptionBilling: vi.fn()
}));

vi.mock('@/hooks/useCompleteSubscriptionBilling', () => ({
  useCompleteSubscriptionBilling: vi.fn(),
}));

const exportInvoices = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock('@/hooks/useBillingExport', () => ({
  useBillingExport: () => ({ exportInvoices }),
}));

vi.mock('@/lib/api/owner', () => ({
  fetchAllPlanInstances: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, onValueChange: _onValueChange, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/owner/billing/BillingAnalyticsCard', () => ({
  BillingAnalyticsCard: (props: any) => (
    <div data-testid="BillingAnalyticsCard">{props.invoices?.map((invoice: any) => invoice.id).join(',')}</div>
  ),
}));

vi.mock('@/components/owner/billing/InvoiceListCard', () => ({
  InvoiceListCard: (props: any) => (
    <div data-testid="InvoiceListCard">{props.invoices?.map((invoice: any) => invoice.id).join(',')}</div>
  ),
}));

vi.mock('@/components/owner/billing/GenerateInvoiceDialog', () => ({
  GenerateInvoiceDialog: (props: any) => <div data-testid="GenerateInvoiceDialog">{props.children || 'GenerateInvoiceDialog'}</div>
}));

vi.mock('@/components/owner/billing/PaymentHistoryCard', () => ({
  PaymentHistoryCard: (props: any) => <div data-testid="PaymentHistoryCard">{props.children || 'PaymentHistoryCard'}</div>
}));

vi.mock('@/components/owner/billing/BillingHistoryCard', () => ({
  BillingHistoryCard: (props: any) => <div data-testid="BillingHistoryCard">{props.children || 'BillingHistoryCard'}</div>
}));

vi.mock('@/components/owner/billing/DunningManagementCard', () => ({
  DunningManagementCard: (props: any) => <div data-testid="DunningManagementCard">{props.children || 'DunningManagementCard'}</div>
}));

vi.mock('@/components/owner/billing/RevenueReportCard', () => ({
  RevenueReportCard: (props: any) => <div data-testid="RevenueReportCard">{props.children || 'RevenueReportCard'}</div>
}));

vi.mock('@/components/owner/billing/RevenueForecastCard', () => ({
  RevenueForecastCard: (props: any) => <div data-testid="RevenueForecastCard">{props.children || 'RevenueForecastCard'}</div>
}));

vi.mock('@/components/owner/billing/ChurnAnalyticsCard', () => ({
  ChurnAnalyticsCard: (props: any) => <div data-testid="ChurnAnalyticsCard">{props.children || 'ChurnAnalyticsCard'}</div>
}));

vi.mock('@/components/owner/billing/AutomationSettingsCard', () => ({
  AutomationSettingsCard: (props: any) => <div data-testid="AutomationSettingsCard">{props.children || 'AutomationSettingsCard'}</div>
}));

vi.mock('@/components/owner/billing/EmailTemplateManager', () => ({
  EmailTemplateManager: (props: any) => <div data-testid="EmailTemplateManager">{props.children || 'EmailTemplateManager'}</div>
}));

vi.mock('@/components/owner/billing/PaymentMethodsCard', () => ({
  PaymentMethodsCard: (props: any) => <div data-testid="PaymentMethodsCard">{props.children || 'PaymentMethodsCard'}</div>
}));

vi.mock('@/components/owner/billing/TaxConfigurationCard', () => ({
  TaxConfigurationCard: (props: any) => <div data-testid="TaxConfigurationCard">{props.children || 'TaxConfigurationCard'}</div>
}));


vi.mock('@/components/owner/billing/NotificationPreferencesCard', () => ({
  NotificationPreferencesCard: (props: any) => <div data-testid="NotificationPreferencesCard">{props.children || 'NotificationPreferencesCard'}</div>
}));

vi.mock('@/components/owner/billing/BulkInvoiceGenerationDialog', () => ({
  BulkInvoiceGenerationDialog: (props: any) => <div data-testid="BulkInvoiceGenerationDialog">{props.children || 'BulkInvoiceGenerationDialog'}</div>
}));

import { BillingTab } from '@/components/owner/BillingTab';
import { useSubscriptionBilling } from '@/hooks/useSubscriptionBilling';
import { useCompleteSubscriptionBilling } from '@/hooks/useCompleteSubscriptionBilling';
import { fetchAllPlanInstances } from '@/lib/api/owner';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BillingTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchAllPlanInstances).mockResolvedValue([] as never);
    vi.mocked(useSubscriptionBilling).mockReturnValue({
      invoices: [], payments: [], billingHistory: [],
      invoiceTotal: 0, paymentTotal: 0,
      hasMoreInvoices: false, hasMorePayments: false,
      loadMoreInvoices: vi.fn(), loadMorePayments: vi.fn(),
      isLoadingMoreInvoices: false, isLoadingMorePayments: false,
      isLoading: false, error: null, retry: vi.fn(),
    } as never);
    vi.mocked(useCompleteSubscriptionBilling).mockReturnValue({
      invoices: [], payments: [], isLoading: false, error: null, retry: vi.fn(),
    } as never);
  });

  it('with an empty ledger shows the billing header and Export sends an empty invoice list', () => {
    wrap(<BillingTab />);
    expect(screen.getByText('Subscription Billing')).toBeTruthy();
    expect(screen.queryByText('Loading billing data...')).toBeNull();
    expect(exportInvoices.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Export'));
    expect(exportInvoices.mutate).toHaveBeenCalledTimes(1);
    expect(exportInvoices.mutate).toHaveBeenCalledWith([]);
  });

  it('blocks analytics and export when the billing ledger read failed', () => {
    const retry = vi.fn();
    vi.mocked(useSubscriptionBilling).mockReturnValue({
      invoices: undefined, payments: undefined, billingHistory: undefined,
      isLoading: false, error: new Error('ledger offline'), retry,
    } as never);
    wrap(<BillingTab />);

    expect(screen.getByText('Subscription billing could not be loaded')).toBeTruthy();
    expect(screen.queryByText('Export')).toBeNull();
    expect(screen.queryByTestId('BillingAnalyticsCard')).toBeNull();
  });

  it('uses complete invoices for analytics and export but pages the rendered table', () => {
    vi.mocked(useSubscriptionBilling).mockReturnValue({
      invoices: [{ id: 'invoice-new', amount: '10.00' }],
      payments: [],
      billingHistory: [],
      invoiceTotal: 501,
      paymentTotal: 0,
      hasMoreInvoices: true,
      hasMorePayments: false,
      loadMoreInvoices: vi.fn(),
      loadMorePayments: vi.fn(),
      isLoadingMoreInvoices: false,
      isLoadingMorePayments: false,
      isLoading: false,
      error: null,
      retry: vi.fn(),
    } as never);
    vi.mocked(useCompleteSubscriptionBilling).mockReturnValue({
      invoices: [
        { id: 'invoice-new', amount: '10.00' },
        { id: 'invoice-from-later-page', amount: '20.00' },
      ],
      payments: [],
      isLoading: false,
      error: null,
      retry: vi.fn(),
    } as never);

    wrap(<BillingTab />);

    expect(screen.getByTestId('InvoiceListCard')).toHaveTextContent('invoice-new');
    expect(screen.getByTestId('InvoiceListCard')).not.toHaveTextContent('later-page');
    expect(screen.getByTestId('BillingAnalyticsCard')).toHaveTextContent(
      'invoice-new,invoice-from-later-page',
    );
    expect(screen.getByText('Showing 1 of 501 invoices')).toBeTruthy();

    fireEvent.click(screen.getByText('Export'));
    expect(exportInvoices.mutate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 'invoice-from-later-page' }),
      ]),
    );
  });
});
