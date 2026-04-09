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

vi.mock('@/hooks/useSubscriptionBilling', () => ({
  useSubscriptionBilling: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useBillingExport', () => ({
  useBillingExport: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/owner', () => ({
  fetchAllPlanInstances: vi.fn()
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/owner/billing/BillingAnalyticsCard', () => ({
  BillingAnalyticsCard: (props: any) => <div data-testid="BillingAnalyticsCard">{props.children || 'BillingAnalyticsCard'}</div>
}));

vi.mock('@/components/owner/billing/RevenueReportCard', () => ({
  RevenueReportCard: (props: any) => <div data-testid="RevenueReportCard">{props.children || 'RevenueReportCard'}</div>
}));

vi.mock('@/components/owner/billing/BillingDashboard', () => ({
  BillingDashboard: (props: any) => <div data-testid="BillingDashboard">{props.children || 'BillingDashboard'}</div>
}));

vi.mock('@/components/owner/billing/InvoiceListCard', () => ({
  InvoiceListCard: (props: any) => <div data-testid="InvoiceListCard">{props.children || 'InvoiceListCard'}</div>
}));

vi.mock('@/components/owner/billing/GenerateInvoiceDialog', () => ({
  GenerateInvoiceDialog: (props: any) => <div data-testid="GenerateInvoiceDialog">{props.children || 'GenerateInvoiceDialog'}</div>
}));

vi.mock('@/components/owner/billing/BulkInvoiceGenerationDialog', () => ({
  BulkInvoiceGenerationDialog: (props: any) => <div data-testid="BulkInvoiceGenerationDialog">{props.children || 'BulkInvoiceGenerationDialog'}</div>
}));

vi.mock('@/components/owner/billing/PaymentHistoryCard', () => ({
  PaymentHistoryCard: (props: any) => <div data-testid="PaymentHistoryCard">{props.children || 'PaymentHistoryCard'}</div>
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

vi.mock('@/components/owner/billing/DiscountManagementCard', () => ({
  DiscountManagementCard: (props: any) => <div data-testid="DiscountManagementCard">{props.children || 'DiscountManagementCard'}</div>
}));

vi.mock('@/components/owner/billing/AutomationSettingsCard', () => ({
  AutomationSettingsCard: (props: any) => <div data-testid="AutomationSettingsCard">{props.children || 'AutomationSettingsCard'}</div>
}));

import { SubscriptionBillingTab } from '@/components/owner/SubscriptionBillingTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SubscriptionBillingTab', () => {
  it('renders SubscriptionBillingTab without crashing', () => {
    const { container } = wrap(<SubscriptionBillingTab />);
    expect(container).toBeTruthy();
  });
});
