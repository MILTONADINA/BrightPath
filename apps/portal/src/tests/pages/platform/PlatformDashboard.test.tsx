import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

let mockPlatformData: Record<string, unknown> = {
  searchQuery: '',
  setSearchQuery: vi.fn(),
  platformMetrics: {
    totalTenants: 41,
    totalActiveUsers: 52,
    totalStudentsManaged: 630,
    activeSubscriptions: 17,
    revenueThisMonth: '74000.00',
    revenueCurrency: 'KES',
    revenueUnconvertedCurrencies: [],
  },
  tenantsList: [],
  paymentIssues: { count: 0, tenants: [] },
  paymentIssuesLoading: false,
  paymentIssuesError: null,
  refetchPaymentIssues: vi.fn(),
  quotaBreaches: [],
  quotaBreachesLoading: false,
  quotaBreachesError: null,
  refetchQuotaBreaches: vi.fn(),
  systemHealth: {
    database: 'healthy',
    storage: 'healthy',
    functions: 'healthy',
    lastChecked: '2026-08-14T12:34:56.000Z',
  },
  systemHealthLoading: false,
  systemHealthError: null,
  refetchSystemHealth: vi.fn(),
  isLoading: false,
  criticalError: null,
};
vi.mock('@/hooks/usePlatformDashboardData', () => ({
  usePlatformDashboardData: () => mockPlatformData,
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardDescription: ({ children, ...props }: any) => (
    <div data-testid="carddescription" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <div data-testid="button" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/shared/DataTable', () => ({
  DataTable: ({ columns, data }: any) => {
    const actions = columns.find((column: { id?: string }) => column.id === 'actions');
    return (
      <div data-testid="datatable">
        {data.map((row: { id: string }) => (
          <React.Fragment key={row.id}>{actions?.cell({ row: { original: row } })}</React.Fragment>
        ))}
      </div>
    );
  },
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => (
    <div data-testid="pageheader" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => (
    <div data-testid="loadingspinner" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => (
    <div data-testid="errorstate" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => (
    <div data-testid="input" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/pages/platform/PlatformSystemCards', () => ({
  PlatformSystemCards: (props: any) => (
    <div data-testid="PlatformSystemCards">{props.children || 'PlatformSystemCards'}</div>
  ),
}));

import PlatformDashboard from '@/pages/platform/PlatformDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('PlatformDashboard', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockPlatformData = {
      searchQuery: '',
      setSearchQuery: vi.fn(),
      platformMetrics: {
        totalTenants: 41,
        totalActiveUsers: 52,
        totalStudentsManaged: 630,
        activeSubscriptions: 17,
        revenueThisMonth: '74000.00',
        revenueCurrency: 'KES',
        revenueUnconvertedCurrencies: [],
      },
      tenantsList: [],
      paymentIssues: { count: 0, tenants: [] },
      paymentIssuesLoading: false,
      paymentIssuesError: null,
      refetchPaymentIssues: vi.fn(),
      quotaBreaches: [],
      quotaBreachesLoading: false,
      quotaBreachesError: null,
      refetchQuotaBreaches: vi.fn(),
      systemHealth: {
        database: 'healthy',
        storage: 'healthy',
        functions: 'healthy',
        lastChecked: '2026-08-14T12:34:56.000Z',
      },
      systemHealthLoading: false,
      systemHealthError: null,
      refetchSystemHealth: vi.fn(),
      isLoading: false,
      criticalError: null,
    };
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PlatformDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders measured health and labels unsupported adoption/performance signals as not monitored', () => {
    wrap(<PlatformDashboard />);

    expect(screen.getByText('3 / 3 healthy')).toBeTruthy();
    expect(screen.getByText('Operational')).toBeTruthy();
    expect(screen.queryByText('100%')).toBeNull();
    expect(screen.queryByText('120ms')).toBeNull();
    expect(screen.queryByText('0.01%')).toBeNull();
    expect(screen.queryByText(/Most used: Attendance, Grades, Finance/)).toBeNull();
    const notMonitored = screen.getAllByText('Not monitored');
    expect(notMonitored).toHaveLength(3);
  });

  it('shows measured degraded health instead of an unconditional green state', () => {
    mockPlatformData = {
      ...mockPlatformData,
      systemHealth: {
        database: 'healthy',
        storage: 'down',
        functions: 'healthy',
        lastChecked: 'health-check-77',
      },
    };

    wrap(<PlatformDashboard />);

    expect(screen.getByText('2 / 3 healthy')).toBeTruthy();
    expect(screen.getByText('Degraded')).toBeTruthy();
    expect(screen.queryByText('3 / 3 healthy')).toBeNull();
  });

  it('shows a retryable system-health error without a fabricated percentage', () => {
    const refetchSystemHealth = vi.fn();
    mockPlatformData = {
      ...mockPlatformData,
      systemHealth: undefined,
      systemHealthError: new Error('health probe unavailable'),
      refetchSystemHealth,
    };

    wrap(<PlatformDashboard />);

    const alert = screen.getByText('System health unavailable').closest('[role="alert"]');
    expect(alert).toBeTruthy();
    expect(screen.queryByText('100%')).toBeNull();
    expect(screen.queryByText(/healthy$/)).toBeNull();
    fireEvent.click(within(alert as HTMLElement).getByText('Retry'));
    expect(refetchSystemHealth).toHaveBeenCalledTimes(1);
  });

  it('does not turn a payment-query failure into a green all-clear', () => {
    mockPlatformData = {
      ...mockPlatformData,
      paymentIssues: undefined,
      paymentIssuesError: new Error('payments unavailable'),
    };

    wrap(<PlatformDashboard />);

    expect(screen.getByText('Payment issue data unavailable')).toBeTruthy();
    expect(screen.queryByText('No payment issues at this time')).toBeNull();
  });

  it('does not render a zero quota count when the quota query fails', () => {
    mockPlatformData = {
      ...mockPlatformData,
      quotaBreaches: undefined,
      quotaBreachesError: new Error('quota service unavailable'),
    };

    wrap(<PlatformDashboard />);

    const quotaBlock = screen.getByText('Quota Breaches').parentElement as HTMLElement;
    expect(within(quotaBlock).getByText('Quota breach data unavailable')).toBeTruthy();
    expect(within(quotaBlock).queryByText('0')).toBeNull();
    expect(within(quotaBlock).queryByText('Current breach feed; capped at 50')).toBeNull();
  });

  it('preserves verified empty payment and quota results as real empty states', () => {
    wrap(<PlatformDashboard />);

    expect(screen.getByText('No payment issues at this time')).toBeTruthy();
    const quotaBlock = screen.getByText('Quota Breaches').parentElement as HTMLElement;
    expect(within(quotaBlock).getByText('0')).toBeTruthy();
    expect(within(quotaBlock).getByText('Current breach feed; capped at 50')).toBeTruthy();
    expect(screen.queryByText('Payment issue data unavailable')).toBeNull();
    expect(screen.queryByText('Quota breach data unavailable')).toBeNull();
  });

  it('renders the quota breach cap as a lower bound instead of a complete count', () => {
    mockPlatformData = {
      ...mockPlatformData,
      quotaBreaches: Array.from({ length: 50 }, (_, index) => ({
        tenant_id: `tenant-${index}`,
        tenant_name: `Tenant ${index}`,
        counter_key: 'students',
        current_value: 101,
        limit_value: 100,
      })),
    };

    wrap(<PlatformDashboard />);

    const quotaBlock = screen.getByText('Quota Breaches').parentElement as HTMLElement;
    expect(within(quotaBlock).getByText('50+')).toBeTruthy();
    expect(within(quotaBlock).getByText('Current breach feed; capped at 50')).toBeTruthy();
    expect(within(quotaBlock).queryByText('50')).toBeNull();
    expect(within(quotaBlock).queryByText('Tenants currently over limits')).toBeNull();
  });

  // R6-28: "View All Payment Issues" must not carry the unread ?filter=issues
  // param (it was a no-op); it now points at the subscriptions page where
  // payment-issue tenants actually surface.
  it('View All Payment Issues navigates without a dead filter param', () => {
    mockPlatformData = {
      ...mockPlatformData,
      paymentIssues: { count: 2, tenants: [{ tenant_id: 'x', tenants: { name: 'Acme' } }] },
    };
    wrap(<PlatformDashboard />);
    fireEvent.click(screen.getByText(/View All Payment Issues/i));
    expect(mockNavigate).toHaveBeenCalledWith('/platform-admin/subscriptions');
    expect(mockNavigate).not.toHaveBeenCalledWith('/platform-admin/revenue?filter=issues');
  });

  it('routes tenant list and active-tenant actions through the admitted platform-admin hierarchy', () => {
    mockPlatformData = {
      ...mockPlatformData,
      tenantsList: [
        {
          id: 'tenant-1',
          name: 'Acme School',
          type: 'School',
          subscription_plan: 'Gold',
          student_count: 120,
          status: 'active',
          created_date: '2026-01-01',
        },
      ],
    };
    wrap(<PlatformDashboard />);

    fireEvent.click(screen.getByText(/View All Tenants/i));
    fireEvent.click(screen.getByLabelText('View Acme School'));
    // FR-016 / O-05-2: no impersonation shortcut is offered.
    expect(screen.queryByLabelText('Manage Acme School')).toBeNull();
    fireEvent.click(screen.getByText('Suspend'));

    expect(mockNavigate.mock.calls).toEqual(
      expect.arrayContaining([
        ['/platform-admin/tenants'],
        ['/platform-admin/tenants/tenant-1'],
        ['/platform-admin/tenants/tenant-1?action=suspend'],
      ])
    );
    expect(mockNavigate.mock.calls.flat()).not.toContain('/platform-admin/tenants/tenant-1?action=impersonate');
  });

  it('routes reactivation and payment-issue suspension to admitted tenant details', () => {
    mockPlatformData = {
      ...mockPlatformData,
      tenantsList: [
        {
          id: 'tenant-2',
          name: 'Beta School',
          type: 'School',
          subscription_plan: 'Free',
          student_count: 20,
          status: 'suspended',
          created_date: '2026-02-01',
        },
      ],
      paymentIssues: {
        count: 1,
        tenants: [{ tenant_id: 'tenant-3', tenants: { name: 'Gamma School' } }],
      },
    };
    wrap(<PlatformDashboard />);

    fireEvent.click(screen.getByText('Reactivate'));
    fireEvent.click(screen.getByText('Suspend'));

    expect(mockNavigate).toHaveBeenCalledWith('/platform-admin/tenants/tenant-2?action=reactivate');
    expect(mockNavigate).toHaveBeenCalledWith('/platform-admin/tenants/tenant-3?action=suspend');
  });

  it('formats the exact revenue tile in the currency the backend reports', () => {
    mockPlatformData = {
      ...mockPlatformData,
      platformMetrics: {
        totalTenants: 2,
        totalActiveUsers: 0,
        totalStudentsManaged: 0,
        activeSubscriptions: 1,
        revenueThisMonth: '541800.00',
        revenueCurrency: 'KES',
        revenueMixedCurrency: true,
        revenueUnconvertedCurrencies: [],
      },
    };
    wrap(<PlatformDashboard />);
    expect(screen.getAllByText('KSh 541,800').length).toBeGreaterThan(0);
  });

  it('warns which currencies were excluded for want of an exchange rate', () => {
    mockPlatformData = {
      ...mockPlatformData,
      platformMetrics: {
        totalTenants: 2,
        totalActiveUsers: 0,
        totalStudentsManaged: 0,
        activeSubscriptions: 1,
        revenueThisMonth: '500000.00',
        revenueCurrency: 'KES',
        revenueMixedCurrency: true,
        revenueUnconvertedCurrencies: ['GHS', 'NGN'],
      },
    };
    wrap(<PlatformDashboard />);
    // Silently dropping the money would understate revenue; folding it in at
    // parity would overstate it. The page says so instead.
    expect(
      screen.getAllByText(/Excludes GHS, NGN — no exchange rate on file/).length
    ).toBeGreaterThan(0);
  });

  it('renders revenue beyond IEEE safe integer range without rounding it', () => {
    mockPlatformData = {
      ...mockPlatformData,
      platformMetrics: {
        totalTenants: 1,
        totalActiveUsers: 1,
        totalStudentsManaged: 1,
        activeSubscriptions: 1,
        revenueThisMonth: '90071992547409.91',
        revenueCurrency: 'KES',
        revenueUnconvertedCurrencies: [],
      },
    };
    wrap(<PlatformDashboard />);
    expect(screen.getAllByText('KSh 90,071,992,547,409.91').length)
      .toBeGreaterThan(0);
  });
});
