import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useActivities', () => ({ useActivities: () => ({ data: [], isLoading: false }) }));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/card', () => ({ Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div>{children}</div>,
  DropdownMenuItem: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
  DropdownMenuLabel: ({ children }: any) => <div>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuTrigger: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loading-spinner" /> }));

import { ActivitiesTable, ParticipantsPanel } from '@/pages/admin/ActivitiesTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockActivity = {
  id: 'a1',
  activity_name: 'Basketball Club',
  activity_type: 'sports',
  coordinator: { first_name: 'Jane', last_name: 'Doe' },
  meeting_schedule: 'Mon & Wed 3-5pm',
  status: 'active',
  _count: { activity_participation: 12, activity_sessions: 4 },
};

describe('ActivitiesTable', () => {
  it('renders loading spinner when isLoading=true', () => {
    wrap(
      <ActivitiesTable
        activities={undefined}
        isLoading={true}
        selectedActivityId=""
        onCreateClick={vi.fn()}
        onEditActivity={vi.fn()}
        onDeleteActivity={vi.fn()}
        onViewParticipants={vi.fn()}
      />
    );
    expect(screen.getByTestId('loading-spinner')).toBeTruthy();
  });

  it('renders empty state when activities is empty array', () => {
    wrap(
      <ActivitiesTable
        activities={[]}
        isLoading={false}
        selectedActivityId=""
        onCreateClick={vi.fn()}
        onEditActivity={vi.fn()}
        onDeleteActivity={vi.fn()}
        onViewParticipants={vi.fn()}
      />
    );
    expect(screen.getByText('No activities created yet')).toBeTruthy();
  });

  it('renders activities in table', () => {
    wrap(
      <ActivitiesTable
        activities={[mockActivity] as any}
        isLoading={false}
        selectedActivityId=""
        onCreateClick={vi.fn()}
        onEditActivity={vi.fn()}
        onDeleteActivity={vi.fn()}
        onViewParticipants={vi.fn()}
      />
    );
    expect(screen.getByText('Basketball Club')).toBeTruthy();
    expect(screen.getByText('Sports')).toBeTruthy();
    // Coordinator column dropped: GET /activities never joins the staff
    // relation, so the always-'-' column was removed.
    expect(screen.queryByText('Coordinator')).toBeNull();
  });

  it('shows real participant count from _count and status label', () => {
    wrap(
      <ActivitiesTable
        activities={[mockActivity] as any}
        isLoading={false}
        selectedActivityId=""
        onCreateClick={vi.fn()}
        onEditActivity={vi.fn()}
        onDeleteActivity={vi.fn()}
        onViewParticipants={vi.fn()}
      />
    );
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('renders non-active status labels (e.g. completed)', () => {
    wrap(
      <ActivitiesTable
        activities={[{ ...mockActivity, status: 'completed' }] as any}
        isLoading={false}
        selectedActivityId=""
        onCreateClick={vi.fn()}
        onEditActivity={vi.fn()}
        onDeleteActivity={vi.fn()}
        onViewParticipants={vi.fn()}
      />
    );
    expect(screen.getByText('Completed')).toBeTruthy();
  });

  it('calls onCreateClick when Create First Activity is clicked', () => {
    const onCreateClick = vi.fn();
    wrap(
      <ActivitiesTable
        activities={[]}
        isLoading={false}
        selectedActivityId=""
        onCreateClick={onCreateClick}
        onEditActivity={vi.fn()}
        onDeleteActivity={vi.fn()}
        onViewParticipants={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText('Create First Activity'));
    expect(onCreateClick).toHaveBeenCalled();
  });
});

describe('ParticipantsPanel', () => {
  it('renders panel heading with activity name', () => {
    wrap(
      <ParticipantsPanel
        selectedActivityName="Basketball Club"
        search=""
        status=""
        onSearchChange={vi.fn()}
        onStatusChange={vi.fn()}
        onPageChange={vi.fn()}
        participation={[]}
        isLoading={false}
        onClose={vi.fn()}
        onEnrollStudent={vi.fn()}
        onRemoveParticipant={vi.fn()}
      />
    );
    expect(screen.getByText('Participants: Basketball Club')).toBeTruthy();
  });

  it('renders loading spinner when isLoading=true', () => {
    wrap(
      <ParticipantsPanel
        selectedActivityName="Test Activity"
        search=""
        status=""
        onSearchChange={vi.fn()}
        onStatusChange={vi.fn()}
        onPageChange={vi.fn()}
        participation={undefined}
        isLoading={true}
        onClose={vi.fn()}
        onEnrollStudent={vi.fn()}
        onRemoveParticipant={vi.fn()}
      />
    );
    expect(screen.getByTestId('loading-spinner')).toBeTruthy();
  });

  it('renders empty state when participation is empty', () => {
    wrap(
      <ParticipantsPanel
        selectedActivityName="Test Activity"
        search=""
        status=""
        onSearchChange={vi.fn()}
        onStatusChange={vi.fn()}
        onPageChange={vi.fn()}
        participation={[]}
        isLoading={false}
        onClose={vi.fn()}
        onEnrollStudent={vi.fn()}
        onRemoveParticipant={vi.fn()}
      />
    );
    expect(screen.getByText('No matching participants')).toBeTruthy();
  });

  it('renders a participant using the backend students + joined_date shape', () => {
    wrap(
      <ParticipantsPanel
        selectedActivityName="Basketball Club"
        search=""
        status=""
        onSearchChange={vi.fn()}
        onStatusChange={vi.fn()}
        onPageChange={vi.fn()}
        participation={[{
          id: 'p1',
          role: 'captain',
          status: 'active',
          joined_date: '2026-01-15T12:00:00.000Z',
          students: { first_name: 'Ada', last_name: 'Lovelace', admission_number: 'ADM-001' },
        }] as any}
        isLoading={false}
        onClose={vi.fn()}
        onEnrollStudent={vi.fn()}
        onRemoveParticipant={vi.fn()}
      />
    );
    // Name resolves from `students` (not `student`), admission renders, and the
    // date is derived from `joined_date` (not `enrollment_date`) so it is valid.
    expect(screen.getByText('Ada Lovelace')).toBeTruthy();
    expect(screen.getByText('ADM-001')).toBeTruthy();
    expect(screen.getByText('captain')).toBeTruthy();
    expect(screen.queryByText('Invalid Date')).toBeNull();
    expect(screen.getByLabelText('Remove Ada Lovelace')).toBeTruthy();
  });

  it('keeps a participant after the first 100 reachable and removable', () => {
    const remove = vi.fn();
    wrap(
      <ParticipantsPanel
        selectedActivityName="Basketball Club"
        participation={[{
          id: 'p101',
          student_id: 'student-101',
          activity_id: 'activity-1',
          role: 'member',
          status: 'active',
          joined_date: '2026-01-16T12:00:00.000Z',
          tenant_id: 'tenant-1',
          students: { id: 'student-101', first_name: 'Row', last_name: 'One Hundred One', admission_number: 'ADM-101' },
        }]}
        meta={{ total: 101, page: 2, limit: 100, hasMore: false }}
        search=""
        status="active"
        isLoading={false}
        onClose={vi.fn()}
        onEnrollStudent={vi.fn()}
        onRemoveParticipant={remove}
        onSearchChange={vi.fn()}
        onStatusChange={vi.fn()}
        onPageChange={vi.fn()}
      />
    );

    fireEvent.click(screen.getByLabelText('Remove Row One Hundred One'));
    expect(remove).toHaveBeenCalledWith('p101', 'Row One Hundred One');
    expect(screen.getByText('101 matching participants')).toBeTruthy();
  });
});
