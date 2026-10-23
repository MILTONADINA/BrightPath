/**
 * AttendanceCalendar must read the paged envelope of
 * GET /attendance/student/:id/records across every page, not only page 1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, calendarProps } = vi.hoisted(() => ({
  get: vi.fn(),
  calendarProps: { current: undefined as undefined | { modifiers: Record<string, (d: Date) => boolean> } },
}));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));
vi.mock('@/components/ui/calendar', () => ({
  Calendar: (props: { modifiers: Record<string, (d: Date) => boolean> }) => {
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
});
