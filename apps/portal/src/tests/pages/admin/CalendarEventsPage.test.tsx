import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type EventRow = { id: string; title: string; event_type?: string; start_date: string; location?: string; is_all_day?: boolean };

const ev = vi.hoisted(() => ({
  data: undefined as EventRow[] | undefined,
  isLoading: false,
  error: null as Error | null,
  args: [] as unknown[][],
}));

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: (...args: unknown[]) => {
    ev.args.push(args);
    return { data: ev.data, isLoading: ev.isLoading, error: ev.error };
  },
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import CalendarEventsPage from '@/pages/admin/CalendarEventsPage';

const renderIt = () => render(<MemoryRouter><CalendarEventsPage /></MemoryRouter>);
const countFor = (title: string) => screen.getByRole('heading', { level: 3, name: title }).parentElement?.nextElementSibling;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // 23:30 UTC on 14 March is already 15 March in Nairobi (UTC+3).
  vi.setSystemTime(new Date('2026-03-14T23:30:00Z'));
  ev.data = [];
  ev.isLoading = false;
  ev.error = null;
  ev.args = [];
});
afterEach(() => vi.useRealTimers());

describe('CalendarEventsPage', () => {
  it('shows only a progress indicator while events load', () => {
    ev.isLoading = true;
    renderIt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Upcoming Events')).not.toBeInTheDocument();
  });

  it('shows the load failure instead of an empty list when the read errors', () => {
    ev.error = new Error('calendar offline');
    renderIt();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No upcoming events')).not.toBeInTheDocument();
  });

  it('requests the next 30 tenant-local days and shows the empty state', () => {
    renderIt();
    expect(ev.args[0]).toEqual(['2026-03-15', '2026-04-14']);
    expect(screen.getByText('No upcoming events')).toBeInTheDocument();
    expect(countFor('All Events')).toHaveTextContent('0');
  });

  it('lists events and counts today, this week and all-day events on the tenant day', () => {
    ev.data = [
      { id: 'a', title: 'Assembly', event_type: 'event', start_date: '2026-03-15', location: 'Hall', is_all_day: false },
      { id: 'b', title: 'Science Fair', event_type: 'event', start_date: '2026-03-20', is_all_day: true },
      { id: 'c', title: 'Mock Exams', event_type: 'exam', start_date: '2026-04-02' },
    ];
    renderIt();
    expect(screen.getByText('3 events in the next 30 days')).toBeInTheDocument();
    expect(countFor('All Events')).toHaveTextContent('3');
    expect(countFor('Today')).toHaveTextContent('1');
    expect(countFor('This Week')).toHaveTextContent('2');
    expect(countFor('All Day Events')).toHaveTextContent('1');
    const assemblyRow = screen.getByText('Assembly').closest('tr') as HTMLElement;
    expect(within(assemblyRow).getByText('Mar 15, 2026')).toBeInTheDocument();
    expect(within(assemblyRow).getByText('Hall')).toBeInTheDocument();
    expect(screen.getByText('exam')).toBeInTheDocument();
  });
});
