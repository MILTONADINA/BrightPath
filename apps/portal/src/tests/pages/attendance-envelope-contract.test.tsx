/**
 * BUG-05 regression: GET /attendance/student/:id/records returns the paged
 * envelope { data: [{status,date}], meta } (backend findStudentAttendanceRecords),
 * not a bare array. The pages crashed with "attendanceRecords.filter is not a
 * function". Only the HTTP client is mocked; the real studentPortalService and
 * the real pages run on top of it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
import { studentPortalService } from '@/lib/api/student-portal';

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

describe('attendance pages parse the real paged-envelope response (BUG-05)', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('studentPortalService.getAttendanceRecords returns the rows array', async () => {
    mockBackend(() => envelope([{ status: 'present', date: monthDay(2) }], 1, false, 1));
    const rows = await studentPortalService.getAttendanceRecords('stu-1', 't1', '2026-10-01', '2026-10-31');
    expect(rows).toEqual([{ status: 'present', date: monthDay(2) }]);
  });

  it('walks every page so a month over the 25-row default is not truncated', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => ({ status: 'present', date: monthDay(1) + `#${i}` }));
    const page2 = [{ status: 'absent', date: monthDay(3) }];
    mockBackend((_url, { params }) =>
      params.page === 1 ? envelope(page1, 1, true, 101) : envelope(page2, 2, false, 101)
    );
    const rows = await studentPortalService.getAttendanceRecords('stu-1', 't1', '2026-10-01', '2026-10-31');
    expect(rows).toHaveLength(101);
    expect(get).toHaveBeenCalledWith(
      '/attendance/student/stu-1/records',
      expect.objectContaining({ params: expect.objectContaining({ page: 2, limit: 100 }) })
    );
  });

  it('student page renders the stats from an enveloped response instead of crashing', async () => {
    mockBackend(() =>
      envelope(
        [
          { status: 'present', date: monthDay(1) },
          { status: 'present', date: monthDay(2) },
          { status: 'absent', date: monthDay(3) },
        ],
        1, false, 3
      )
    );
    renderPage(<StudentAttendance />);
    await waitFor(() => expect(screen.getByText('Attendance Rate')).toBeTruthy());
    expect(screen.getByText('67%')).toBeTruthy();
    expect(screen.queryByText(/No attendance records found/)).toBeNull();
  });

  it('parent page renders the child attendance from an enveloped response', async () => {
    mockBackend(() => envelope([{ status: 'late', date: monthDay(4) }], 1, false, 1));
    renderPage(<ChildAttendance />);
    await waitFor(() => expect(screen.getByText('Kid One')).toBeTruthy());
    // 'late' is rendered by both the summary chip and the detail row.
    await waitFor(() => expect(screen.getAllByText('late').length).toBeGreaterThanOrEqual(2));
    expect(screen.queryByText(/No attendance records found/)).toBeNull();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
    expect(screen.queryByText(/is not a function/)).toBeNull();
  });
});
