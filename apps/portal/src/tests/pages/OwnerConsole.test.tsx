import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/owner/OrganizationsTab', () => ({
  OrganizationsTab: ({ children, ...props }: any) => <div data-testid="organizationstab" {...props}>{children}</div>
}));

vi.mock('@/components/owner/OwnerQuickStats', () => ({
  OwnerQuickStats: ({ children, ...props }: any) => <div data-testid="ownerquickstats" {...props}>{children}</div>
}));

vi.mock('@/components/owner/PlanTemplatesTab', () => ({
  PlanTemplatesTab: ({ children, ...props }: any) => <div data-testid="plantemplatestab" {...props}>{children}</div>
}));

vi.mock('@/components/owner/BillingTab', () => ({
  BillingTab: ({ children, ...props }: any) => <div data-testid="billingtab" {...props}>{children}</div>
}));

vi.mock('@/components/owner/SubscriptionBillingTab', () => ({
  SubscriptionBillingTab: ({ children, ...props }: any) => <div data-testid="subscriptionbillingtab" {...props}>{children}</div>
}));

vi.mock('@/components/owner/UsageTab', () => ({
  UsageTab: ({ children, ...props }: any) => <div data-testid="usagetab" {...props}>{children}</div>
}));

vi.mock('@/components/owner/RequestsTab', () => ({
  RequestsTab: ({ children, ...props }: any) => <div data-testid="requeststab" {...props}>{children}</div>
}));

vi.mock('@/components/owner/billing/UsageOverageManager', () => ({
  UsageOverageManager: ({ children, ...props }: any) => <div data-testid="usageoveragemanager" {...props}>{children}</div>
}));

vi.mock('@/components/owner/TestAccountsTab', () => ({
  TestAccountsTab: ({ children, ...props }: any) => <div data-testid="testaccountstab" {...props}>{children}</div>
}));

import OwnerConsole from '@/pages/OwnerConsole';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OwnerConsole', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<OwnerConsole />);
    expect(container).toBeTruthy();
  });
});
