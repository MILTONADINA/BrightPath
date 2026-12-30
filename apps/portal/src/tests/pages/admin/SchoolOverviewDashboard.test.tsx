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

const stats = vi.hoisted(() => ({
  state: {
    data: null as { totalStudents: number; totalStaff: number; totalClasses: number; pendingInvites: number } | null,
    isLoading: true,
    error: null as Error | null,
  },
}));

vi.mock('@/hooks/useSchoolStats', () => ({
  useSchoolStats: () => stats.state,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import SchoolOverviewDashboard from '@/pages/admin/SchoolOverviewDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SchoolOverviewDashboard', () => {
  beforeEach(() => {
    stats.state = { data: null, isLoading: true, error: null };
  });

  it('shows only a progress indicator while stats load', () => {
    const { getByRole, queryByTestId } = wrap(<SchoolOverviewDashboard />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByTestId('pageheader')).toBeNull();
  });

  it('shows each school statistic and the combined headcount once loaded', () => {
    stats.state = { data: { totalStudents: 1250, totalStaff: 80, totalClasses: 36, pendingInvites: 4 }, isLoading: false, error: null };
    const { getByText, getByTestId } = wrap(<SchoolOverviewDashboard />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'School Overview');
    expect(getByText((1250).toLocaleString())).toBeInTheDocument();
    expect(getByText('80')).toBeInTheDocument();
    expect(getByText('36')).toBeInTheDocument();
    expect(getByText('4')).toBeInTheDocument();
    expect(getByText('1330')).toBeInTheDocument();
  });

  it('shows the error state instead of zero statistics when stats fail or are missing', () => {
    stats.state = { data: null, isLoading: false, error: new Error('offline') };
    const { getByTestId, queryByText } = wrap(<SchoolOverviewDashboard />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('Total Students')).toBeNull();
  });
});
