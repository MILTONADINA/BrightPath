import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  active: vi.fn(),
  entries: vi.fn(),
  create: vi.fn(),
  classes: vi.fn(),
  subjects: vi.fn(),
  teachers: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-tagged' } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/api/scheduling', () => ({
  fetchActiveTimetableInfo: mocks.active,
  fetchScheduleCreatorEntries: mocks.entries,
  createScheduleEntry: mocks.create,
}));
vi.mock('@/lib/api/scheduling/schedule-options', () => ({
  fetchTimetableOptionClasses: mocks.classes,
  fetchTimetableOptionSubjects: mocks.subjects,
  fetchTimetableOptionTeachers: mocks.teachers,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: { title: string; message?: string; retry?: () => void }) => (
    <div><span>{title}</span>{message && <span>{message}</span>}{retry && <button onClick={retry}>Retry tagged query</button>}</div>
  ),
}));
vi.mock('@/pages/scheduling/ScheduleEntryDialog', () => ({
  DAYS_OF_WEEK: [{ value: 'monday', label: 'Monday' }],
  ScheduleEntryDialog: ({ classes, subjects, teachers }: { classes: Array<{ name: string }>; subjects: Array<{ name: string }>; teachers: Array<{ profiles?: { full_name: string } }> }) => (
    <div>
      Tagged selectors: {classes.length}/{subjects.length}/{teachers.length} — {classes[0]?.name} — {subjects[0]?.name} — {teachers[0]?.profiles?.full_name}
    </div>
  ),
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardDescription: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardTitle: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: React.PropsWithChildren) => <span>{children}</span> }));
vi.mock('@/components/ui/skeleton', () => ({ Skeleton: () => <div>Loading tagged schedule…</div> }));
vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  AlertDescription: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));

import ScheduleCreator from '@/pages/scheduling/ScheduleCreator';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><ScheduleCreator /></QueryClientProvider>);
}

describe('ScheduleCreator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.active.mockResolvedValue({ id: 'timetable-tagged', name: 'Term One Tagged' });
    mocks.classes.mockResolvedValue([{ id: 'class-tagged', name: 'Class Tagged' }]);
    mocks.subjects.mockResolvedValue([{ id: 'subject-tagged', name: 'Subject Tagged' }]);
    mocks.teachers.mockResolvedValue([{ id: 'staff-tagged', profiles: { full_name: 'Teacher Tagged' } }]);
    mocks.entries.mockResolvedValue([{
      id: 'entry-tagged', day_of_week: 'monday', period_number: 2,
      start_time: '08:00', end_time: '09:00', room: 'Room Tagged',
      subjects: { code: 'MAT-TAG', name: 'Mathematics Tagged' },
      class_sections: { name: 'Class Tagged' },
      staff: { profiles: { full_name: 'Teacher Tagged' } },
    }]);
  });

  it('preserves non-empty selector data and schedule entries after every query succeeds', async () => {
    renderPage();

    expect(await screen.findByText(/Tagged selectors: 1\/1\/1/)).toBeInTheDocument();
    expect(screen.getByText(/Class Tagged — Subject Tagged — Teacher Tagged/)).toBeInTheDocument();
    expect(screen.getByText('MAT-TAG - Mathematics Tagged')).toBeInTheDocument();
    expect(screen.getAllByText('1 entries')).toHaveLength(2);
  });

  it('renders an active-timetable outage instead of missing configuration', async () => {
    mocks.active.mockRejectedValue(new Error('active-offline-tagged'));
    renderPage();

    expect(await screen.findByText('Unable to load the active timetable')).toBeInTheDocument();
    expect(screen.queryByText(/No active timetable found/)).not.toBeInTheDocument();
  });

  it('preserves the missing-configuration state after an explicit successful null', async () => {
    mocks.active.mockResolvedValue(null);
    renderPage();
    expect(await screen.findByText(/No active timetable found/)).toBeInTheDocument();
  });

  it.each([
    ['class options', mocks.classes],
    ['subject options', mocks.subjects],
    ['teacher options', mocks.teachers],
  ])('renders a %s outage instead of empty selectors', async (label, query) => {
    query.mockRejectedValue(new Error(`${label}-offline-tagged`));
    renderPage();

    expect(await screen.findByText(`Could not load ${label}.`)).toBeInTheDocument();
    expect(screen.queryByText(/Tagged selectors:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No schedule entries created yet/)).not.toBeInTheDocument();
  });

  it('renders an entry-query outage instead of an empty timetable', async () => {
    mocks.entries.mockRejectedValue(new Error('entries-offline-tagged'));
    renderPage();

    expect(await screen.findByText('Could not load schedule entries.')).toBeInTheDocument();
    expect(screen.queryByText(/No schedule entries created yet/)).not.toBeInTheDocument();
  });

  it('preserves the empty-schedule state after an explicit successful empty response', async () => {
    mocks.entries.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(/Tagged selectors: 1\/1\/1/)).toBeInTheDocument();
    expect(screen.getByText(/No schedule entries created yet/)).toBeInTheDocument();
  });
});
