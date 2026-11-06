import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const schoolStatsMock = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useSchoolStats', () => ({ useSchoolStats: () => schoolStatsMock() }));

const gradeLevelOverviewMock = vi.fn();
const announcementsMock = vi.fn();
const calendarEventsMock = vi.fn();

vi.mock('@/hooks/useGradeLevelOverview', () => ({
  useGradeLevelOverview: () => gradeLevelOverviewMock()
}));

vi.mock('@/hooks/useAnnouncements', () => ({
  useAnnouncements: () => announcementsMock()
}));

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: (...args: unknown[]) => calendarEventsMock(...args)
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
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

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: (props: any) => <div data-testid="school-stats-error">{props.title}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="school-stats-loading">Loading school statistics</div>
}));

import PrimaryDashboard from '@/pages/primary/PrimaryDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  schoolStatsMock.mockReset();
  schoolStatsMock.mockReturnValue({
    data: {
      totalStudents: 731, activeStudents: 709, totalStaff: 29, totalClasses: 17,
      attendanceRate: 93, passRate: 81, pendingInvites: 3,
    },
    isLoading: false, error: null, refetch: vi.fn(),
  });
  gradeLevelOverviewMock.mockReset();
  announcementsMock.mockReset();
  calendarEventsMock.mockReset();
  // Default: empty real data, not loading.
  gradeLevelOverviewMock.mockReturnValue({ data: [], isLoading: false, error: null, refetch: vi.fn() });
  announcementsMock.mockReturnValue({ announcements: [], isLoading: false, error: null, refetch: vi.fn() });
  calendarEventsMock.mockReturnValue({ data: [], isLoading: false, error: null, refetch: vi.fn() });
});

describe('PrimaryDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<PrimaryDashboard />);
    expect(container).toBeTruthy();
  });

  it('shows an error and no fabricated headline zeroes when school stats fail', () => {
    schoolStatsMock.mockReturnValue({
      data: undefined, isLoading: false, error: new Error('stats unavailable'), refetch: vi.fn(),
    });

    const { getByTestId, queryByText } = wrap(<PrimaryDashboard />);

    expect(getByTestId('school-stats-error')).toBeTruthy();
    expect(queryByText('0%')).toBeNull();
    expect(queryByText('0')).toBeNull();
    expect(queryByText('Classes')).toBeNull();
  });

  it('does not render headline metrics while school stats are loading', () => {
    schoolStatsMock.mockReturnValue({
      data: undefined, isLoading: true, error: null, refetch: vi.fn(),
    });

    const { getByTestId, queryByText } = wrap(<PrimaryDashboard />);

    expect(getByTestId('school-stats-loading')).toBeTruthy();
    expect(queryByText('0%')).toBeNull();
    expect(queryByText('Total Students')).toBeNull();
  });

  it('renders the exact successful class and attendance values from the shared adapter', () => {
    const { getByText } = wrap(<PrimaryDashboard />);

    expect(getByText('731')).toBeTruthy();
    expect(getByText('29')).toBeTruthy();
    expect(getByText('17')).toBeTruthy();
    expect(getByText('93%')).toBeTruthy();
  });

  it('preserves a successful all-zero stats response as genuine zeroes', () => {
    schoolStatsMock.mockReturnValue({
      data: {
        totalStudents: 0, activeStudents: 0, totalStaff: 0, totalClasses: 0,
        attendanceRate: 0, passRate: 0, pendingInvites: 0,
      },
      isLoading: false, error: null, refetch: vi.fn(),
    });

    const { getAllByText, getByText, queryByTestId } = wrap(<PrimaryDashboard />);

    expect(getAllByText('0')).toHaveLength(3);
    expect(getByText('0%')).toBeTruthy();
    expect(queryByTestId('school-stats-error')).toBeNull();
  });

  it('points the Mark Attendance quick action at the registered tracker (not unrouted /attendance/mark)', () => {
    const { getByText } = wrap(<PrimaryDashboard />);
    const link = getByText('Mark Attendance').closest('a');
    expect(link).toBeTruthy();
    expect(link?.getAttribute('href')).toBe('/attendance/tracker');
    expect(link?.getAttribute('href')).not.toBe('/attendance/mark');
  });

  it('renders real grade-level overview rows from the backend (no hardcoded "Grade 1" 45/96% figures)', () => {
    gradeLevelOverviewMock.mockReturnValue({
      data: [
        { gradeLevelId: 'g1', name: 'Standard 3', level: 3, students: 31, classes: 1, avgAttendance: 88 },
      ],
      isLoading: false,
    });
    const { getByText, queryByText } = wrap(<PrimaryDashboard />);
    expect(getByText('Standard 3')).toBeTruthy();
    expect(getByText(/31 students/)).toBeTruthy();
    expect(getByText('88%')).toBeTruthy();
    // The old fabricated rows must be gone.
    expect(queryByText(/45 students/)).toBeNull();
  });

  it('shows an honest placeholder, not 0%, when avgAttendance is withheld (INV-TENANCY-020)', () => {
    gradeLevelOverviewMock.mockReturnValue({
      data: [
        { gradeLevelId: 'g1', name: 'Standard 3', level: 3, students: 31, classes: 1, avgAttendance: null },
      ],
      isLoading: false,
    });
    const { getByText, queryByText } = wrap(<PrimaryDashboard />);
    expect(getByText('Standard 3')).toBeTruthy();
    expect(getByText(/31 students/)).toBeTruthy();
    expect(getByText('Not available')).toBeTruthy();
    expect(queryByText('0%')).toBeNull();
  });

  it('shows an empty state for grades/announcements/events instead of fabricated data when the backend returns nothing', () => {
    const { getByText, queryByText } = wrap(<PrimaryDashboard />);
    expect(getByText('No grade levels configured yet.')).toBeTruthy();
    expect(getByText('No announcements yet.')).toBeTruthy();
    expect(getByText('No upcoming events.')).toBeTruthy();
    // None of the old hardcoded announcements/events survive.
    expect(queryByText('CAT 2 Schedule Released')).toBeNull();
    expect(queryByText('Parent-Teacher Meeting')).toBeNull();
    // The fabricated "+12 this term" change badge is removed.
    expect(queryByText('+12 this term')).toBeNull();
  });

  it.each([
    ['grade levels', gradeLevelOverviewMock, { data: [], isLoading: false }],
    ['announcements', announcementsMock, { announcements: [], isLoading: false }],
    ['calendar events', calendarEventsMock, { data: [], isLoading: false }],
  ])('renders a distinct error instead of an empty %s panel', (_label, hook, base) => {
    hook.mockReturnValue({ ...base, error: new Error('read failed'), refetch: vi.fn() });
    const { getByText, queryByText } = wrap(<PrimaryDashboard />);
    expect(getByText('Failed to load dashboard details')).toBeTruthy();
    expect(queryByText('No grade levels configured yet.')).toBeNull();
    expect(queryByText('No announcements yet.')).toBeNull();
    expect(queryByText('No upcoming events.')).toBeNull();
  });

  it('renders real announcements and upcoming events from their hooks', () => {
    announcementsMock.mockReturnValue({
      announcements: [
        { id: 'a1', title: 'Reopening Notice', type: 'info', created_at: new Date().toISOString() },
      ],
      isLoading: false,
    });
    calendarEventsMock.mockReturnValue({
      data: [
        { id: 'e1', title: 'Staff Briefing', event_type: 'meeting', start_date: new Date(Date.now() + 86400000).toISOString() },
      ],
      isLoading: false,
    });
    const { getByText } = wrap(<PrimaryDashboard />);
    expect(getByText('Reopening Notice')).toBeTruthy();
    expect(getByText('Staff Briefing')).toBeTruthy();
  });

  it('queries and filters calendar events using the tenant day at a timezone boundary', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T22:30:00.000Z')); // Aug 22 in Nairobi.
    try {
      calendarEventsMock.mockReturnValue({
        data: [
          { id: 'old', title: 'August 21 Event', event_type: 'meeting', start_date: '2026-08-21T00:00:00.000Z' },
          { id: 'today', title: 'August 22 Event', event_type: 'meeting', start_date: '2026-08-22T00:00:00.000Z' },
        ],
        isLoading: false,
      });

      const { getByText, queryByText } = wrap(<PrimaryDashboard />);

      expect(calendarEventsMock).toHaveBeenCalledWith('2026-08-22');
      expect(getByText('August 22 Event')).toBeTruthy();
      expect(queryByText('August 21 Event')).toBeNull();
      expect(getByText(/Saturday, August 22, 2026/)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
