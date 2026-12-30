import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

interface Ev { id: string; title: string; description?: string; start_date: string; event_type?: string; location?: string }

const state = vi.hoisted(() => ({
  query: { data: undefined as Ev[] | undefined, isLoading: false, error: null as Error | null },
  remove: vi.fn(),
}));

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: () => state.query,
  useDeleteCalendarEvent: () => ({ mutate: state.remove, isPending: false }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'UTC' } }) }));

import CalendarEventsPage from '@/pages/calendar/CalendarEventsPage';

const stat = (t: string) => screen.getByText(t).parentElement?.nextElementSibling?.textContent;

describe('CalendarEventsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-10T09:00:00Z'));
    state.query = { data: [], isLoading: false, error: null };
    state.remove.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('shows a progress indicator while events load', () => {
    state.query = { data: undefined, isLoading: true, error: null };
    render(<CalendarEventsPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows the failure title when the events read fails', () => {
    state.query = { data: undefined, isLoading: false, error: new Error('down') };
    render(<CalendarEventsPage />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Total Events')).toBeNull();
  });

  it('shows "No events" with zero totals when there are none', () => {
    render(<CalendarEventsPage />);
    expect(screen.getByText('No events')).toBeInTheDocument();
    expect(stat('Total Events')).toBe('0');
  });

  it('buckets events into today, upcoming and past on the tenant day and lists them', () => {
    state.query = {
      data: [
        { id: 'e1', title: 'Assembly', start_date: '2026-03-10', event_type: 'meeting', location: 'Hall' },
        { id: 'e2', title: 'Sports Day', start_date: '2026-03-20' },
        { id: 'e3', title: 'Mid-term', start_date: '2026-02-01', event_type: 'holiday' },
      ],
      isLoading: false,
      error: null,
    };
    render(<CalendarEventsPage />);
    expect(stat('Total Events')).toBe('3');
    expect(stat('Today')).toBe('1');
    expect(stat('Upcoming')).toBe('1');
    expect(stat('Past')).toBe('1');
    const sports = screen.getByRole('row', { name: /Sports Day/ });
    expect(within(sports).getByText('Mar 20, 2026')).toBeInTheDocument();
    expect(within(sports).getByText('event')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Assembly/ })).getByText('Hall')).toBeInTheDocument();
  });

  it('deletes the clicked event by id', () => {
    state.query = { data: [{ id: 'e9', title: 'Parents Meeting', start_date: '2026-03-12' }], isLoading: false, error: null };
    render(<CalendarEventsPage />);
    fireEvent.click(within(screen.getByRole('row', { name: /Parents Meeting/ })).getByRole('button'));
    expect(state.remove).toHaveBeenCalledWith('e9');
  });
});
