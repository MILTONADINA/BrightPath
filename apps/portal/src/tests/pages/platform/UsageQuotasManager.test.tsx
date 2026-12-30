import { describe, it, expect, vi, beforeEach } from 'vitest';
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
const platformSettingsState = vi.hoisted(() => ({
  data: { quotas: [] as any[], usage: [] as any[], breachFeedCapped: false } as any,
  isLoading: false,
  error: null as unknown,
}));
vi.mock('@/hooks/usePlatformSettings', () => ({
  useUsageQuotasData: () => platformSettingsState,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ sx: _sx, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ ...props }: any) => <div data-testid="progress" {...props} />
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

vi.mock('@/lib/api/platform', () => ({ QUOTA_BREACH_RESULT_CAP: 50 }));

import UsageQuotasManager from '@/pages/platform/UsageQuotasManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UsageQuotasManager', () => {
  beforeEach(() => {
    platformSettingsState.data = { quotas: [], usage: [], breachFeedCapped: false };
    platformSettingsState.isLoading = false;
    platformSettingsState.error = null;
  });

  it('shows only a progress spinner while quota data is loading', () => {
    platformSettingsState.isLoading = true;
    const { getByRole, queryByText } = wrap(<UsageQuotasManager />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByText('Usage Quotas')).toBeNull();
    expect(queryByText('No plan quotas configured')).toBeNull();
  });

  it('shows the ErrorState instead of quota tables when the quota feed fails', () => {
    platformSettingsState.error = new Error('quota feed down');
    const { getByTestId, queryByText } = wrap(<UsageQuotasManager />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('Usage Quotas')).toBeNull();
    expect(queryByText('No plan quotas configured')).toBeNull();
  });

  it('renders the dashboard layout', () => {
    const { getByTestId } = wrap(<UsageQuotasManager />);
    expect(getByTestId('dashboardlayout')).toBeTruthy();
  });

  it('renders Usage Quotas heading', () => {
    const { getByText } = wrap(<UsageQuotasManager />);
    expect(getByText('Usage Quotas')).toBeTruthy();
  });

  it('renders tabs for Plan Quotas and Tenant Usage', () => {
    const { getAllByText } = wrap(<UsageQuotasManager />);
    expect(getAllByText('Plan Quotas').length).toBeGreaterThan(0);
    expect(getAllByText('Tenant Usage').length).toBeGreaterThan(0);
  });

  it('labels the capped breach feed honestly instead of calling it total tenants or near-limit data', () => {
    platformSettingsState.data = {
      quotas: [],
      usage: Array.from({ length: 50 }, (_, index) => ({
        tenant_id: `tenant-${index}`,
        tenant_name: `Tenant ${index}`,
        plan_tier: '',
        students_used: 101,
        students_limit: 100,
        staff_used: 0,
        staff_limit: 0,
        storage_used_gb: 0,
        storage_limit_gb: 0,
        sms_used: 0,
        sms_limit: 0,
      })),
      breachFeedCapped: true,
    };

    const { getByText, queryByText } = wrap(<UsageQuotasManager />);
    expect(getByText('Tenants Over Quota')).toBeTruthy();
    expect(getByText('50+')).toBeTruthy();
    expect(getByText('Current breach feed; capped at 50')).toBeTruthy();
    expect(queryByText('Total Tenants')).toBeNull();
    expect(queryByText('Near Limit')).toBeNull();
  });

  it('uses source-cap metadata after multiple breach rows collapse into fewer tenants', () => {
    platformSettingsState.data = {
      quotas: [],
      usage: [{
        tenant_id: 'tenant-1', tenant_name: 'One School', plan_tier: '',
        students_used: 101, students_limit: 100,
        staff_used: 102, staff_limit: 100,
        storage_used_gb: 0, storage_limit_gb: 0,
        sms_used: 0, sms_limit: 0,
      }],
      breachFeedCapped: true,
    };

    const { getByText, queryByText } = wrap(<UsageQuotasManager />);
    expect(getByText('1+')).toBeTruthy();
    expect(queryByText('1')).toBeNull();
  });

  it('shows untouched breach counters as unavailable rather than measured 0/0', () => {
    platformSettingsState.data = {
      quotas: [],
      usage: [{
        tenant_id: 'tenant-1', tenant_name: 'One School', plan_tier: '',
        students_used: 101, students_limit: 100,
        staff_used: 0, staff_limit: 0,
        storage_used_gb: 0, storage_limit_gb: 0,
        sms_used: 0, sms_limit: 0,
      }],
      breachFeedCapped: false,
    };

    const { getByText, getAllByLabelText, queryByText } = wrap(<UsageQuotasManager />);
    expect(getByText('101/100')).toBeTruthy();
    expect(getAllByLabelText('Not reported')).toHaveLength(3);
    expect(queryByText('0/0')).toBeNull();
  });

  it('keeps an empty store empty and exposes no inert template or save controls', () => {
    const { getByText, queryAllByTestId, queryByRole } = wrap(<UsageQuotasManager />);
    expect(getByText('No plan quotas configured')).toBeTruthy();
    expect(queryAllByTestId('input')).toHaveLength(0);
    expect(queryByRole('button', { name: 'Save Quotas' })).toBeNull();
    expect(queryByRole('button', { name: 'Load default template' })).toBeNull();
  });

  it('renders stored references as read-only values because enforcement ignores them', () => {
    const storedQuota = {
      plan_tier: 'community', max_students: 321, max_staff: 32,
      max_storage_gb: 12, max_sms_monthly: 900, max_api_calls_daily: 7654,
    };
    platformSettingsState.data = { quotas: [storedQuota], usage: [], breachFeedCapped: false };

    const { getByTestId, getByText, queryAllByTestId, queryByRole, queryByText } = wrap(<UsageQuotasManager />);
    expect(queryByText('No plan quotas configured')).toBeNull();
    expect(getByText('321')).toBeTruthy();
    expect(getByTestId('plan-quotas-not-applied')).toHaveTextContent(/editing and saving are unavailable/i);
    expect(queryAllByTestId('input')).toHaveLength(0);
    expect(queryByRole('button', { name: 'Save Quotas' })).toBeNull();
  });
});
