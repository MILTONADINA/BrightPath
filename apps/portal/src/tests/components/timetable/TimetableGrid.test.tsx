import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

import { TimetableGrid } from '@/components/timetable/TimetableGrid';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const slots = [
  {
    id: 's1',
    day: 1,
    startTime: '08:00',
    endTime: '09:00',
    course: 'Mathematics',
    teacher: 'Mr. Smith',
    room: 'Room 101',
  },
  {
    id: 's2',
    day: 2,
    startTime: '09:00',
    endTime: '10:00',
    course: 'English',
    teacher: 'Ms. Jones',
  },
];

describe('TimetableGrid', () => {
  it('renders without crashing', () => {
    wrap(<TimetableGrid slots={[]} viewMode="week" />);
    expect(screen.getByText('Weekly Timetable')).toBeTruthy();
  });

  it('shows day column headers', () => {
    wrap(<TimetableGrid slots={[]} viewMode="week" />);
    expect(screen.getByText('Monday')).toBeTruthy();
    expect(screen.getByText('Friday')).toBeTruthy();
  });

  it('shows Time column header', () => {
    wrap(<TimetableGrid slots={[]} viewMode="week" />);
    expect(screen.getAllByText('Time').length).toBeGreaterThan(0);
  });

  it('shows slot course name', () => {
    wrap(<TimetableGrid slots={slots} viewMode="week" />);
    expect(screen.getByText('Mathematics')).toBeTruthy();
  });

  it('shows slot teacher name', () => {
    wrap(<TimetableGrid slots={slots} viewMode="week" />);
    expect(screen.getByText('Mr. Smith')).toBeTruthy();
  });

  it('shows room badge when slot has room', () => {
    wrap(<TimetableGrid slots={slots} viewMode="week" />);
    expect(screen.getByText('Room 101')).toBeTruthy();
  });

  it('shows time range for slot', () => {
    wrap(<TimetableGrid slots={slots} viewMode="week" />);
    expect(screen.getByText('08:00 - 09:00')).toBeTruthy();
  });

  it('renders with empty slots', () => {
    wrap(<TimetableGrid slots={[]} viewMode="week" />);
    // Should still render the grid structure
    const dashes = screen.getAllByText('-');
    expect(dashes.length).toBeGreaterThan(0);
  });

  it('shows multiple slots', () => {
    wrap(<TimetableGrid slots={slots} viewMode="week" />);
    expect(screen.getByText('English')).toBeTruthy();
    expect(screen.getByText('Ms. Jones')).toBeTruthy();
  });
});
