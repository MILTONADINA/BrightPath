/**
 * Tests for Calendar page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    hasRole: (r: string) => r === 'admin',
    profile: { tenant_id: 't1' },
  }),
}));

const calendarFx = vi.hoisted(() => ({
  eventsResult: {} as Record<string, unknown>,
  settingsResult: {} as Record<string, unknown>,
  refetchEvents: vi.fn(),
  refetchSettings: vi.fn(),
}));

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: () => calendarFx.eventsResult,
  useCalendarSettings: () => calendarFx.settingsResult,
  useDeleteCalendarEvent: () => ({ mutate: vi.fn() }),
}));

vi.mock('@/components/calendar/CalendarEventDialog', () => ({
  CalendarEventDialog: () => <div data-testid="event-dialog">Event Dialog</div>,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div data-testid="error-state"><span>{title}</span><button onClick={retry}>Retry reads</button></div>
  ),
}));

vi.mock('@/pages/CalendarMonthEvents', () => ({
  CalendarMonthEvents: () => <div data-testid="month-events">Month Events</div>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: () => <div data-testid="calendar-ui">Calendar Widget</div>,
}));

import Calendar from '@/pages/Calendar';

describe('Calendar page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calendarFx.eventsResult = { data: [], isLoading: false, error: null, refetch: calendarFx.refetchEvents };
    calendarFx.settingsResult = { data: { weekend_days: [0, 6] }, error: null, refetch: calendarFx.refetchSettings };
  });

  it('renders without crash', () => {
    render(<Calendar />);
    expect(screen.getByText('School Calendar')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<Calendar />);
    expect(screen.getByText('View holidays, exams, events, and important dates')).toBeInTheDocument();
  });

  it('shows Add Event button for admin', () => {
    render(<Calendar />);
    expect(screen.getByText('Add Event')).toBeInTheDocument();
  });

  it('renders calendar widget', () => {
    render(<Calendar />);
    expect(screen.getByTestId('calendar-ui')).toBeInTheDocument();
  });

  it('shows "No events on this date" when no events selected', () => {
    render(<Calendar />);
    expect(screen.getByText('No events on this date')).toBeInTheDocument();
  });

  it('shows event count text', () => {
    render(<Calendar />);
    expect(screen.getByText('0 events')).toBeInTheDocument();
  });

  it('renders CalendarMonthEvents component', () => {
    render(<Calendar />);
    expect(screen.getByTestId('month-events')).toBeInTheDocument();
  });

  it.each([
    ['events', () => { calendarFx.eventsResult = { data: undefined, isLoading: false, error: new Error('events down'), refetch: calendarFx.refetchEvents }; }],
    ['settings', () => { calendarFx.settingsResult = { data: undefined, error: new Error('settings down'), refetch: calendarFx.refetchSettings }; }],
  ])('INV-TRUTH-001: renders %s read failure before the zero-event/default-weekend view', (_label, arrange) => {
    arrange();
    render(<Calendar />);

    expect(screen.getByTestId('error-state')).toHaveTextContent('Failed to load calendar');
    expect(screen.queryByText('0 events')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry reads'));
    expect(calendarFx.refetchEvents).toHaveBeenCalledTimes(1);
    expect(calendarFx.refetchSettings).toHaveBeenCalledTimes(1);
  });
});
