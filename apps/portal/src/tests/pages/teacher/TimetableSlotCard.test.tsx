import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { TimetableSlotCard } from '@/pages/teacher/TimetableSlotCard';
import type { TimetableSlot } from '@/pages/teacher/TimetableSlotCard';

const makeSlot = (overrides = {}): TimetableSlot => ({
  id: 'slot1',
  day_of_week: 1,
  start_time: '08:00',
  end_time: '09:00',
  room_number: '101',
  courses: { id: 'c1', name: 'Mathematics', code: 'MTH101' },
  class_sections: { id: 'cs1', name: 'Grade 10A' },
  ...overrides,
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TimetableSlotCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <TimetableSlotCard slot={makeSlot()} isCurrentSlot={false} />
    );
    expect(container).toBeTruthy();
  });

  it('renders course name', () => {
    const { getByText } = wrap(
      <TimetableSlotCard slot={makeSlot()} isCurrentSlot={false} />
    );
    expect(getByText('Mathematics')).toBeTruthy();
  });

  it('renders course code badge', () => {
    const { getByText } = wrap(
      <TimetableSlotCard slot={makeSlot()} isCurrentSlot={false} />
    );
    expect(getByText('MTH101')).toBeTruthy();
  });

  it('renders time range', () => {
    const { getByText } = wrap(
      <TimetableSlotCard slot={makeSlot()} isCurrentSlot={false} />
    );
    expect(getByText(/08:00 - 09:00/)).toBeTruthy();
  });

  it('renders class section name', () => {
    const { getByText } = wrap(
      <TimetableSlotCard slot={makeSlot()} isCurrentSlot={false} />
    );
    expect(getByText('Grade 10A')).toBeTruthy();
  });

  it('renders room number', () => {
    const { getByText } = wrap(
      <TimetableSlotCard slot={makeSlot()} isCurrentSlot={false} />
    );
    expect(getByText(/Room 101/)).toBeTruthy();
  });

  it('shows Current badge when isCurrentSlot is true', () => {
    const { getByText } = wrap(
      <TimetableSlotCard slot={makeSlot()} isCurrentSlot={true} />
    );
    expect(getByText('Current')).toBeTruthy();
  });

  it('does not show Current badge when isCurrentSlot is false', () => {
    const { queryByText } = wrap(
      <TimetableSlotCard slot={makeSlot()} isCurrentSlot={false} />
    );
    expect(queryByText('Current')).toBeNull();
  });

  it('renders Class fallback when no course name', () => {
    const { getByText } = wrap(
      <TimetableSlotCard slot={makeSlot({ courses: null })} isCurrentSlot={false} />
    );
    expect(getByText('Class')).toBeTruthy();
  });
});
