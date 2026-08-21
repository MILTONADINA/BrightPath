import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { ECDDailySchedule } from '@/pages/preprimary/ECDDailySchedule';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockSchedule = [
  { time: '7:30 AM', activity: 'Arrival & Free Play', status: 'completed' as const },
  { time: '8:00 AM', activity: 'Circle Time', status: 'in_progress' as const },
  { time: '9:00 AM', activity: 'Learning Activity', status: 'upcoming' as const },
];

describe('ECDDailySchedule', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ECDDailySchedule schedule={[]} />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<ECDDailySchedule schedule={mockSchedule} />);
    expect(getByText("Today's Schedule")).toBeTruthy();
  });

  it('renders schedule description', () => {
    const { getByText } = wrap(<ECDDailySchedule schedule={mockSchedule} />);
    expect(getByText('Daily activities and learning time')).toBeTruthy();
  });

  it('renders schedule times', () => {
    const { getByText } = wrap(<ECDDailySchedule schedule={mockSchedule} />);
    expect(getByText('7:30 AM')).toBeTruthy();
    expect(getByText('8:00 AM')).toBeTruthy();
    expect(getByText('9:00 AM')).toBeTruthy();
  });

  it('renders activity names', () => {
    const { getByText } = wrap(<ECDDailySchedule schedule={mockSchedule} />);
    expect(getByText('Arrival & Free Play')).toBeTruthy();
    expect(getByText('Circle Time')).toBeTruthy();
    expect(getByText('Learning Activity')).toBeTruthy();
  });

  it('renders status badges', () => {
    const { getByText } = wrap(<ECDDailySchedule schedule={mockSchedule} />);
    expect(getByText('Done')).toBeTruthy();
    expect(getByText('Now')).toBeTruthy();
    expect(getByText('Upcoming')).toBeTruthy();
  });

  /**
   * ECDDashboard used to substitute an eleven-row literal timetable whenever
   * the fetch came back empty — and `fetchECDSchedule` returns [] on every
   * load, so the invented day was what every nursery saw under "Today's
   * Schedule". This card now has to state that nothing is configured.
   */
  it('REGRESSION: an empty schedule says so instead of rendering rows', () => {
    const { getByTestId, queryAllByTestId } = wrap(
      <ECDDailySchedule schedule={[]} />,
    );
    expect(getByTestId('card')).toBeTruthy();
    expect(getByTestId('schedule-empty').textContent).toContain(
      'No schedule configured',
    );
    expect(queryAllByTestId('badge')).toHaveLength(0);
  });

  it('does not render the empty state when there are rows', () => {
    const { queryByTestId } = wrap(<ECDDailySchedule schedule={mockSchedule} />);
    expect(queryByTestId('schedule-empty')).toBeNull();
  });
});
