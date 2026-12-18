import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('sonner', () => ({ toast: { error: toastError, success: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/activities/CreateActivityDialog', () => ({
  CreateActivityDialog: ({ children, ...props }: any) => <div data-testid="createactivitydialog" {...props}>{children}</div>
}));

vi.mock('@/components/activities/EnrollStudentDialog', () => ({
  EnrollStudentDialog: ({ children, ...props }: any) => <div data-testid="enrollstudentdialog" {...props}>{children}</div>
}));

/**
 * The list endpoint is paginated; KPI tiles therefore use the separate,
 * tenant-wide `/activities/stats/overview` aggregate.
 */
const activities = vi.hoisted(() => ({ rows: null as unknown }));
const unenroll = vi.hoisted(() => ({ mutateAsync: vi.fn() }));
const toastError = vi.hoisted(() => vi.fn());
const reads = vi.hoisted(() => ({
  error: null as Error | null,
  refetch: vi.fn(),
  stats: null as unknown,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Activities unavailable</button>,
}));

vi.mock('@/hooks/useActivities', () => ({
  useActivities: () => ({ data: activities.rows, isLoading: false, error: reads.error, refetch: reads.refetch }),
  useActivitiesStats: () => ({ data: reads.stats, isLoading: false, error: reads.error, refetch: reads.refetch }),
  useActivityParticipation: () => ({
    data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } },
    isLoading: false,
    error: reads.error,
    refetch: reads.refetch,
  }),
  useDeleteActivity: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUnenrollFromActivity: () => ({ mutateAsync: unenroll.mutateAsync, isPending: false }),
}));

vi.mock('@/pages/admin/ActivitiesTable', () => ({
  ActivitiesTable: (props: any) => (
    <div data-testid="ActivitiesTable">
      {props.activities?.map((activity: any) => <span key={activity.id}>{activity.activity_name}</span>)}
      <button onClick={() => props.onViewParticipants({ id: 'a1', activity_name: 'Chess' })}>view-participants</button>
    </div>
  ),
  ParticipantsPanel: (props: any) => (
    <div data-testid="ParticipantsPanel">
      <button onClick={() => props.onRemoveParticipant('p1', 'Ada')}>remove-participant</button>
    </div>
  ),
}));

import ActivitiesManagementPage from '@/pages/admin/ActivitiesManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const tile = (label: string) =>
  screen.getByText(label).closest('[data-testid="card"]') as HTMLElement;

beforeEach(() => {
  activities.rows = null;
  reads.error = null;
  reads.stats = null;
  reads.refetch.mockClear();
  unenroll.mutateAsync.mockReset();
  toastError.mockClear();
});

describe('ActivitiesManagementPage', () => {
  it('renders a retryable outage instead of zero activities and participants', () => {
    reads.error = new Error('activities offline');
    wrap(<ActivitiesManagementPage />);
    expect(screen.getByTestId('read-error')).toBeTruthy();
    expect(screen.queryByText('Total Activities')).toBeNull();
    expect(screen.queryByText('Total Participants')).toBeNull();
  });

  it('renders the activities table with no rows and no outage when the list read returns nothing', () => {
    wrap(<ActivitiesManagementPage />);
    const table = screen.getByTestId('ActivitiesTable');
    expect(table.querySelectorAll('span')).toHaveLength(0);
    expect(screen.queryByTestId('read-error')).toBeNull();
    expect(screen.queryByTestId('ParticipantsPanel')).toBeNull();
  });

  it('REGRESSION: renders tenant-wide totals, not the first 25 list rows', () => {
    activities.rows = {
      data: Array.from({ length: 25 }, (_, index) => ({
        id: `activity-${index}`,
        activity_name: `Activity ${index}`,
        activity_type: 'club',
        status: 'active',
      })),
      meta: { total: 40, page: 1, limit: 25, hasMore: true },
    };
    reads.stats = {
      totalActivities: 40,
      activeActivities: 37,
      totalParticipation: 142,
      totalSessions: 80,
      upcomingSessions: 4,
      totalHouses: 3,
      activitiesByType: [
        { activity_type: 'club', _count: 31 },
        { activity_type: 'sports', _count: 9 },
      ],
    };
    wrap(<ActivitiesManagementPage />);
    expect(within(tile('Total Participants')).getByText('142')).toBeTruthy();
    expect(within(tile('Total Activities')).getByText('40')).toBeTruthy();
    expect(within(tile('Sports')).getByText('9')).toBeTruthy();
    expect(within(tile('Clubs')).getByText('31')).toBeTruthy();
  });

  it('reads zero only when the authoritative aggregate is zero', () => {
    activities.rows = { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } };
    reads.stats = {
      totalActivities: 0,
      activeActivities: 0,
      totalParticipation: 0,
      totalSessions: 0,
      upcomingSessions: 0,
      totalHouses: 0,
      activitiesByType: [],
    };
    wrap(<ActivitiesManagementPage />);
    expect(within(tile('Total Participants')).getByText('0')).toBeTruthy();
  });

  it('keeps an activity after the first page reachable for management', () => {
    activities.rows = {
      data: [{ id: 'activity-026', activity_name: 'Row 26 Activity', activity_type: 'club', status: 'active' }],
      meta: { total: 26, page: 2, limit: 25, hasMore: false },
    };
    reads.stats = {
      totalActivities: 26,
      activeActivities: 26,
      totalParticipation: 0,
      totalSessions: 0,
      upcomingSessions: 0,
      totalHouses: 0,
      activitiesByType: [{ activity_type: 'club', _count: 26 }],
    };
    wrap(<ActivitiesManagementPage />);
    expect(screen.getByText('Row 26 Activity')).toBeTruthy();
    expect(screen.getByText(/26 matching activities/)).toBeTruthy();
  });

  it('keeps the remove dialog open and adds no second toast when unenrol fails', async () => {
    unenroll.mutateAsync.mockRejectedValue(new Error('unenroll failed'));
    activities.rows = { data: [{ id: 'a1', activity_name: 'Chess', activity_type: 'club', status: 'active' }], meta: { total: 1, page: 1, limit: 25, hasMore: false } };
    wrap(<ActivitiesManagementPage />);
    fireEvent.click(screen.getByText('view-participants'));
    fireEvent.click(screen.getByText('remove-participant'));
    fireEvent.click(await screen.findByText('Remove'));
    await waitFor(() => expect(unenroll.mutateAsync).toHaveBeenCalledWith('p1'));
    expect(toastError).not.toHaveBeenCalled();
    expect(screen.getByText('Remove Participant')).toBeTruthy();
  });
});
