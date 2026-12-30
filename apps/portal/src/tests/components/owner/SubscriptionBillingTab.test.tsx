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

const subscriptionHook = vi.hoisted(() => ({ value: {} as any }));
const completeHook = vi.hoisted(() => ({ value: {} as any }));
const exportHook = vi.hoisted(() => ({ value: {} as any }));
const tabHarness = vi.hoisted(() => ({ onValueChange: undefined as ((value: string) => void) | undefined }));

vi.mock('@/hooks/useSubscriptionBilling', () => ({
  useSubscriptionBilling: () => subscriptionHook.value,
}));

vi.mock('@/hooks/useCompleteSubscriptionBilling', () => ({
  useCompleteSubscriptionBilling: () => completeHook.value,
}));

vi.mock('@/hooks/useBillingExport', () => ({
  useBillingExport: () => exportHook.value,
}));

vi.mock('@/components/tenancy-lifecycle/TenantOffersPanel', () => ({ TenantOffersPanel: () => null }));
vi.mock('@/lib/api/owner', () => ({
  fetchAllPlanInstances: vi.fn()
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, onValueChange, ...props }: any) => {
    tabHarness.onValueChange = onValueChange;
    return <div data-testid="tabs" {...props}>{children}</div>;
  },
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, value, ...props }: any) => (
    <button data-testid="tabstrigger" onClick={() => tabHarness.onValueChange?.(value)} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, actions, ...props }: any) => (
    <div data-testid="pageheader" {...props}>{children}{actions}</div>
  ),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div role="alert">{title}<button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/owner/billing/BillingAnalyticsCard', () => ({
  BillingAnalyticsCard: (props: any) => (
    <div data-testid="BillingAnalyticsCard">{props.invoices?.map((invoice: any) => invoice.id).join(',')}</div>
  ),
}));

vi.mock('@/components/owner/billing/RevenueReportCard', () => ({
  RevenueReportCard: (props: any) => <div data-testid="RevenueReportCard">{props.children || 'RevenueReportCard'}</div>
}));

vi.mock('@/components/owner/billing/BillingDashboard', () => ({
  BillingDashboard: (props: any) => <div data-testid="BillingDashboard">{props.children || 'BillingDashboard'}</div>
}));

vi.mock('@/components/owner/billing/InvoiceListCard', () => ({
  InvoiceListCard: (props: any) => (
    <div data-testid="InvoiceListCard">{props.invoices?.map((invoice: any) => invoice.id).join(',')}</div>
  ),
}));

vi.mock('@/components/owner/billing/GenerateInvoiceDialog', () => ({
  GenerateInvoiceDialog: (props: any) => <div data-testid="GenerateInvoiceDialog">{props.children || 'GenerateInvoiceDialog'}</div>
}));

vi.mock('@/components/owner/billing/BulkInvoiceGenerationDialog', () => ({
  BulkInvoiceGenerationDialog: (props: any) => <div data-testid="BulkInvoiceGenerationDialog">{props.children || 'BulkInvoiceGenerationDialog'}</div>
}));

vi.mock('@/components/owner/billing/PaymentHistoryCard', () => ({
  PaymentHistoryCard: (props: any) => (
    <div data-testid="PaymentHistoryCard">{props.payments?.map((payment: any) => payment.id).join(',')}</div>
  ),
}));

vi.mock('@/components/owner/billing/DunningManagementCard', () => ({
  DunningManagementCard: (props: any) => <div data-testid="DunningManagementCard">{props.children || 'DunningManagementCard'}</div>
}));

vi.mock('@/components/owner/billing/CollectionReportCard', () => ({
  CollectionReportCard: (props: any) => <div data-testid="CollectionReportCard">{props.children || 'CollectionReportCard'}</div>
}));

vi.mock('@/components/owner/billing/BillingHistoryCard', () => ({
  BillingHistoryCard: (props: any) => <div data-testid="BillingHistoryCard">{props.children || 'BillingHistoryCard'}</div>
}));

vi.mock('@/components/owner/billing/TaxConfigurationCard', () => ({
  TaxConfigurationCard: (props: any) => <div data-testid="TaxConfigurationCard">{props.children || 'TaxConfigurationCard'}</div>
}));

vi.mock('@/components/owner/billing/PaymentMethodsCard', () => ({
  PaymentMethodsCard: (props: any) => <div data-testid="PaymentMethodsCard">{props.children || 'PaymentMethodsCard'}</div>
}));

vi.mock('@/components/owner/billing/NotificationPreferencesCard', () => ({
  NotificationPreferencesCard: (props: any) => <div data-testid="NotificationPreferencesCard">{props.children || 'NotificationPreferencesCard'}</div>
}));

vi.mock('@/components/owner/billing/EmailTemplateManager', () => ({
  EmailTemplateManager: (props: any) => <div data-testid="EmailTemplateManager">{props.children || 'EmailTemplateManager'}</div>
}));


vi.mock('@/components/owner/billing/AutomationSettingsCard', () => ({
  AutomationSettingsCard: (props: any) => <div data-testid="AutomationSettingsCard">{props.children || 'AutomationSettingsCard'}</div>
}));

import { SubscriptionBillingTab } from '@/components/owner/SubscriptionBillingTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

function configureCompleteLedgerScenario() {
  subscriptionHook.value = {
    invoices: [{ id: 'invoice-new', amount: '10.00', paid_amount: '0.00' }],
    payments: [{
      id: 'payment-new',
      invoice_id: 'invoice-new',
      amount: '10.00',
      method: 'card',
      status: 'completed',
      created_at: '2026-08-25T10:00:00Z',
    }],
    billingHistory: [],
    invoiceTotal: 501,
    paymentTotal: 650,
    hasMoreInvoices: true,
    hasMorePayments: true,
    loadMoreInvoices: vi.fn(),
    loadMorePayments: vi.fn(),
    isLoadingMoreInvoices: false,
    isLoadingMorePayments: false,
    isLoading: false,
    error: null,
    retry: vi.fn(),
  };
  completeHook.value = {
    invoices: [
      { id: 'invoice-new', amount: '10.00', paid_amount: '0.00' },
      { id: 'invoice-from-later-page', amount: '20.00', paid_amount: '20.00' },
    ],
    payments: [
      {
        id: 'payment-new',
        invoice_id: 'invoice-new',
        amount: '10.00',
        method: 'card',
        status: 'completed',
        transaction_id: 'CARD-1',
        processed_at: '2026-08-25T10:01:00Z',
        created_at: '2026-08-25T10:00:00Z',
      },
      {
        id: 'payment-from-later-page',
        invoice_id: 'invoice-from-later-page',
        amount: '20.00',
        method: 'cash',
        status: 'completed',
        transaction_id: 'CASH-2',
        processed_at: '2026-08-24T10:01:00Z',
        created_at: '2026-08-24T10:00:00Z',
      },
    ],
    isLoading: false,
    error: null,
    retry: vi.fn(),
  };
}

describe('SubscriptionBillingTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    subscriptionHook.value = {
      invoices: [],
      payments: [],
      billingHistory: [],
      invoiceTotal: 0,
      paymentTotal: 0,
      hasMoreInvoices: false,
      hasMorePayments: false,
      loadMoreInvoices: vi.fn(),
      loadMorePayments: vi.fn(),
      isLoadingMoreInvoices: false,
      isLoadingMorePayments: false,
      isLoading: true,
      error: null,
      retry: vi.fn(),
    };
    completeHook.value = {
      invoices: [],
      payments: [],
      isLoading: false,
      error: null,
      retry: vi.fn(),
    };
    exportHook.value = {
      exportInvoices: { mutate: vi.fn() },
      exportPayments: { mutate: vi.fn() },
      exportBillingHistory: { mutate: vi.fn() },
    };
  });

  it('shows only a loading status, with no header, tables or alert, while the paged ledger loads', () => {
    wrap(<SubscriptionBillingTab />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading billing data…');
    expect(screen.queryByTestId('pageheader')).toBeNull();
    expect(screen.queryByTestId('BillingDashboard')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('blocks invoice actions and exposes retry when the ledger read fails', () => {
    const retry = vi.fn();
    subscriptionHook.value = {
      invoices: undefined,
      payments: undefined,
      billingHistory: undefined,
      isLoading: false,
      error: new Error('ledger offline'),
      retry,
    };

    wrap(<SubscriptionBillingTab />);

    expect(screen.getByRole('alert').textContent).toMatch(/could not be loaded/i);
    expect(screen.queryByTestId('pageheader')).toBeNull();
    fireEvent.click(screen.getByText('Retry'));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('keeps paged tables honest while reports use the complete ledger', () => {
    configureCompleteLedgerScenario();

    wrap(<SubscriptionBillingTab />);

    expect(screen.getAllByTestId('InvoiceListCard')[0]).toHaveTextContent('invoice-new');
    expect(screen.getAllByTestId('InvoiceListCard')[0]).not.toHaveTextContent('later-page');
    expect(screen.getAllByTestId('BillingAnalyticsCard')[0]).toHaveTextContent(
      'invoice-new,invoice-from-later-page',
    );
    expect(screen.getByText('Showing 1 of 501 invoices')).toBeTruthy();
    expect(screen.getByText('Showing 1 of 650 payments')).toBeTruthy();
  });

  it('exports every invoice, including rows beyond the rendered page', () => {
    configureCompleteLedgerScenario();
    wrap(<SubscriptionBillingTab />);

    fireEvent.click(screen.getByRole('button', { name: 'Invoices' }));
    fireEvent.click(screen.getByText('Export'));
    expect(exportHook.value.exportInvoices.mutate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 'invoice-from-later-page' }),
      ]),
    );
  });

  it('exports every payment, including rows beyond the rendered page', () => {
    configureCompleteLedgerScenario();
    wrap(<SubscriptionBillingTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Payments' }));
    fireEvent.click(screen.getByText('Export'));
    expect(exportHook.value.exportPayments.mutate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          payment_reference: 'CASH-2',
          subscription_invoice_id: 'invoice-from-later-page',
          payment_method: 'cash',
          transaction_ref: 'CASH-2',
        }),
      ]),
    );
  });
});
