import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

let mockPlatformData: Record<string, unknown> = {
  searchQuery: '', setSearchQuery: vi.fn(),
  platformMetrics: undefined, tenantsList: [], paymentIssues: { count: 0, tenants: [] },
  quotaBreaches: [], isLoading: false, criticalError: null,
};
vi.mock('@/hooks/usePlatformDashboardData', () => ({
  usePlatformDashboardData: () => mockPlatformData,
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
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
  }
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/PlatformSystemCards', () => ({
  PlatformSystemCards: (props: any) => <div data-testid="PlatformSystemCards">{props.children || 'PlatformSystemCards'}</div>
}));

import PlatformDashboard from '@/pages/platform/PlatformDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PlatformDashboard', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockPlatformData = {
      searchQuery: '', setSearchQuery: vi.fn(),
      platformMetrics: undefined, tenantsList: [], paymentIssues: { count: 0, tenants: [] },
      quotaBreaches: [], isLoading: false, criticalError: null,
    };
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PlatformDashboard />);
    expect(container).toBeTruthy();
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
      tenantsList: [{
        id: 'tenant-1', name: 'Acme School', type: 'School', subscription_plan: 'Gold',
        student_count: 120, status: 'Active', created_date: '2026-01-01',
      }],
    };
    wrap(<PlatformDashboard />);

    fireEvent.click(screen.getByText(/View All Tenants/i));
    fireEvent.click(screen.getByLabelText('View Acme School'));
    fireEvent.click(screen.getByLabelText('Manage Acme School'));
    fireEvent.click(screen.getByText('Suspend'));

    expect(mockNavigate.mock.calls).toEqual(expect.arrayContaining([
      ['/platform-admin/tenants'],
      ['/platform-admin/tenants/tenant-1'],
      ['/platform-admin/tenants/tenant-1?action=impersonate'],
      ['/platform-admin/tenants/tenant-1?action=suspend'],
    ]));
  });

  it('routes reactivation and payment-issue suspension to admitted tenant details', () => {
    mockPlatformData = {
      ...mockPlatformData,
      tenantsList: [{
        id: 'tenant-2', name: 'Beta School', type: 'School', subscription_plan: 'Free',
        student_count: 20, status: 'Suspended', created_date: '2026-02-01',
      }],
      paymentIssues: { count: 1, tenants: [{ tenant_id: 'tenant-3', tenants: { name: 'Gamma School' } }] },
    };
    wrap(<PlatformDashboard />);

    fireEvent.click(screen.getByText('Reactivate'));
    fireEvent.click(screen.getByText('Suspend'));

    expect(mockNavigate).toHaveBeenCalledWith('/platform-admin/tenants/tenant-2?action=reactivate');
    expect(mockNavigate).toHaveBeenCalledWith('/platform-admin/tenants/tenant-3?action=suspend');
  });

  it('formats the revenue tile in the currency the backend reports', async () => {
    // The tile used to call formatCurrency() with no currency, which defaults to
    // KES — so a converted/mixed-currency platform total was always labelled KES.
    const { formatCurrency } = await import('@/lib/utils');
    mockPlatformData = {
      ...mockPlatformData,
      platformMetrics: {
        totalTenants: 2, totalActiveUsers: 0, totalStudentsManaged: 0,
        revenueThisMonth: 541800, revenueCurrency: 'KES',
        revenueMixedCurrency: true, revenueUnconvertedCurrencies: [],
      },
    };
    wrap(<PlatformDashboard />);
    expect(formatCurrency).toHaveBeenCalledWith(541800, 'KES');
  });

  it('warns which currencies were excluded for want of an exchange rate', () => {
    mockPlatformData = {
      ...mockPlatformData,
      platformMetrics: {
        totalTenants: 2, totalActiveUsers: 0, totalStudentsManaged: 0,
        revenueThisMonth: 500000, revenueCurrency: 'KES',
        revenueMixedCurrency: true, revenueUnconvertedCurrencies: ['GHS', 'NGN'],
      },
    };
    wrap(<PlatformDashboard />);
    // Silently dropping the money would understate revenue; folding it in at
    // parity would overstate it. The page says so instead.
    expect(screen.getAllByText(/Excludes GHS, NGN — no exchange rate on file/).length).toBeGreaterThan(0);
  });
});
