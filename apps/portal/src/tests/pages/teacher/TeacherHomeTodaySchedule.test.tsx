import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { TodaySchedule } from '@/pages/teacher/TeacherHomeTodaySchedule';
import type { TimetableSlotWithTime } from '@/pages/teacher/TeacherHomeTodaySchedule';

const makeSlot = (overrides = {}): TimetableSlotWithTime => ({
  id: 's1',
  start_time: '08:00',
  end_time: '09:00',
  day_of_week: 1,
  subjects: { name: 'Mathematics' },
  classes: { name: 'Grade 10A' },
  room: '101',
  ...overrides,
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TodaySchedule', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <TodaySchedule todaySlots={[]} currentPeriod={undefined} nextPeriod={undefined} />
    );
    expect(container).toBeTruthy();
  });

  it("renders Today's Schedule heading", () => {
    const { getByText } = wrap(
      <TodaySchedule todaySlots={[]} currentPeriod={undefined} nextPeriod={undefined} />
    );
    expect(getByText("Today's Schedule")).toBeTruthy();
  });

  it('shows no classes message when no slots', () => {
    const { getByText } = wrap(
      <TodaySchedule todaySlots={[]} currentPeriod={undefined} nextPeriod={undefined} />
    );
    expect(getByText('No classes scheduled for today')).toBeTruthy();
  });

  it('renders slot time and subject when slots exist', () => {
    const slot = makeSlot();
    const { getByText } = wrap(
      <TodaySchedule todaySlots={[slot]} currentPeriod={undefined} nextPeriod={undefined} />
    );
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText(/08:00 - 09:00/)).toBeTruthy();
  });

  it('renders Now label for current period', () => {
    const slot = makeSlot({ id: 'current' });
    const { getByText } = wrap(
      <TodaySchedule todaySlots={[slot]} currentPeriod={slot} nextPeriod={undefined} />
    );
    expect(getByText('Now')).toBeTruthy();
  });

  it('renders Next label for next period when no current', () => {
    const slot = makeSlot({ id: 'next' });
    const { getByText } = wrap(
      <TodaySchedule todaySlots={[slot]} currentPeriod={undefined} nextPeriod={slot} />
    );
    expect(getByText('Next')).toBeTruthy();
  });

  it('renders Current badge for current slot', () => {
    const slot = makeSlot({ id: 'current' });
    const { getByText } = wrap(
      <TodaySchedule todaySlots={[slot]} currentPeriod={slot} nextPeriod={undefined} />
    );
    expect(getByText('Current')).toBeTruthy();
  });

  it('renders View Full Timetable button', () => {
    const { getByText } = wrap(
      <TodaySchedule todaySlots={[]} currentPeriod={undefined} nextPeriod={undefined} />
    );
    expect(getByText(/View Full Timetable/)).toBeTruthy();
  });
});
