import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

// Stable hoisted spies so we can assert the exact attendee POST body and
// simulate the create-then-add-attendees flow (R29-01 regression).
const mocks = vi.hoisted(() => ({
  createMutateAsync: vi.fn(),
  updateMutateAsync: vi.fn(),
  addAttendeesMutateAsync: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1', isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

// Mock hooks
vi.mock('@/hooks/useCalendarEvents', () => ({
  useCreateCalendarEvent: () => ({ mutateAsync: mocks.createMutateAsync, isPending: false }),
  useUpdateCalendarEvent: () => ({ mutateAsync: mocks.updateMutateAsync, isPending: false }),
  useAddEventAttendees: () => ({ mutateAsync: mocks.addAttendeesMutateAsync, isPending: false }),
}));
vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: [] }),
}));
vi.mock('@/hooks/useDepartments', () => ({
  useDepartments: () => ({ data: [] }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Africa/Nairobi' },
    isLoading: false,
  }),
}));

// Mock date-fns
vi.mock('date-fns', () => ({
  format: (_date: any, _fmt: string) => '2026-04-11',
}));

// Mock UI dialog
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) =>
    open ? React.createElement('div', { 'data-testid': 'dialog' }, children) : null,
  DialogContent: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'dialog-content' }, children),
  DialogHeader: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'dialog-header' }, children),
  DialogTitle: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'dialog-title' }, children),
  DialogDescription: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'dialog-description' }, children),
  DialogFooter: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'dialog-footer' }, children),
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, disabled }: any) =>
    React.createElement('button', { onClick, type, disabled }, children),
}));

// Mock sub-components
vi.mock('@/components/calendar/EventFormFields', () => ({
  EventFormFields: () => React.createElement('div', { 'data-testid': 'event-form-fields' }),
}));
vi.mock('@/components/calendar/EventDatePickers', () => ({
  EventDatePickers: () => React.createElement('div', { 'data-testid': 'event-date-pickers' }),
}));
vi.mock('@/components/calendar/EventMeetingSection', () => ({
  EventMeetingSection: () => React.createElement('div', { 'data-testid': 'event-meeting-section' }),
}));
vi.mock('@/components/calendar/EventReminderSection', () => ({
  EventReminderSection: () => React.createElement('div', { 'data-testid': 'event-reminder-section' }),
}));
vi.mock('@/components/calendar/EventAttendeeSection', () => ({
  EventAttendeeSection: () => React.createElement('div', { 'data-testid': 'event-attendee-section' }),
}));

import { CalendarEventDialog } from '@/components/calendar/CalendarEventDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(MemoryRouter, null, ui)
    )
  );

describe('CalendarEventDialog', () => {
  const mockOnOpenChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createMutateAsync.mockResolvedValue({ id: 'evt-new' });
    mocks.addAttendeesMutateAsync.mockResolvedValue(undefined);
  });

  it('renders nothing when open is false', () => {
    wrap(React.createElement(CalendarEventDialog, { open: false, onOpenChange: mockOnOpenChange }));
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('renders dialog when open is true', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByTestId('dialog')).toBeInTheDocument();
  });

  it('shows "Create New Event" title when no event prop', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByText('Create New Event')).toBeInTheDocument();
  });

  it('shows "Edit Event" title when event prop is provided', () => {
    const event = {
      id: 'evt1', title: 'Test Event', description: 'Desc', event_type: 'custom' as const,
      start_date: '2026-04-11', end_date: '2026-04-11', color: '#64748B',
      class_id: null, meeting_url: null, meeting_platform: null,
      sync_to_calendar: false, reminder_enabled: true, reminder_hours_before: 24,
      tenant_id: 't1', created_at: '', updated_at: '',
      is_recurring: false, is_public_holiday: false, created_by: 'u1',
    };
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange, event }));
    expect(screen.getByText('Edit Event')).toBeInTheDocument();
  });

  it('renders EventFormFields sub-component', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByTestId('event-form-fields')).toBeInTheDocument();
  });

  it('renders EventDatePickers sub-component', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByTestId('event-date-pickers')).toBeInTheDocument();
  });

  it('renders EventMeetingSection sub-component', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByTestId('event-meeting-section')).toBeInTheDocument();
  });

  it('renders EventReminderSection sub-component', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByTestId('event-reminder-section')).toBeInTheDocument();
  });

  it('renders EventAttendeeSection only for new events (no event prop)', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByTestId('event-attendee-section')).toBeInTheDocument();
  });

  it('does not render EventAttendeeSection when editing existing event', () => {
    const event = {
      id: 'evt1', title: 'Test Event', description: '', event_type: 'custom' as const,
      start_date: '2026-04-11', end_date: '2026-04-11', color: '#64748B',
      class_id: null, meeting_url: null, meeting_platform: null,
      sync_to_calendar: false, reminder_enabled: true, reminder_hours_before: 24,
      tenant_id: 't1', created_at: '', updated_at: '',
      is_recurring: false, is_public_holiday: false, created_by: 'u1',
    };
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange, event }));
    expect(screen.queryByTestId('event-attendee-section')).not.toBeInTheDocument();
  });

  it('renders Cancel button', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('renders Create Event button for new event', () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));
    expect(screen.getByText('Create Event')).toBeInTheDocument();
  });

  // R29-01: the attendee POST body must match the backend EventAttendeeItemDto
  // (whitelist + forbidNonWhitelisted). It must carry `response_status` and must
  // NOT carry `status` / `department_id` / `class_id` / `role`, otherwise the
  // create-then-add-attendees flow deterministically 400s.
  it('posts attendees with response_status and none of the non-whitelisted keys', async () => {
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));

    fireEvent.click(screen.getByText('Create Event'));

    await waitFor(() => expect(mocks.addAttendeesMutateAsync).toHaveBeenCalledTimes(1));

    const payload = mocks.addAttendeesMutateAsync.mock.calls[0][0];
    expect(payload.eventId).toBe('evt-new');
    expect(payload.attendees).toHaveLength(1);

    const attendee = payload.attendees[0];
    expect(attendee).toHaveProperty('response_status', 'pending');
    expect(attendee).toHaveProperty('attendee_type');
    // Non-whitelisted keys that would trip forbidNonWhitelisted=400.
    expect(attendee).not.toHaveProperty('status');
    expect(attendee).not.toHaveProperty('department_id');
    expect(attendee).not.toHaveProperty('class_id');
    expect(attendee).not.toHaveProperty('role');
  });

  // R29-01: handleSubmit must not strand the dialog open when the (best-effort)
  // attendee add fails after the event was already created — the dialog closes.
  it('closes the dialog even when the attendee add throws after create', async () => {
    mocks.addAttendeesMutateAsync.mockRejectedValueOnce(new Error('400'));
    wrap(React.createElement(CalendarEventDialog, { open: true, onOpenChange: mockOnOpenChange }));

    fireEvent.click(screen.getByText('Create Event'));

    await waitFor(() => expect(mocks.createMutateAsync).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockOnOpenChange).toHaveBeenCalledWith(false));
  });
});
