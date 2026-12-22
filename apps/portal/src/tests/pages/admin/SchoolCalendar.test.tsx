import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { CalendarEvent } from '@/hooks/useCalendarEvents';

const cal = vi.hoisted(() => ({
  events: undefined as CalendarEvent[] | undefined,
  isLoading: false,
  error: null as Error | null,
  args: [] as unknown[][],
  mutate: vi.fn(),
}));

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: (...args: unknown[]) => {
    cal.args.push(args);
    return { data: cal.events, isLoading: cal.isLoading, error: cal.error };
  },
  useCreateCalendarEvent: () => ({ mutate: cal.mutate, isPending: false }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import SchoolCalendar from '@/pages/admin/SchoolCalendar';

const event = (id: string, title: string, start_date: string, event_type = 'academic'): CalendarEvent => ({
  id, tenant_id: 't1', title, start_date, end_date: start_date, event_type,
  is_public_holiday: false, is_recurring: false, created_by: 'u1',
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  sync_to_calendar: false, reminder_enabled: false,
});

const renderIt = () => render(<MemoryRouter><SchoolCalendar /></MemoryRouter>);
const lastArgs = () => cal.args[cal.args.length - 1];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 2, 15, 10, 0, 0));
  cal.events = [];
  cal.isLoading = false;
  cal.error = null;
  cal.args = [];
  cal.mutate.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('SchoolCalendar', () => {
  it('shows only a progress indicator while events load', () => {
    cal.isLoading = true;
    renderIt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Add Event')).not.toBeInTheDocument();
  });

  it('shows the load failure instead of an empty month when the read errors', () => {
    cal.error = new Error('calendar offline');
    renderIt();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No events this month')).not.toBeInTheDocument();
  });

  it('requests the current month range and shows the empty month', () => {
    renderIt();
    expect(lastArgs()).toEqual([new Date(2026, 2, 1).toISOString(), new Date(2026, 2, 31, 23, 59, 59, 999).toISOString()]);
    expect(screen.getByText('March 2026')).toBeInTheDocument();
    expect(screen.getByText('No events this month')).toBeInTheDocument();
  });

  it('groups events under their day heading in date order', () => {
    cal.events = [
      event('e2', 'Sports Day', '2026-03-20', 'sports'),
      event('e1', 'Mid-Term Exams', '2026-03-09', 'exam'),
      event('e3', 'Staff Meeting', '2026-03-20', 'meeting'),
    ];
    renderIt();
    const ninth = screen.getByText('Monday, March 9');
    const twentieth = screen.getByText('Friday, March 20');
    expect(ninth.compareDocumentPosition(twentieth) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const dayBox = twentieth.parentElement as HTMLElement;
    expect(within(dayBox).getByText('Sports Day')).toBeInTheDocument();
    expect(within(dayBox).getByText('Staff Meeting')).toBeInTheDocument();
    expect(within(dayBox).queryByText('Mid-Term Exams')).toBeNull();
  });

  it('moves the requested range to the next month', () => {
    renderIt();
    fireEvent.click(screen.getByRole('button', { name: 'Next Month' }));
    expect(screen.getByText('April 2026')).toBeInTheDocument();
    expect(lastArgs()).toEqual([new Date(2026, 3, 1).toISOString(), new Date(2026, 3, 30, 23, 59, 59, 999).toISOString()]);
  });

  it('creates an event only once title and start date are set, defaulting the end date to the start date', () => {
    renderIt();
    fireEvent.click(screen.getByRole('button', { name: 'Add Event' }));
    const dialog = screen.getByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Add Event' });
    expect(submit).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText('Event Title'), { target: { value: 'Prize Giving' } });
    fireEvent.change(within(dialog).getByLabelText('Start Date'), { target: { value: '2026-03-27' } });
    fireEvent.click(submit);

    expect(cal.mutate).toHaveBeenCalledWith(
      {
        title: 'Prize Giving', description: '', event_type: 'academic',
        start_date: '2026-03-27', end_date: '2026-03-27',
        is_recurring: false, is_public_holiday: false, sync_to_calendar: false, reminder_enabled: false,
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });
});
