import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mutable state shared with hoisted mock factories so individual tests can
// inject the student profile / timetable rows and capture TimetableCard props.
const state = vi.hoisted(() => ({
  profile: [] as unknown,
  timetable: [] as unknown[],
  timetableProps: null as any,
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useTimetable', () => ({
  useStudentTimetable: () => ({ data: state.timetable, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useTenantTimetableClock', () => ({
  useTenantTimetableClock: () => ({
    weekday: 1,
    minuteOfDay: 12 * 60,
    dateLabel: 'Monday, August 25, 2026',
  }),
}));

vi.mock('@/hooks/useGrades', () => ({
  useStudentAssignments: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useCommunication', () => ({
  useStudentAnnouncements: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useFees', () => ({
  useStudentFeeSummary: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useAttendanceStats', () => ({
  useStudentAttendanceStats: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useStudentPortal', () => ({
  useStudentProfile: () => ({ data: state.profile, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentCoursesCount: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentRecentGrades: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" data-description={props.description}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/pages/student/StudentTimetableCard', () => ({
  TimetableCard: (props: any) => { state.timetableProps = props; return <div data-testid="TimetableCard">TimetableCard</div>; },
  StudentStatsCards: (props: any) => <div data-testid="StudentStatsCards">{props.children || 'StudentStatsCards'}</div>
}));

vi.mock('@/pages/student/StudentGradesAttendanceCards', () => ({
  GradesCard: (props: any) => <div data-testid="GradesCard">{props.children || 'GradesCard'}</div>,
  AttendanceCard: (props: any) => <div data-testid="AttendanceCard">{props.children || 'AttendanceCard'}</div>,
  AssignmentsAnnouncementsCards: (props: any) => <div data-testid="AssignmentsAnnouncementsCards">{props.children || 'AssignmentsAnnouncementsCards'}</div>
}));

import StudentHome from '@/pages/student/StudentHome';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// The tenant clock mock fixes the school-local day independently of the host.
function todayDayName(): string {
  return 'monday';
}

describe('StudentHome', () => {
  beforeEach(() => {
    state.profile = [];
    state.timetable = [];
    state.timetableProps = null;
  });

  it('tells an account with no linked student profile to contact the administrator', () => {
    state.profile = null;
    const { getByText, getByTestId } = wrap(<StudentHome />);
    expect(getByText('Student profile not found')).toBeTruthy();
    expect(getByText(/contact your administrator/)).toBeTruthy();
    expect(getByTestId('pageheader').getAttribute('data-description')).toBe('Your academic progress and schedule');
  });

  it('normalizes @db.Time ISO strings and resolves the current period', () => {
    state.profile = { id: 's1' };
    // Full-day slot with ISO @db.Time serialization; always covers "now".
    state.timetable = [{
      id: 'slot1',
      day_of_week: todayDayName(),
      start_time: '1970-01-01T00:00:00.000Z',
      end_time: '1970-01-01T23:59:00.000Z',
      subjects: { name: 'Mathematics' },
      room: '12A',
    }];

    wrap(<StudentHome />);

    const props = state.timetableProps;
    expect(props).toBeTruthy();
    // Without normalization split(':').map(Number) yields NaN and this stays undefined.
    expect(props.currentPeriod).toBeTruthy();
    expect(props.currentPeriod.start_time).toBe('00:00');
    expect(props.currentPeriod.end_time).toBe('23:59');
    // Rendered slot times are wall-clock, not raw ISO.
    expect(props.todaySlots[0].start_time).toBe('00:00');
    expect(props.todaySlots[0].end_time).toBe('23:59');
  });

  it('passes plain HH:MM values through unchanged', () => {
    state.profile = { id: 's2' };
    state.timetable = [{
      id: 'slot2',
      day_of_week: todayDayName(),
      start_time: '00:00',
      end_time: '23:59',
      subjects: { name: 'History' },
      room: '3B',
    }];

    wrap(<StudentHome />);

    const props = state.timetableProps;
    expect(props.currentPeriod).toBeTruthy();
    expect(props.currentPeriod.start_time).toBe('00:00');
    expect(props.todaySlots[0].end_time).toBe('23:59');
  });
});
