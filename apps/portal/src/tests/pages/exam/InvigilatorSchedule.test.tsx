import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  sessions: vi.fn(),
  timetable: vi.fn(),
  staffSchedule: vi.fn(),
  getStaffId: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'auth-user-tagged' }, profile: { id: 'profile-tagged', tenant_id: 'tenant-tagged' } }),
}));

vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useExamSessions: mocks.sessions,
  useExamTimetable: mocks.timetable,
  useStaffInvigilationSchedule: mocks.staffSchedule,
}));

vi.mock('@/lib/api/timetable/teachers', () => ({ getStaffIdFromUserId: mocks.getStaffId }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: { title: string; message?: string; retry?: () => void }) => (
    <div><span>{title}</span>{message && <span>{message}</span>}{retry && <button onClick={retry}>Retry</button>}</div>
  ),
}));

vi.mock('@/pages/exam/InvigilatorScheduleComponents', () => ({
  MyInvigilationSchedule: ({ schedule }: { schedule: unknown[] }) => <div>My tagged duties: {schedule.length}</div>,
  AllInvigilationAssignments: ({ timetable }: { timetable: unknown[] }) => <div>All tagged exams: {timetable.length}</div>,
  UnassignedExams: ({ timetable }: { timetable: unknown[] }) => <div>Tagged unassigned source: {timetable.length}</div>,
  AssignInvigilatorDialog: () => null,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardTitle: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: React.PropsWithChildren) => <span>{children}</span> }));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  TabsContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  TabsList: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  TabsTrigger: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));

import { InvigilatorSchedulePage } from '@/pages/exam/InvigilatorSchedule';

const session = {
  id: 'session-tagged', name: 'Term Exams Tagged', status: 'ongoing',
  start_date: '2026-08-01', end_date: '2026-08-10', exam_type: 'terminal',
};
const timetable = [{ id: 'exam-entry-tagged' }];
const duties = [{ id: 'duty-tagged' }];
const queryState = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: vi.fn() });

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><InvigilatorSchedulePage /></MemoryRouter></QueryClientProvider>);
}

describe('InvigilatorSchedulePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sessions.mockReturnValue(queryState([session]));
    mocks.timetable.mockReturnValue(queryState(timetable));
    mocks.staffSchedule.mockReturnValue(queryState(duties));
    mocks.getStaffId.mockResolvedValue('staff-record-tagged');
  });

  it('resolves the auth user to a staff record before loading My Schedule', async () => {
    renderPage();

    expect(await screen.findByText('My tagged duties: 1')).toBeInTheDocument();
    expect(mocks.getStaffId).toHaveBeenCalledWith('auth-user-tagged');
    expect(mocks.staffSchedule).toHaveBeenCalledWith('staff-record-tagged', 'session-tagged');
  });

  it('preserves non-empty timetable and duty data after all dependencies succeed', async () => {
    renderPage();

    expect(await screen.findByText('Term Exams Tagged')).toBeInTheDocument();
    expect(screen.getByText('All tagged exams: 1')).toBeInTheDocument();
    expect(screen.getByText('Tagged unassigned source: 1')).toBeInTheDocument();
  });

  it('does not turn an exam-session outage into an empty schedule', () => {
    mocks.sessions.mockReturnValue({ ...queryState(undefined), isError: true, error: new Error('sessions-offline-tagged') });
    renderPage();

    expect(screen.getByText('Unable to load exam sessions')).toBeInTheDocument();
    expect(screen.queryByText(/tagged duties/i)).not.toBeInTheDocument();
  });

  it('does not turn a timetable outage into empty assignment states', async () => {
    mocks.timetable.mockReturnValue({ ...queryState(undefined), isError: true, error: new Error('timetable-offline-tagged') });
    renderPage();

    expect(await screen.findByText('Unable to load exam timetable')).toBeInTheDocument();
    expect(screen.queryByText(/tagged exams/i)).not.toBeInTheDocument();
  });

  it('does not turn a staff-schedule outage into No duties', async () => {
    mocks.staffSchedule.mockReturnValue({ ...queryState(undefined), isError: true, error: new Error('duties-offline-tagged') });
    renderPage();

    expect(await screen.findByText('Unable to load your invigilation duties')).toBeInTheDocument();
    expect(screen.queryByText(/tagged duties/i)).not.toBeInTheDocument();
  });

  it('reports a missing staff relationship instead of querying with the auth user id', async () => {
    mocks.getStaffId.mockResolvedValue(undefined);
    renderPage();

    expect(await screen.findByText('Staff profile unavailable')).toBeInTheDocument();
    await waitFor(() => expect(mocks.staffSchedule).not.toHaveBeenCalledWith('auth-user-tagged', 'session-tagged'));
  });

  it('reports a staff-identity lookup outage instead of claiming no duties', async () => {
    mocks.getStaffId.mockRejectedValue(new Error('staff-map-offline-tagged'));
    renderPage();

    expect(await screen.findByText('Unable to identify your staff profile')).toBeInTheDocument();
    expect(screen.queryByText(/tagged duties/i)).not.toBeInTheDocument();
  });
});
