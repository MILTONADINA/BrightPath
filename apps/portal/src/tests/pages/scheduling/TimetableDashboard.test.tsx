import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type Slot = {
  id: string; day_of_week: string; period_number: number; start_time: string; end_time: string; room?: string;
  classes?: { name?: string }; subjects?: { name?: string; code?: string }; staff?: { profiles?: { full_name?: string } };
};

const tt = vi.hoisted(() => ({
  data: undefined as Slot[] | undefined,
  isLoading: false,
  error: null as Error | null,
  args: [] as unknown[][],
}));

vi.mock('@/hooks/useTimetable', () => ({
  useTimetableSlots: (...args: unknown[]) => {
    tt.args.push(args);
    return { data: tt.data, isLoading: tt.isLoading, error: tt.error };
  },
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import TimetableDashboard from '@/pages/scheduling/TimetableDashboard';

const renderIt = () => render(<MemoryRouter><TimetableDashboard /></MemoryRouter>);
const countFor = (title: string) => screen.getByRole('heading', { level: 3, name: title }).parentElement?.nextElementSibling;

const slot = (id: string, day: string, period: number, cls: string, subject: string, teacher?: string, room?: string): Slot => ({
  id, day_of_week: day, period_number: period, start_time: '08:00', end_time: '08:40', room,
  classes: { name: cls }, subjects: { name: subject }, staff: teacher ? { profiles: { full_name: teacher } } : undefined,
});

beforeEach(() => {
  tt.data = [];
  tt.isLoading = false;
  tt.error = null;
  tt.args = [];
});

describe('TimetableDashboard', () => {
  it('shows only a progress indicator while slots load', () => {
    tt.isLoading = true;
    renderIt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Schedule')).not.toBeInTheDocument();
  });

  it('shows the load failure instead of an empty timetable when the query errors', () => {
    tt.error = new Error('timetable offline');
    renderIt();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No timetable entries')).not.toBeInTheDocument();
  });

  it('requests all slots and shows the empty timetable with zero totals', () => {
    renderIt();
    expect(tt.args[0]).toEqual([]);
    expect(screen.getByText('No timetable entries')).toBeInTheDocument();
    expect(screen.getByText('0 entries')).toBeInTheDocument();
    expect(countFor('Total Slots')).toHaveTextContent('0');
  });

  it('lists slot rows with placeholders for missing teacher/room and counts distinct classes, subjects and teachers', () => {
    tt.data = [
      slot('s1', 'Monday', 1, 'Grade 4A', 'Mathematics', 'Mr. Otieno', 'R12'),
      slot('s2', 'Tuesday', 2, 'Grade 4A', 'English'),
      slot('s3', 'Monday', 3, 'Grade 5B', 'Mathematics', 'Mr. Otieno', 'Lab'),
    ];
    renderIt();
    expect(screen.getByText('3 entries')).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    // header + 3 data rows
    expect(rows).toHaveLength(4);
    const english = within(rows[2]);
    expect(english.getByText('Tuesday')).toBeInTheDocument();
    expect(english.getByText('English')).toBeInTheDocument();
    expect(english.getAllByText('-')).toHaveLength(2);
    expect(within(rows[1]).getByText('08:00 - 08:40')).toBeInTheDocument();
    expect(countFor('Total Slots')).toHaveTextContent('3');
    expect(countFor('Classes')).toHaveTextContent('2');
    expect(countFor('Subjects')).toHaveTextContent('2');
    expect(countFor('Teachers')).toHaveTextContent('1');
  });
});
