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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ sx }: { sx?: object }) => <div data-testid="skeleton" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children, sx }: { children: React.ReactNode; sx?: object }) => <div data-testid="card-header">{children}</div>,
}));

import {
  StudentCardSkeleton,
  StudentListSkeleton,
  TableSkeleton,
  DashboardSkeleton,
  FormSkeleton,
  GradeCardSkeleton,
  AttendanceCalendarSkeleton,
  InvoiceSkeleton,
  PageSkeleton,
} from '@/components/skeletons/LoadingSkeletons';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('LoadingSkeletons', () => {
  it('StudentCardSkeleton renders a card', () => {
    wrap(<StudentCardSkeleton />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('StudentCardSkeleton renders skeleton elements', () => {
    wrap(<StudentCardSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThanOrEqual(3);
  });

  it('StudentListSkeleton renders 6 cards', () => {
    wrap(<StudentListSkeleton />);
    const cards = screen.getAllByTestId('card');
    expect(cards.length).toBe(6);
  });

  it('TableSkeleton renders with default props', () => {
    const { container } = wrap(<TableSkeleton />);
    expect(container).toBeTruthy();
    const skeletons = screen.getAllByTestId('skeleton');
    // 1 header search + 5 rows × 4 cols = 21 skeletons
    expect(skeletons.length).toBeGreaterThanOrEqual(5);
  });

  it('TableSkeleton renders custom rows and columns', () => {
    const { container } = wrap(<TableSkeleton rows={2} columns={3} />);
    expect(container).toBeTruthy();
  });

  it('DashboardSkeleton renders without crashing', () => {
    const { container } = wrap(<DashboardSkeleton />);
    expect(container).toBeTruthy();
  });

  it('DashboardSkeleton renders stat cards', () => {
    wrap(<DashboardSkeleton />);
    const cards = screen.getAllByTestId('card');
    // 4 stat cards + 2 chart cards + 1 table card = 7
    expect(cards.length).toBeGreaterThanOrEqual(4);
  });

  it('FormSkeleton renders a card', () => {
    wrap(<FormSkeleton />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('FormSkeleton renders skeleton elements', () => {
    wrap(<FormSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    // title + description + 6 fields × 2 + 2 buttons = 16
    expect(skeletons.length).toBeGreaterThanOrEqual(10);
  });

  it('GradeCardSkeleton renders without crashing', () => {
    const { container } = wrap(<GradeCardSkeleton />);
    expect(container).toBeTruthy();
  });

  it('GradeCardSkeleton renders 5 grade rows', () => {
    wrap(<GradeCardSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    // header + 5 rows × 2 (subject + mark) = 11
    expect(skeletons.length).toBeGreaterThanOrEqual(10);
  });

  it('AttendanceCalendarSkeleton renders without crashing', () => {
    const { container } = wrap(<AttendanceCalendarSkeleton />);
    expect(container).toBeTruthy();
  });

  it('AttendanceCalendarSkeleton renders 35 day slots', () => {
    wrap(<AttendanceCalendarSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    // header + 35 days = 36
    expect(skeletons.length).toBeGreaterThanOrEqual(35);
  });

  it('InvoiceSkeleton renders without crashing', () => {
    const { container } = wrap(<InvoiceSkeleton />);
    expect(container).toBeTruthy();
  });

  it('InvoiceSkeleton renders skeleton elements', () => {
    wrap(<InvoiceSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThanOrEqual(5);
  });

  it('PageSkeleton renders without crashing', () => {
    const { container } = wrap(<PageSkeleton />);
    expect(container).toBeTruthy();
  });

  it('PageSkeleton renders header and content skeletons', () => {
    wrap(<PageSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThanOrEqual(4);
  });
});
