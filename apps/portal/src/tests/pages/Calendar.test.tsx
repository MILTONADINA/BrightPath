/**
 * Tests for Calendar page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: () => ({ data: [], isLoading: false, error: null }),
  useCalendarSettings: () => ({ data: { weekend_days: [0, 6] } }),
  useDeleteCalendarEvent: () => ({ mutate: vi.fn() }),
}));

vi.mock('@/components/calendar/CalendarEventDialog', () => ({
  CalendarEventDialog: () => <div data-testid="event-dialog">Event Dialog</div>,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: () => <div data-testid="error-state">Error</div>,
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
});
