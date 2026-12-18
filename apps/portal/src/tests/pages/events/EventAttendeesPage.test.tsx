import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const attendeesData = [
  { id: 'a1', event_id: 'e1', user_id: 'u1', name: 'Alice', email: 'alice@x.io', rsvp_status: 'attending', attended: true, created_at: 't1' },
  { id: 'a2', event_id: 'e1', user_id: 'u2', name: 'Bob', email: 'bob@x.io', rsvp_status: 'declined', attended: false, created_at: 't2' },
];
const statsData = { totalInvited: 2, attending: 1, declined: 1, checkedIn: 1 };
const readState = vi.hoisted(() => ({
  attendeesError: null as Error | null,
  statsError: null as Error | null,
  refetchAttendees: vi.fn(),
  refetchStats: vi.fn(),
  markMutate: vi.fn(),
}));

// Feature 46 alumni operations: only the transport is mocked; the alumni
// client, hooks and components are real.
const alumniTransport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: alumniTransport }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useEvents', () => ({
  useEventAttendees: () => ({ data: attendeesData, isLoading: false, error: readState.attendeesError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: readState.refetchAttendees }),
  useEventStatistics: () => ({ data: statsData, isLoading: false, error: readState.statsError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: readState.refetchStats }),
  useMarkEventAttendance: () => ({ data: [], isLoading: false, error: null, mutate: readState.markMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import EventAttendeesPage from '@/pages/events/EventAttendeesPage';
import {
  EVENT_ID,
  GUEST_ID,
  operationsView,
  reservation,
  routeGet,
  summary,
} from '@/pages/alumni/events/operations/__tests__/alumni-ops-fixtures';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EventAttendeesPage', () => {
  beforeEach(() => {
    readState.attendeesError = null;
    readState.statsError = null;
    readState.refetchAttendees.mockReset();
    readState.refetchStats.mockReset();
  });

  it('prompts for an event id and shows no attendee rows or empty claim before one is entered', () => {
    const { getByText, getByPlaceholderText, queryByText } = wrap(<EventAttendeesPage />);
    expect(getByText('Enter Event ID')).toBeTruthy();
    expect(getByPlaceholderText('Enter event ID to view attendees...')).toHaveValue('');
    expect(queryByText('Alice')).toBeNull();
    expect(queryByText('No attendees')).toBeNull();
  });

  it('renders attendees and stats once an event id is entered (regression for the dead-endpoint empty state)', () => {
    const { getByTestId, getByText, queryByText } = wrap(<EventAttendeesPage />);
    // Enter an event id so the attendees view renders.
    fireEvent.change(getByTestId('input'), { target: { value: 'e1' } });
    // The real attendee rows render — NOT the permanent "No attendees" empty state.
    expect(getByText('Alice')).toBeTruthy();
    expect(getByText('Bob')).toBeTruthy();
    expect(queryByText('No attendees')).toBeNull();
    // The "X people" count reflects the loaded attendees.
    expect(getByText('2 people')).toBeTruthy();
  });

  it('renders a retryable error instead of zero attendance facts when either read fails', () => {
    readState.statsError = new Error('statistics unavailable');
    const { getByTestId } = wrap(<EventAttendeesPage />);
    fireEvent.change(getByTestId('input'), { target: { value: 'e1' } });

    expect(screen.getByText('Failed to load event attendance')).toBeTruthy();
    expect(screen.queryByText('Total Invited')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(readState.refetchAttendees).toHaveBeenCalledTimes(1);
    expect(readState.refetchStats).toHaveBeenCalledTimes(1);
  });

  it('graph-alumni-event-model D4 behaviour BP-BLUEPRINT-0704-AC-001 Registration implies no check-in or attendance', async () => {
    readState.markMutate.mockReset();
    alumniTransport.get.mockReset();
    alumniTransport.post.mockReset();
    alumniTransport.get.mockImplementation(
      routeGet({
        [`/alumni/events/${EVENT_ID}`]: summary(2),
        '/reservations': {
          items: [reservation('registered', { guests: [{ id: GUEST_ID, display_name: 'Ama Mensah', state: 'reserved' }] })],
          next_cursor: null,
        },
        '/operations-view': operationsView(),
      }),
    );
    const { getByTestId } = wrap(<EventAttendeesPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Alumni event' }));
    fireEvent.change(getByTestId('input'), { target: { value: EVENT_ID } });

    // The alumni host reads only the alumni operations: no calendar attendee
    // rows and no mark-attendance-from-registration action.
    expect(await screen.findByRole('tab', { name: 'Registrations' })).toBeTruthy();
    expect(screen.queryByText('Alice')).toBeNull();
    expect(screen.queryByText('Check In')).toBeNull();
    expect(screen.queryByText('Uncheck')).toBeNull();
    const urls = alumniTransport.get.mock.calls.map(([url]) => String(url));
    expect(urls.every((url) => url.startsWith('/alumni/'))).toBe(true);

    // A registered participant with no evidence is not checked in ...
    fireEvent.click(screen.getByRole('tab', { name: 'Check-in' }));
    const participants = await screen.findAllByTestId('alumni-checkin-participant');
    expect(participants).toHaveLength(2);
    participants.forEach((row) => expect(within(row).getByText('Not checked in')).toBeTruthy());

    // ... and no attended or no-show decision follows automatically.
    fireEvent.click(screen.getByRole('tab', { name: 'Attendance' }));
    const decide = await screen.findByRole('button', { name: 'Record attendance decision' });
    expect((decide as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect(alumniTransport.get).toHaveBeenCalled());
    expect(alumniTransport.post).not.toHaveBeenCalled();
    expect(readState.markMutate).not.toHaveBeenCalled();
  });

  it('keeps calendar-event behaviour unchanged by default (alumni operations are not read)', () => {
    alumniTransport.get.mockReset();
    const { getByTestId, getByText } = wrap(<EventAttendeesPage />);
    fireEvent.change(getByTestId('input'), { target: { value: 'e1' } });
    expect(getByText('Alice')).toBeTruthy();
    expect(alumniTransport.get).not.toHaveBeenCalled();
  });
});
