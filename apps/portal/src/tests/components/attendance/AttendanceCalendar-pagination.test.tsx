/**
 * AttendanceCalendar must read the paged envelope of
 * GET /attendance/student/:id/records across every page, not only page 1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, calendarProps } = vi.hoisted(() => ({
  get: vi.fn(),
  calendarProps: {
    current: undefined as
      | undefined
      | {
          modifiers: Record<string, (d: Date) => boolean>;
          modifiersClassNames: Record<string, string>;
          sx?: unknown;
        },
  },
}));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));
vi.mock('@/components/ui/calendar', () => ({
  Calendar: (props: {
    modifiers: Record<string, (d: Date) => boolean>;
    modifiersClassNames: Record<string, string>;
    sx?: unknown;
  }) => {
    calendarProps.current = props;
    return <div data-testid="calendar" />;
  },
}));
vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

import { AttendanceCalendar } from '@/components/attendance/AttendanceCalendar';

describe('AttendanceCalendar paging', () => {
  beforeEach(() => {
    // Pin only Date so the month the component queries is fixed; timers stay real.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('marks a day that is only present on page 2', async () => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const page1 = Array.from({ length: 100 }, () => ({ date: `${ym}-01`, status: 'absent' }));
    get.mockImplementation((_url: string, config: { params: { page: number } }) =>
      Promise.resolve(
        config.params.page === 1
          ? { data: { data: page1, meta: { total: 101, page: 1, limit: 100, hasMore: true } } }
          : {
              data: {
                data: [{ date: `${ym}-02`, status: 'present' }],
                meta: { total: 101, page: 2, limit: 100, hasMore: false },
              },
            }
      )
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AttendanceCalendar studentId="stu-1" />
      </QueryClientProvider>
    );
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(calendarProps.current?.modifiers.present(new Date(now.getFullYear(), now.getMonth(), 2))).toBe(true)
    );
  });

  it('marks a half_day record with the halfDay modifier only, and lists the Half day badge', async () => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    get.mockImplementation(() =>
      Promise.resolve({
        data: {
          data: [
            { date: `${ym}-03`, status: 'half_day' },
            { date: `${ym}-04`, status: 'present' },
          ],
          meta: { total: 2, page: 1, limit: 100, hasMore: false },
        },
      })
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AttendanceCalendar studentId="stu-2" />
      </QueryClientProvider>
    );
    const day = (d: number) => new Date(now.getFullYear(), now.getMonth(), d);
    await waitFor(() => expect(calendarProps.current?.modifiers.halfDay(day(3))).toBe(true));
    expect(calendarProps.current?.modifiers.halfDay(day(4))).toBe(false);
    expect(calendarProps.current?.modifiers.present(day(3))).toBe(false);
    expect(screen.getByText('Half day')).toBeTruthy();
    // Every modifier needs a class, and half-day must be styled distinctly from late.
    const classes = calendarProps.current?.modifiersClassNames ?? {};
    expect(classes.halfDay).toBeTruthy();
    expect(classes.halfDay).not.toBe(classes.late);
    expect(classes.halfDay).not.toBe(classes.present);
    // New styling is MUI sx on the Calendar, not a Tailwind utility string.
    expect(classes.halfDay).toBe('attendance-half-day');
    expect(JSON.stringify(calendarProps.current?.sx)).toContain('& .attendance-half-day');
  });
});
