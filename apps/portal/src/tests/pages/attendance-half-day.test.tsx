/**
 * half_day is a status the backend records (UpsertAttendanceEntryDto). The pages
 * must label it and give it an icon rather than printing the raw enum string.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));
vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({
    data: [{ id: 'stu-1', admission_number: 'A1', profiles: { id: 'p1', full_name: 'Kid One' }, enrollments: [] }],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

import StudentAttendance from '@/pages/student/StudentAttendance';
import ChildAttendance from '@/pages/parent/ChildAttendance';

const monthDay = (d: number) => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

const envelope = (rows: unknown[], page: number, hasMore: boolean, total: number) => ({
  data: { data: rows, meta: { total, page, limit: 100, hasMore } },
});

function mockBackend(attendance: (url: string, config: { params: Record<string, unknown> }) => unknown) {
  get.mockImplementation((url: string, config: { params: Record<string, unknown> }) => {
    if (url.includes('/with-enrollments')) return Promise.resolve({ data: { id: 'stu-1' } });
    if (url.includes('/attendance/student/')) return Promise.resolve(attendance(url, config));
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  get.mockReset();
});

const rows = [
  { status: 'present', date: monthDay(1) },
  { status: 'half_day', date: monthDay(2) },
];

describe('half_day rendering', () => {
  it('student page shows a "Half day" label and never the raw half_day string', async () => {
    mockBackend(() => envelope(rows, 1, false, 2));
    const { container } = renderPage(<StudentAttendance />);
    await waitFor(() => expect(container.textContent).toContain('Half day'));
    expect(container.textContent).not.toContain('half_day');
  });

  it('parent page shows a "Half day" label and never the raw half_day string', async () => {
    mockBackend(() => envelope(rows, 1, false, 2));
    const { container } = renderPage(<ChildAttendance />);
    await waitFor(() => expect(container.textContent).toContain('Half day'));
    expect(container.textContent).not.toContain('half_day');
  });

  it('student page gives half_day the secondary badge variant, not outline', async () => {
    mockBackend(() => envelope(rows, 1, false, 2));
    const { container } = renderPage(<StudentAttendance />);
    await waitFor(() => expect(container.textContent).toContain('Half day'));
    // The calendar grid also renders an outlined "Half day" chip; the record list's
    // chip is the one wired through attendanceBadgeVariant.
    const chips = Array.from(container.querySelectorAll('.MuiChip-root')).filter(
      (n) => n.textContent === 'Half day',
    );
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.some((n) => n.className.includes('MuiChip-colorSecondary'))).toBe(true);
  });

  // The rate denominator includes half_day, so the visible counts must too.
  const statCardTexts = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('*'))
      .filter((el) => el.children.length >= 2)
      .map((el) => el.textContent ?? '');

  const twoHalfDays = [
    { status: 'present', date: monthDay(1) },
    { status: 'half_day', date: monthDay(2) },
    { status: 'half_day', date: monthDay(3) },
  ];

  it('student page shows a Half day stat card with the half_day count', async () => {
    mockBackend(() => envelope(twoHalfDays, 1, false, 3));
    const { container } = renderPage(<StudentAttendance />);
    await waitFor(() => expect(statCardTexts(container)).toContain('Half day2'));
  });

  it('parent page shows a Half day stat card with the half_day count', async () => {
    mockBackend(() => envelope(twoHalfDays, 1, false, 3));
    const { container } = renderPage(<ChildAttendance />);
    await waitFor(() => expect(statCardTexts(container)).toContain('Half day2'));
  });
});
