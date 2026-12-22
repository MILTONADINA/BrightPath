import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const refetchDepartment = vi.fn();
const refetchStats = vi.fn();
let hodDepartmentResult: Record<string, unknown> = { data: [], isLoading: false, error: null, refetch: refetchDepartment };
let statsResult: Record<string, unknown> = { data: {}, isLoading: false, error: null, refetch: refetchStats };
vi.mock('@/hooks/useHODDepartment', () => ({
  useHODDepartment: () => hodDepartmentResult
}));

vi.mock('@/hooks/useDepartmentStats', () => ({
  useDepartmentStats: () => statsResult
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: any) => (
    <div data-testid="errorstate">
      <span>{(error as Error)?.message}</span>
      <button type="button" onClick={retry}>Retry</button>
    </div>
  )
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import HODDashboardNew from '@/pages/hod/HODDashboardNew';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('HODDashboardNew', () => {
  beforeEach(() => {
    refetchDepartment.mockClear();
    refetchStats.mockClear();
    hodDepartmentResult = { data: [], isLoading: false, error: null, refetch: refetchDepartment };
    statsResult = { data: {}, isLoading: false, error: null, refetch: refetchStats };
  });

  it('shows only the department loading message while the HOD department lookup is pending', () => {
    hodDepartmentResult = { data: undefined, isLoading: true, error: null, refetch: refetchDepartment };
    wrap(<HODDashboardNew />);
    expect(screen.getByTestId('loadingspinner')).toHaveAttribute('text', 'Loading department data...');
    expect(screen.queryByText(/You have not been assigned to a department yet/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
  });

  it('still shows the "not assigned" copy when the lookup honestly returns null', () => {
    hodDepartmentResult = { data: null, isLoading: false, error: null, refetch: refetchDepartment };
    wrap(<HODDashboardNew />);
    expect(screen.getByText(/You have not been assigned to a department yet/)).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
  });

  it('shows a retryable error - NOT "no department assigned" - when the lookup fails', () => {
    // Regression: an outage used to be swallowed into `department === null`, so a
    // real HOD was told to go ask their Principal for an assignment they already had.
    hodDepartmentResult = {
      data: undefined,
      isLoading: false,
      error: new Error('Request failed with status code 503'),
      refetch: refetchDepartment,
    };
    wrap(<HODDashboardNew />);
    expect(screen.getByTestId('errorstate')).toBeInTheDocument();
    expect(screen.getByText(/503/)).toBeInTheDocument();
    expect(
      screen.queryByText(/You have not been assigned to a department yet/),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Retry'));
    expect(refetchDepartment).toHaveBeenCalledTimes(1);
  });

  it('does not render a stats outage as four zero department facts', () => {
    hodDepartmentResult = { data: { id: 'd1', name: 'Science', code: 'SCI' }, isLoading: false, error: null, refetch: refetchDepartment };
    statsResult = { data: undefined, isLoading: false, error: new Error('stats unavailable'), refetch: refetchStats };
    wrap(<HODDashboardNew />);
    expect(screen.getByText('stats unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Department Staff')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry'));
    expect(refetchStats).toHaveBeenCalledTimes(1);
  });

  it('renders the department-linked metrics returned by the backend', () => {
    hodDepartmentResult = {
      data: { id: 'd1', name: 'Science', code: 'SCI' },
      isLoading: false,
      error: null,
      refetch: refetchDepartment,
    };
    statsResult = {
      data: {
        staffCount: 5,
        coursesCount: 4,
        activeAssessments: 3,
        pendingGrades: 2,
        passRate: 75,
      },
      isLoading: false,
      error: null,
      refetch: refetchStats,
    };

    wrap(<HODDashboardNew />);

    expect(screen.getByText('Active Courses')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(
      screen.getByText('2 grade records awaiting HOD verification'),
    ).toBeInTheDocument();
  });
});
