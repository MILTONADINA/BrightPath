import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { ClassBanner, SlotRow } from '@/pages/student/TimetableSlotCard';
import type { TimetableSlot } from '@/pages/student/TimetableSlotCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const currentSlot: TimetableSlot = {
  id: 'slot1',
  day_of_week: 1,
  start_time: '08:00',
  end_time: '09:00',
  room_number: '101',
  courses: { id: 'c1', name: 'Mathematics', code: 'MATH101' },
  profiles: { id: 'p1', full_name: 'Mr. Johnson' },
};

const nextSlot: TimetableSlot = {
  id: 'slot2',
  day_of_week: 1,
  start_time: '09:00',
  end_time: '10:00',
  room_number: '202',
  courses: { id: 'c2', name: 'English', code: 'ENG101' },
  profiles: null,
};

describe('ClassBanner', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ClassBanner currentPeriod={undefined} nextPeriod={undefined} />
    );
    expect(container).toBeTruthy();
  });

  it('renders no more classes message when no periods', () => {
    const { getByText } = wrap(
      <ClassBanner currentPeriod={undefined} nextPeriod={undefined} />
    );
    expect(getByText('No more classes today')).toBeTruthy();
  });

  it('renders current period', () => {
    const { getByText } = wrap(
      <ClassBanner currentPeriod={currentSlot} nextPeriod={undefined} />
    );
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText('Now')).toBeTruthy();
  });

  it('renders current period time', () => {
    const { getByText } = wrap(
      <ClassBanner currentPeriod={currentSlot} nextPeriod={undefined} />
    );
    expect(getByText('08:00 - 09:00')).toBeTruthy();
  });

  it('renders room number in current period', () => {
    const { getByText } = wrap(
      <ClassBanner currentPeriod={currentSlot} nextPeriod={undefined} />
    );
    expect(getByText(/Room 101/)).toBeTruthy();
  });

  it('renders teacher name in current period', () => {
    const { getByText } = wrap(
      <ClassBanner currentPeriod={currentSlot} nextPeriod={undefined} />
    );
    expect(getByText('Mr. Johnson')).toBeTruthy();
  });

  it('renders next period when no current period', () => {
    const { getByText } = wrap(
      <ClassBanner currentPeriod={undefined} nextPeriod={nextSlot} />
    );
    expect(getByText('English')).toBeTruthy();
    expect(getByText('Next Class')).toBeTruthy();
  });

  it('does not render next period when current period exists', () => {
    const { queryByText } = wrap(
      <ClassBanner currentPeriod={currentSlot} nextPeriod={nextSlot} />
    );
    expect(queryByText('Next Class')).toBeNull();
  });
});

describe('SlotRow', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SlotRow slot={currentSlot} isCurrent={false} />);
    expect(container).toBeTruthy();
  });

  it('renders time range', () => {
    const { getByText } = wrap(<SlotRow slot={currentSlot} isCurrent={false} />);
    expect(getByText('08:00 - 09:00')).toBeTruthy();
  });

  it('renders course name', () => {
    const { getByText } = wrap(<SlotRow slot={currentSlot} isCurrent={false} />);
    expect(getByText('Mathematics')).toBeTruthy();
  });

  it('renders course code badge', () => {
    const { getByText } = wrap(<SlotRow slot={currentSlot} isCurrent={false} />);
    expect(getByText('MATH101')).toBeTruthy();
  });

  it('renders room number', () => {
    const { getByText } = wrap(<SlotRow slot={currentSlot} isCurrent={false} />);
    expect(getByText(/Room 101/)).toBeTruthy();
  });

  it('renders teacher name when provided', () => {
    const { getByText } = wrap(<SlotRow slot={currentSlot} isCurrent={false} />);
    expect(getByText('Mr. Johnson')).toBeTruthy();
  });

  it('renders Current badge when isCurrent is true', () => {
    const { getByText } = wrap(<SlotRow slot={currentSlot} isCurrent={true} />);
    expect(getByText('Current')).toBeTruthy();
  });

  it('does not render Current badge when not current', () => {
    const { queryByText } = wrap(<SlotRow slot={currentSlot} isCurrent={false} />);
    expect(queryByText('Current')).toBeNull();
  });
});
