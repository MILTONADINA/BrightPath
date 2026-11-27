import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, ...props }: any) => <div data-testid="card" onClick={onClick} {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { TimetableCard, StudentStatsCards } from '@/pages/student/StudentTimetableCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const currentPeriod = {
  id: 'slot1',
  day_of_week: 'Monday',
  start_time: '08:00',
  end_time: '09:00',
  subjects: { name: 'Mathematics' },
  room: '101',
};

const nextPeriod = {
  id: 'slot2',
  day_of_week: 'Monday',
  start_time: '09:00',
  end_time: '10:00',
  subjects: { name: 'English' },
  room: '102',
};

describe('TimetableCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <TimetableCard currentClass="Grade 10A" currentPeriod={undefined} nextPeriod={undefined} todaySlots={[]} />
    );
    expect(container).toBeTruthy();
  });

  it('renders title', () => {
    const { getByText } = wrap(
      <TimetableCard currentClass="Grade 10A" currentPeriod={undefined} nextPeriod={undefined} todaySlots={[]} />
    );
    expect(getByText("Today's Timetable")).toBeTruthy();
  });

  it('renders class name as description', () => {
    const { getByText } = wrap(
      <TimetableCard currentClass="Grade 10A" currentPeriod={undefined} nextPeriod={undefined} todaySlots={[]} />
    );
    expect(getByText('Grade 10A')).toBeTruthy();
  });

  it('renders current period when provided', () => {
    const { getAllByText } = wrap(
      <TimetableCard currentClass="Grade 10A" currentPeriod={currentPeriod} nextPeriod={undefined} todaySlots={[currentPeriod]} />
    );
    // "Mathematics" appears in the Now banner and in the slot list
    const matches = getAllByText('Mathematics');
    expect(matches.length).toBeGreaterThan(0);
  });

  it('renders next period when no current period', () => {
    const { getAllByText } = wrap(
      <TimetableCard currentClass="Grade 10A" currentPeriod={undefined} nextPeriod={nextPeriod} todaySlots={[nextPeriod]} />
    );
    const matches = getAllByText('English');
    expect(matches.length).toBeGreaterThan(0);
  });

  it('renders empty message when no slots', () => {
    const { getByText } = wrap(
      <TimetableCard currentClass="Grade 10A" currentPeriod={undefined} nextPeriod={undefined} todaySlots={[]} />
    );
    expect(getByText('No classes scheduled for today')).toBeTruthy();
  });

  it('renders View Full Timetable button', () => {
    const { getByText } = wrap(
      <TimetableCard currentClass="Grade 10A" currentPeriod={undefined} nextPeriod={undefined} todaySlots={[]} />
    );
    expect(getByText(/View Full Timetable/)).toBeTruthy();
  });
});

describe('StudentStatsCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <StudentStatsCards coursesCount={5} todaySlotsCount={3} recentGradesCount={8} outstandingFees="0.00" />
    );
    expect(container).toBeTruthy();
  });

  it('renders courses count', () => {
    const { getByText } = wrap(
      <StudentStatsCards coursesCount={5} todaySlotsCount={3} recentGradesCount={8} outstandingFees="0.00" />
    );
    expect(getByText('5')).toBeTruthy();
  });

  it('renders outstanding fees', () => {
    const { getByText } = wrap(
      <StudentStatsCards coursesCount={5} todaySlotsCount={3} recentGradesCount={8} outstandingFees="1500.00" outstandingFeesCurrency="KES" />
    );
    expect(getByText('KSh 1,500')).toBeTruthy();
  });

  it('renders None when no outstanding fees', () => {
    const { getByText } = wrap(
      <StudentStatsCards coursesCount={5} todaySlotsCount={3} recentGradesCount={8} outstandingFees="0.00" />
    );
    expect(getByText('None')).toBeTruthy();
  });

  it('renders four stat cards', () => {
    const { getAllByTestId } = wrap(
      <StudentStatsCards coursesCount={5} todaySlotsCount={3} recentGradesCount={8} outstandingFees="0.00" />
    );
    expect(getAllByTestId('card').length).toBe(4);
  });
});
