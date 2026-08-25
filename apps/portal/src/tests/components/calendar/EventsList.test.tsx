import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const deleteMutateAsync = vi.fn().mockResolvedValue(undefined);
const eventWire = vi.hoisted(() => ({
  data: [] as unknown[],
  error: null as Error | null,
  refetch: vi.fn(),
}));

const sampleEvent = {
  id: 'e1',
  tenant_id: 't1',
  title: 'Staff Meeting',
  description: 'Monthly sync',
  event_type: 'meeting',
  start_date: '2026-06-23T09:00:00.000Z',
  end_date: '2026-06-23T10:00:00.000Z',
  is_recurring: false,
  recurrence_rule: null,
  color: null,
  is_public_holiday: false,
  country_code: null,
  class_id: null,
  created_by: 'u1',
  created_at: '2026-06-01T00:00:00.000Z',
  updated_at: '2026-06-01T00:00:00.000Z',
  meeting_url: null,
  meeting_platform: null,
  sync_to_calendar: false,
  reminder_enabled: false,
  reminder_hours_before: null,
};

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: () => ({ ...eventWire, isLoading: false }),
  useDeleteCalendarEvent: () => ({ mutateAsync: deleteMutateAsync, isPending: false }),
}));

// Stub the edit dialog so we only assert it is opened, not its internals.
vi.mock('@/components/calendar/CalendarEventDialog', () => ({
  CalendarEventDialog: ({ open, event }: { open: boolean; event?: { title: string } }) =>
    open ? <div data-testid="edit-dialog">Editing {event?.title}</div> : null,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <div data-testid="badge">{children}</div>,
}));

import EventsList from '@/components/calendar/EventsList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EventsList', () => {
  beforeEach(() => {
    eventWire.data = [sampleEvent];
    eventWire.error = null;
    eventWire.refetch.mockClear();
  });

  it('renders the event row', () => {
    wrap(<EventsList selectedDate={undefined as any} />);
    expect(screen.getByText('Staff Meeting')).toBeTruthy();
  });

  it('View button opens a read-only detail dialog', () => {
    wrap(<EventsList selectedDate={undefined as any} />);
    fireEvent.click(screen.getByLabelText('View event'));
    // "Monthly sync" now appears in both the row cell and the detail dialog.
    expect(screen.getAllByText('Monthly sync').length).toBeGreaterThan(1);
  });

  it('Edit button opens the edit dialog pre-filled with the event', () => {
    wrap(<EventsList selectedDate={undefined as any} />);
    fireEvent.click(screen.getByLabelText('Edit event'));
    expect(screen.getByTestId('edit-dialog').textContent).toContain('Staff Meeting');
  });

  it('Delete button confirms then calls the delete mutation', async () => {
    deleteMutateAsync.mockClear();
    wrap(<EventsList selectedDate={undefined as any} />);
    fireEvent.click(screen.getByLabelText('Delete event'));
    // Confirmation dialog renders a destructive confirm button labelled "Delete".
    const confirmBtn = screen.getAllByText('Delete').find((el) => el.closest('button'));
    fireEvent.click(confirmBtn!);
    await vi.waitFor(() => expect(deleteMutateAsync).toHaveBeenCalledWith('e1'));
  });

  it('renders a retryable failure instead of an empty calendar list', () => {
    eventWire.data = [];
    eventWire.error = new Error('calendar list failed');
    wrap(<EventsList selectedDate={undefined as any} />);
    expect(screen.getByText('Events unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No events found')).toBeNull();
  });
});
