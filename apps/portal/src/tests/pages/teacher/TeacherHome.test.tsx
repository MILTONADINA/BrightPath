import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

type Q = { data: unknown; isLoading: boolean; error: Error | null; refetch: () => void };
const q = (data: unknown): Q => ({ data, isLoading: false, error: null, refetch: vi.fn() });

const h = vi.hoisted(() => {
  const idle = (): Q => ({ data: undefined, isLoading: false, error: null, refetch: () => undefined });
  return {
  timetable: idle(),
  classes: idle(),
  assessments: idle(),
  assessmentStats: idle(),
  attendanceStats: idle(),
  calls: [] as Array<[string, unknown[]]>,
  quickProps: null as Record<string, unknown> | null,
  };
});

const record = (name: string, args: unknown[]) => {
  h.calls.push([name, args]);
};

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'teacher-7' } }) }));
vi.mock('@/hooks/useTenantTimetableClock', () => ({ useTenantTimetableClock: () => ({ weekday: 1, minuteOfDay: 600 }) }));
vi.mock('@/hooks/useTimetable', () => ({
  useTeacherTimetable: (...args: unknown[]) => { record('useTeacherTimetable', args); return h.timetable; },
}));
vi.mock('@/hooks/useGrades', () => ({
  useAssessments: () => h.assessments,
  useTeacherAssessmentStats: (...args: unknown[]) => { record('useTeacherAssessmentStats', args); return h.assessmentStats; },
  useClassPerformanceOverview: (...args: unknown[]) => { record('useClassPerformanceOverview', args); return q([]); },
}));
vi.mock('@/hooks/useAttendanceStats', () => ({
  useTeacherAttendanceStats: (...args: unknown[]) => { record('useTeacherAttendanceStats', args); return h.attendanceStats; },
}));
vi.mock('@/hooks/useActivityFeed', () => ({
  useRecentTeacherActivity: (...args: unknown[]) => { record('useRecentTeacherActivity', args); return q([]); },
}));
vi.mock('@/hooks/useTeacherPortal', () => ({ useTeacherClasses: () => h.classes }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: { title: string; description: string }) => <header><h1>{title}</h1><p>{description}</p></header>,
}));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div role="status">Loading</div> }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => <button onClick={retry}>{title}</button>,
}));
vi.mock('@/pages/teacher/TeacherHomeTodaySchedule', () => ({
  TodaySchedule: ({ todaySlots }: { todaySlots: unknown[] }) => <div data-testid="today">{todaySlots.length} slots today</div>,
}));
vi.mock('@/pages/teacher/TeacherHomeQuickActions', () => ({
  QuickActionsAndStats: (props: Record<string, unknown>) => {
    h.quickProps = props;
    return <div data-testid="quick" />;
  },
}));
vi.mock('@/pages/teacher/TeacherHomeClassesActivity', () => ({
  ClassesAndActivity: () => <div data-testid="classes-activity" />,
}));

import TeacherHome from '@/pages/teacher/TeacherHome';

describe('TeacherHome', () => {
  beforeEach(() => {
    h.timetable = q([]);
    h.classes = q([]);
    h.assessments = q([]);
    h.assessmentStats = q({ ungradedSubmissions: 4 });
    h.attendanceStats = q({ pendingSessions: 2 });
    h.calls = [];
    h.quickProps = null;
  });

  it('shows the Teacher Dashboard and queries every per-teacher hook with the signed-in teacher id', () => {
    render(<TeacherHome />);
    expect(screen.getByRole('heading', { name: 'Teacher Dashboard' })).toBeInTheDocument();
    expect(screen.getByTestId('today')).toBeInTheDocument();
    expect(screen.getByTestId('classes-activity')).toBeInTheDocument();
    expect(h.calls).toEqual(expect.arrayContaining([
      ['useTeacherTimetable', ['teacher-7']],
      ['useTeacherAttendanceStats', ['teacher-7']],
      ['useTeacherAssessmentStats', ['teacher-7']],
      ['useRecentTeacherActivity', ['teacher-7', 5]],
      ['useClassPerformanceOverview', ['teacher-7']],
    ]));
  });

  it('derives class/student counts, pending assessments and attendance to mark for the quick stats', () => {
    h.classes = q([{ id: 'c1', studentCount: 30 }, { id: 'c2', studentCount: 12 }]);
    h.assessments = q([
      { id: 'a1', workflow_status: 'draft' },
      { id: 'a2', workflow_status: 'submitted' },
      { id: 'a3', workflow_status: 'published' },
    ]);
    h.timetable = q([
      { day_of_week: 'monday', start_time: '08:00', end_time: '08:40', class_sections: { name: '7A' } },
      { day_of_week: 'tuesday', start_time: '08:00', end_time: '08:40', class_sections: { name: '7B' } },
    ]);
    render(<TeacherHome />);
    expect(h.quickProps).toEqual(expect.objectContaining({
      classCount: 2,
      studentCount: 42,
      attendanceToMark: 2,
      ungradedCount: 4,
      pendingAssessmentCount: 2,
      todaySlotsCount: 1,
    }));
    expect(screen.getByTestId('today')).toHaveTextContent('1 slots today');
  });

  it('replaces the dashboard with a retryable error when schedule and classes both fail to load', () => {
    const scheduleRefetch = vi.fn();
    const classesRefetch = vi.fn();
    h.timetable = { data: undefined, isLoading: false, error: new Error('offline'), refetch: scheduleRefetch };
    h.classes = { data: undefined, isLoading: false, error: new Error('offline'), refetch: classesRefetch };
    render(<TeacherHome />);
    expect(screen.queryByTestId('quick')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Failed to load dashboard' }));
    expect(scheduleRefetch).toHaveBeenCalledTimes(1);
    expect(classesRefetch).toHaveBeenCalledTimes(1);
  });

  it('shows a loading spinner while the schedule loads', () => {
    h.timetable = { data: undefined, isLoading: true, error: null, refetch: vi.fn() };
    render(<TeacherHome />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });
});
