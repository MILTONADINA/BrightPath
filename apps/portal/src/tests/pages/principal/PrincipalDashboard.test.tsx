import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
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
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({
      pathname: '/',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    }),
  };
});

const usePrincipalDashboardMock = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/usePrincipalDashboard', () => ({
  usePrincipalDashboard: usePrincipalDashboardMock,
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn(),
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
  ErrorState: ({ title, message }: { title: string; message: string }) => (
    <div data-testid="errorstate">
      <span>{title}</span>
      <span>{message}</span>
    </div>
  ),
}));

vi.mock('@/components/principal/PrincipalStatsGrid', () => ({
  PrincipalStatsGrid: ({ pendingCount }: { pendingCount: number | null }) => (
    <div data-testid="principalstatsgrid">Pending: {pendingCount ?? 'Unavailable'}</div>
  ),
}));

import PrincipalDashboard from '@/pages/principal/PrincipalDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('PrincipalDashboard', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    usePrincipalDashboardMock.mockReturnValue({
      isLoading: false,
      criticalError: null,
      totalStudents: 120,
      totalStaff: 37,
      attendanceRate: 94,
      attendanceStats: { present: 112, absent: 8 },
      feeCollectionRate: 80,
      pendingCount: 6,
      assessments: [],
      recentCommunications: [],
      communicationsError: null,
      upcomingEvents: [],
      eventsError: null,
      systemAlerts: [],
      alertsError: null,
      overdueFees: { count: 0, total: '0.00', currency: null },
      overdueFeesError: null,
    });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PrincipalDashboard />);
    expect(container).toBeTruthy();
  });

  // R6-18: the "Add Student" quick action must use ?action=new (the value
  // Students.tsx actually handles), matching the working AdminDashboard sibling.
  it('Add Student quick action navigates with ?action=new (handled by Students)', () => {
    wrap(<PrincipalDashboard />);
    fireEvent.click(screen.getByText('Add Student'));
    expect(mockNavigate).toHaveBeenCalledWith('/students?action=new');
    // guard against regression to the unhandled value
    expect(mockNavigate).not.toHaveBeenCalledWith('/students?action=add');
  });

  // R6-15 caller side: Send Announcement still deep-links with ?action=compose
  // (now honoured by the Communication page).
  it('Send Announcement quick action deep-links to ?action=compose', () => {
    wrap(<PrincipalDashboard />);
    fireEvent.click(screen.getByText('Send Announcement'));
    expect(mockNavigate).toHaveBeenCalledWith('/communication?action=compose');
  });

  it('preserves verified empty operational states', () => {
    wrap(<PrincipalDashboard />);

    expect(screen.getByText('No recent communications')).toBeInTheDocument();
    expect(screen.getByText('No upcoming events')).toBeInTheDocument();
    expect(screen.getByText('No alerts at this time')).toBeInTheDocument();
    expect(screen.getByTestId('principalstatsgrid')).toHaveTextContent('Pending: 6');
  });

  it('renders communication and event outages instead of empty-state claims', () => {
    usePrincipalDashboardMock.mockReturnValue({
      ...usePrincipalDashboardMock(),
      recentCommunications: undefined,
      communicationsError: new Error('communications unavailable'),
      upcomingEvents: undefined,
      eventsError: new Error('events unavailable'),
    });

    wrap(<PrincipalDashboard />);

    expect(screen.getByText('Failed to load communications')).toBeInTheDocument();
    expect(screen.getByText('Failed to load events')).toBeInTheDocument();
    expect(screen.queryByText('No recent communications')).not.toBeInTheDocument();
    expect(screen.queryByText('No upcoming events')).not.toBeInTheDocument();
  });

  it('renders alert verification failure instead of a green all-clear claim', () => {
    usePrincipalDashboardMock.mockReturnValue({
      ...usePrincipalDashboardMock(),
      systemAlerts: undefined,
      alertsError: new Error('alerts unavailable'),
      overdueFees: undefined,
      overdueFeesError: new Error('overdue fees unavailable'),
    });

    wrap(<PrincipalDashboard />);

    expect(screen.getByText('Alerts unavailable')).toBeInTheDocument();
    expect(
      screen.getByText('Unable to verify system alerts and overdue fees.')
    ).toBeInTheDocument();
    expect(screen.queryByText('No alerts at this time')).not.toBeInTheDocument();
  });
});
