import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const child = vi.hoisted(() => ({
  calendarProps: [] as { selectedDate: Date | undefined; onSelectDate: (date: Date | undefined) => void }[],
  listProps: [] as { selectedDate?: Date }[],
}));

vi.mock('@/components/calendar/EventCalendar', () => ({
  default: (props: { selectedDate: Date | undefined; onSelectDate: (date: Date | undefined) => void }) => {
    child.calendarProps.push(props);
    return <button data-testid="eventcalendar" onClick={() => props.onSelectDate(new Date(2026, 4, 20))}>pick</button>;
  },
}));
vi.mock('@/components/calendar/EventsList', () => ({
  default: (props: { selectedDate?: Date }) => {
    child.listProps.push(props);
    return <div data-testid="eventslist" />;
  },
}));
vi.mock('@/components/calendar/CreateEventDialog', () => ({ default: () => <div data-testid="createeventdialog" /> }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import CalendarManagement from '@/pages/calendar/CalendarManagement';

describe('CalendarManagement', () => {
  it('opens on the calendar view with the heading, view toggles and create-event dialog', () => {
    render(<CalendarManagement />);
    expect(screen.getByRole('heading', { level: 1, name: 'Calendar & Events' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Calendar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'List View' })).toBeInTheDocument();
    expect(screen.getByTestId('createeventdialog')).toBeInTheDocument();
    expect(screen.getByTestId('eventcalendar')).toBeInTheDocument();
    expect(screen.queryByTestId('eventslist')).toBeNull();
    expect(child.calendarProps[child.calendarProps.length - 1].selectedDate).toBeInstanceOf(Date);
  });

  it('passes the date picked on the calendar to the list view after switching', () => {
    render(<CalendarManagement />);
    fireEvent.click(screen.getByTestId('eventcalendar'));
    fireEvent.click(screen.getByRole('button', { name: 'List View' }));
    expect(screen.getByTestId('eventslist')).toBeInTheDocument();
    expect(screen.queryByTestId('eventcalendar')).toBeNull();
    expect(child.listProps[child.listProps.length - 1].selectedDate).toEqual(new Date(2026, 4, 20));

    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(screen.getByTestId('eventcalendar')).toBeInTheDocument();
  });
});
