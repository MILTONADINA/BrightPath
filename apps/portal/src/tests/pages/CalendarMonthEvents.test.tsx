import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

import { CalendarMonthEvents } from '@/pages/CalendarMonthEvents';
import type { CalendarEvent } from '@/hooks/useCalendarEvents';

const event = (over: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e1', tenant_id: 't1', title: 'Test Event', start_date: '2026-01-10', end_date: '2026-01-10',
  event_type: 'academic', is_public_holiday: false, is_recurring: false, created_by: 'u1',
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  sync_to_calendar: false, reminder_enabled: false,
  ...over,
});

const renderIt = (props: Partial<ComponentProps<typeof CalendarMonthEvents>> = {}) => {
  const onSelectDate = vi.fn();
  render(
    <CalendarMonthEvents
      events={[]}
      selectedMonth={new Date(2026, 0, 1)}
      isLoading={false}
      onSelectDate={onSelectDate}
      getEventTypeColor={() => 'primary.main'}
      {...props}
    />,
  );
  return { onSelectDate };
};

describe('CalendarMonthEvents', () => {
  it('shows the empty-month message and a zero count for the selected month', () => {
    renderIt();
    expect(screen.getByText('All Events This Month')).toBeInTheDocument();
    expect(screen.getByText('0 events in January 2026')).toBeInTheDocument();
    expect(screen.getByText('No events this month')).toBeInTheDocument();
  });

  it('shows a loading message instead of the empty message while loading', () => {
    renderIt({ isLoading: true });
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('No events this month')).not.toBeInTheDocument();
  });

  it('lists each event with its date range, type and holiday badge, and selects its start date on click', () => {
    const { onSelectDate } = renderIt({
      events: [
        event({}),
        event({ id: 'e2', title: 'Mid-term Break', start_date: '2026-01-20', end_date: '2026-01-23', event_type: 'holiday', is_public_holiday: true }),
      ],
    });
    expect(screen.getByText('2 events in January 2026')).toBeInTheDocument();
    expect(screen.getByText('Jan 10')).toBeInTheDocument();
    expect(screen.getByText('Jan 20 - Jan 23')).toBeInTheDocument();
    expect(screen.getByText('Holiday')).toBeInTheDocument();
    expect(screen.getByText('academic')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mid-term Break/ }));
    expect(onSelectDate).toHaveBeenCalledWith(new Date(2026, 0, 20));
  });
});
