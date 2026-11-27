import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, render, waitFor, fireEvent } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AttendanceTable, Enrollment } from '@/pages/MarkAttendanceTable';
import type { useConfiguredAttendanceSession } from '@/pages/useConfiguredAttendanceSession';

type Configured = ReturnType<typeof useConfiguredAttendanceSession>;
const fixture = vi.hoisted(() => ({
  classId: undefined as string | undefined,
  enrollments: [] as Enrollment[],
  enrollmentsError: null as Error | null,
  configured: null as Configured | null,
  tableProps: null as ComponentProps<typeof AttendanceTable> | null,
  bulkApproved: false,
  isOnline: true,
  submit: vi.fn(),
  loadSession: vi.fn(),
}));

vi.mock('@/pages/attendance-bulk-mark', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/attendance-bulk-mark')>()),
  isAttendanceBulkMarkingApproved: () => fixture.bulkApproved,
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Accra' }, isLoading: false }),
}));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useParams: () => ({ classId: fixture.classId }),
  useSearchParams: () => [new URLSearchParams('date=2026-08-10&session=morning'), vi.fn()],
}));
vi.mock('@/pages/useConfiguredAttendanceSession', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/useConfiguredAttendanceSession')>()),
  useConfiguredAttendanceSession: (...args: unknown[]) => {
    fixture.loadSession(...args);
    return fixture.configured;
  },
}));
vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: () => ({
    data: fixture.enrollmentsError ? undefined : fixture.enrollments,
    isLoading: false,
    error: fixture.enrollmentsError,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useOffline', () => ({
  useNetworkStatus: () => ({ isOnline: fixture.isOnline }),
}));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/attendance/ConflictResolutionDialog', () => ({
  ConflictResolutionDialog: () => null,
}));
vi.mock('@/pages/MarkAttendanceTable', () => ({
  AttendanceTable: (props: ComponentProps<typeof AttendanceTable>) => {
    fixture.tableProps = props;
    return <div data-testid="AttendanceTable" />;
  },
  AttendanceStatsCards: () => <div />,
}));

import MarkAttendance from '@/pages/MarkAttendance';

function wrap() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><MarkAttendance /></MemoryRouter></QueryClientProvider>);
}

function setRoster(ids: string[]) {
  fixture.enrollments = ids.map((student_id) => ({ student_id, class_sections: { name: 'Blue' } }));
  fixture.configured!.roster = ids.map((learner_id) => ({ learner_id, status: 'UNMARKED' }));
}

const draft = () => fixture.tableProps!.attendance;

describe('MarkAttendance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fixture.classId = 'class-1';
    fixture.enrollments = [];
    fixture.enrollmentsError = null;
    fixture.tableProps = null;
    fixture.bulkApproved = false;
    fixture.isOnline = true;
    fixture.configured = {
      state: 'ready',
      session: {
        id: 'session-1', organization_id: 'org-1', cohort_id: 'class-1',
        session_date: '2026-08-10', configured_session_id: 'morning',
        policy_version_id: 'policy-1', roster_version: 3, status: 'open',
        opened_at: '2026-08-10T08:00:00Z',
      },
      roster: [], enabledStatuses: ['present', 'absent'], isSubmitting: false,
      submit: fixture.submit, conflictData: null, resolveConflict: vi.fn(), dismissConflict: vi.fn(),
    };
  });

  it('renders without crashing', () => {
    fixture.classId = undefined;
    expect(wrap().getByText(/Class ID is missing/)).toBeInTheDocument();
  });

  // LB-18: online-only capture disables save and sends no intent while offline.
  it('blocks saving a complete register offline without queuing a submission', () => {
    setRoster(['student-1']);
    fixture.isOnline = false;
    const { getByRole, getByText } = wrap();
    act(() => fixture.tableProps!.onStatusChange('student-1', 'present'));
    const save = getByRole('button', { name: 'Save Attendance' });
    expect(draft()['student-1'].status).toBe('present');
    expect(save).toBeDisabled();
    expect(getByText(/Nothing is saved until you reconnect/)).toBeInTheDocument();
    fireEvent.click(save);
    expect(fixture.submit).not.toHaveBeenCalled();
  });

  it('renders a distinct roster-failure state instead of an empty class', () => {
    fixture.enrollmentsError = new Error('Paginated response omitted authoritative page metadata');
    const { getByRole, queryByText, getByText } = wrap();
    expect(getByRole('alert')).toHaveTextContent(/roster could not be loaded/i);
    expect(getByText(/Do not mark attendance from it/i)).toBeInTheDocument();
    expect(getByRole('button', { name: /Retry loading roster/i })).toBeInTheDocument();
    expect(queryByText(/No students enrolled in this class/i)).toBeNull();
    expect(fixture.tableProps).toBeNull();
  });

  it('blocks the register when existing attendance cannot be read', () => {
    setRoster(['student-1']);
    fixture.configured!.state = 'error';
    const { getByText, getByRole, queryByText } = wrap();
    expect(getByText(/existing marks are unknown/i)).toBeInTheDocument();
    expect(getByRole('button', { name: /Retry loading attendance/i })).toBeInTheDocument();
    expect(queryByText(/Save Attendance/i)).toBeNull();
    expect(fixture.tableProps).toBeNull();
  });

  it('hydrates every server roster learner as visibly unmarked, never present', async () => {
    setRoster(['student-1', 'student-2']);
    const { getByText, getByRole } = wrap();
    await waitFor(() => expect(draft()).toEqual({
      'student-1': { status: 'unmarked', remarks: '' },
      'student-2': { status: 'unmarked', remarks: '' },
    }));
    expect(getByText(/2 students are not marked/i)).toBeInTheDocument();
    expect(getByRole('button', { name: 'Save Attendance' })).toBeDisabled();
  });

  it('uses the configured class/date session and retains deliberate marks on the same roster version', async () => {
    setRoster(['student-1']);
    const { rerender } = wrap();
    expect(fixture.loadSession).toHaveBeenCalledWith('class-1', '2026-08-10', 'morning');
    act(() => {
      fixture.tableProps!.onStatusChange('student-1', 'absent');
    });
    act(() => fixture.tableProps!.onRemarksChange('student-1', 'medical appointment'));
    // A refetch of the same canonical session must not discard local intent.
    fixture.configured!.session = { ...fixture.configured!.session! };
    fixture.configured!.roster = [{ learner_id: 'student-1', status: 'UNMARKED' }];
    rerender(<QueryClientProvider client={new QueryClient()}><MemoryRouter><MarkAttendance /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(draft()['student-1']).toEqual({ status: 'absent', remarks: 'medical appointment' }));
  });

  // BP-ATTENDANCE-BULK-001 / BP-ATTENDANCE-BULK-AC-001.
  it('renders no bulk-marking control when the school has not approved it', () => {
    setRoster(['student-1']);
    const { queryByText } = wrap();
    expect(queryByText(/unmarked learners/)).toBeNull();
    expect(queryByText(/Mark All/i)).toBeNull();
  });

  it('when approved, marks only unmarked learners after confirmation and can undo before save', async () => {
    fixture.bulkApproved = true;
    setRoster(['student-1', 'student-2']);
    const { getByText, getByRole, queryByRole, queryByText } = wrap();
    act(() => fixture.tableProps!.onStatusChange('student-1', 'present'));
    fireEvent.click(getByText('Mark the 1 unmarked learners absent'));
    expect(draft()['student-2'].status).toBe('unmarked');
    fireEvent.click(getByText('Confirm bulk mark'));
    await waitFor(() => expect(queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(draft()['student-2'].status).toBe('absent'));
    expect(draft()['student-1'].status).toBe('present');
    expect(getByText(/Bulk-marked learners need review before you save/)).toBeInTheDocument();
    expect(getByRole('button', { name: 'Save Attendance' })).toBeDisabled();
    fireEvent.click(getByText('Undo bulk mark'));
    await waitFor(() => expect(draft()['student-2'].status).toBe('unmarked'));
    expect(draft()['student-1'].status).toBe('present');
    expect(queryByText(/Bulk-marked learners need review before you save/)).toBeNull();
  });
});
