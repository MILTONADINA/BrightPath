import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { Event as CalendarEvent } from '@/lib/api/events';

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  limit: undefined as number | undefined,
  state: { data: undefined as CalendarEvent[] | undefined, isLoading: false, error: null as Error | null },
  refetch: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => h.navigate }));
vi.mock('@/hooks/queries/useEvents', () => ({
  useUpcomingEvents: (limit: number) => {
    h.limit = limit;
    return { ...h.state, refetch: h.refetch };
  },
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => <button onClick={retry}>{title}</button>,
}));

import { UpcomingEventsCard } from '@/components/dashboard/UpcomingEventsCard';

const event = (over: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e1',
  title: 'Mid-term exams',
  event_type: 'exam',
  start_date: '2030-03-10',
  end_date: '2030-03-12',
  start_time: '08:00',
  location: 'Main Hall',
  ...over,
});

describe('UpcomingEventsCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.state = { data: [], isLoading: false, error: null };
  });

  it('asks for the next 3 events and shows no event rows while loading', () => {
    h.state = { data: undefined, isLoading: true, error: null };
    render(<UpcomingEventsCard />);
    expect(h.limit).toBe(3);
    expect(screen.getByText('Upcoming Events')).toBeInTheDocument();
    expect(screen.queryByText('No upcoming events')).toBeNull();
    expect(screen.queryByRole('button', { name: /View/ })).toBeNull();
  });

  it('shows a retryable "Events unavailable" error instead of an empty calendar when the read fails', () => {
    h.state = { data: undefined, isLoading: false, error: new Error('offline') };
    render(<UpcomingEventsCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Events unavailable' }));
    expect(h.refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('No upcoming events')).toBeNull();
  });

  it('shows "No upcoming events" with a link to the calendar when there are none', () => {
    render(<UpcomingEventsCard />);
    expect(screen.getByText('No upcoming events')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View Calendar' }));
    expect(h.navigate).toHaveBeenCalledWith('/calendar');
  });

  it('lists each event with its type badge, date, time and location, and opens it in the calendar', () => {
    h.state = {
      data: [
        event({}),
        event({ id: 'e2', title: 'PTA meeting', event_type: 'parent_teacher', start_date: '2030-03-15', start_time: null, location: null }),
      ],
      isLoading: false,
      error: null,
    };
    render(<UpcomingEventsCard />);
    const exam = screen.getByRole('button', { name: /Mid-term exams/ });
    expect(exam).toHaveTextContent('Exam');
    expect(exam).toHaveTextContent('Mar 10, 2030');
    expect(exam).toHaveTextContent('08:00');
    expect(exam).toHaveTextContent('Main Hall');
    const pta = screen.getByRole('button', { name: /PTA meeting/ });
    expect(pta).toHaveTextContent('Meeting');
    expect(pta).toHaveTextContent('All day');
    fireEvent.click(pta);
    expect(h.navigate).toHaveBeenCalledWith('/calendar?event=e2');
    fireEvent.keyDown(exam, { key: 'Enter' });
    expect(h.navigate).toHaveBeenCalledWith('/calendar?event=e1');
    fireEvent.click(screen.getByRole('button', { name: 'View All Events' }));
    expect(h.navigate).toHaveBeenLastCalledWith('/calendar');
  });

  it('counts calendar days: an event tomorrow reads "Tomorrow" even under 24 hours away', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2030, 2, 9, 18, 0, 0));
      h.state = {
        data: [event({}), event({ id: 'e3', title: 'Sports day', event_type: 'sports', start_date: '2030-03-11' })],
        isLoading: false,
        error: null,
      };
      render(<UpcomingEventsCard />);
      expect(screen.getByRole('button', { name: /Mid-term exams/ })).toHaveTextContent('Tomorrow');
      expect(screen.getByRole('button', { name: /Mid-term exams/ })).not.toHaveTextContent('Today');
      expect(screen.getByRole('button', { name: /Sports day/ })).toHaveTextContent('in 2 days');
    } finally {
      vi.useRealTimers();
    }
  });
});

