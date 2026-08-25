/**
 * Tests for lib/api/attendance.ts
 *
 * Note: attendance.ts imports from '@/lib/api/backendApi'
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  markAttendance,
  fetchAttendance,
  submitAttendance,
  getStudentAttendanceSummary,
  getClassAttendance,
  fetchAttendanceTrends,
  fetchClassSectionsForAttendance,
  fetchCoursesForAttendance,
  fetchAttendanceSession,
} from '@/lib/api/attendance';

describe('api/attendance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
  });

  it('fetchAttendanceSession reads the exact session route without a recent-list cap', async () => {
    const session = {
      id: 'session-older-than-recent-page',
      date: '2025-01-10',
      attendance_records: [{ status: 'present' }],
    };
    mockGet.mockResolvedValueOnce({ data: session });

    await expect(fetchAttendanceSession(session.id)).resolves.toEqual(session);
    expect(mockGet).toHaveBeenCalledWith('/attendance/sessions/session-older-than-recent-page');
  });

  // ---- Mark Attendance ----

  it('markAttendance creates a record then bulk upserts entries', async () => {
    mockPost
      .mockResolvedValueOnce({ data: { id: 'rec1', class_id: 'c1', status: 'draft' } })
      .mockResolvedValueOnce({ data: [{ id: 'entry1' }] });

    const result = await markAttendance(
      {
        class_id: 'c1',
        date: '2026-01-10',
        entries: [
          { student_id: 's1', status: 'present' },
          { student_id: 's2', status: 'absent' },
        ],
      },
      'teacher1'
    );

    // First POST: create the attendance record — only the DTO-whitelisted
    // fields (class_id, date as ISO string). marked_by/marked_at/status are
    // derived server-side and must NOT be sent (forbidNonWhitelisted → 400).
    expect(mockPost).toHaveBeenNthCalledWith(
      1,
      '/attendance/records',
      expect.objectContaining({ class_id: 'c1', date: '2026-01-10' })
    );
    const recordBody = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(recordBody).not.toHaveProperty('marked_by');
    expect(recordBody).not.toHaveProperty('marked_at');
    expect(recordBody).not.toHaveProperty('status');
    expect(recordBody.date).toBe('2026-01-10');
    // Second POST: bulk upsert entries
    expect(mockPost).toHaveBeenNthCalledWith(
      2,
      '/attendance/entries/bulk',
      expect.arrayContaining([
        expect.objectContaining({
          student_id: 's1',
          status: 'present',
          attendance_record_id: 'rec1',
        }),
        expect.objectContaining({ student_id: 's2', status: 'absent' }),
      ])
    );

    expect(result.record.id).toBe('rec1');
    expect(result.entries).toHaveLength(1);
  });

  it('markAttendance supports different entry statuses', async () => {
    mockPost.mockResolvedValueOnce({ data: { id: 'rec2' } }).mockResolvedValueOnce({ data: [] });

    await markAttendance(
      {
        class_id: 'c2',
        date: '2026-01-11',
        entries: [
          { student_id: 's3', status: 'late', arrival_time: '08:30' },
          { student_id: 's4', status: 'excused', notes: 'Doctor appointment' },
        ],
      },
      'teacher2'
    );

    const entriesCall = mockPost.mock.calls[1];
    expect(entriesCall[1]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: 'late', arrival_time: '08:30' }),
        expect.objectContaining({ status: 'excused', notes: 'Doctor appointment' }),
      ])
    );
  });

  // ---- Fetch Attendance ----

  it('fetchAttendance returns first record from GET /attendance/records', async () => {
    // GET /attendance/records paginates: post-interceptor shape is { data, meta }.
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'rec1', class_id: 'c1', date: '2026-01-10', status: 'submitted' }],
        meta: { total: 1, page: 1, limit: 25, hasMore: false },
      },
    });
    const result = await fetchAttendance('c1', '2026-01-10');
    expect(mockGet).toHaveBeenCalledWith('/attendance/records', {
      params: { class_id: 'c1', date: '2026-01-10' },
    });
    expect(result!.id).toBe('rec1');
  });

  it('fetchAttendance returns null when no records', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } },
    });
    const result = await fetchAttendance('c1', '2026-01-10');
    expect(result).toBeNull();
  });

  // ---- Submit Attendance ----

  it('submitAttendance calls PATCH /attendance/records/:id with submitted status', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'rec1', status: 'submitted' } });
    const result = await submitAttendance('rec1');
    expect(mockPatch).toHaveBeenCalledWith('/attendance/records/rec1', { status: 'submitted' });
    expect(result.status).toBe('submitted');
  });

  // ---- Student Summary ----

  it('getStudentAttendanceSummary calls GET /attendance/stats/student/:id', async () => {
    mockGet.mockResolvedValue({ data: { present: 20, absent: 3, late: 2, excused: 1 } });
    const result = await getStudentAttendanceSummary('s1', '2026-01-01', '2026-01-31');
    expect(mockGet).toHaveBeenCalledWith('/attendance/stats/student/s1', {
      params: { startDate: '2026-01-01', endDate: '2026-01-31' },
    });
    expect(result.present).toBe(20);
  });

  // ---- Class Attendance ----

  it('getClassAttendance calls GET /attendance/records with date range params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'rec1' }, { id: 'rec2' }] });
    const result = await getClassAttendance('c1', '2026-01-01', '2026-01-31');
    expect(mockGet).toHaveBeenCalledWith('/attendance/records', {
      params: { class_id: 'c1', startDate: '2026-01-01', endDate: '2026-01-31' },
    });
    expect(result).toHaveLength(2);
  });

  it('getClassAttendance unwraps the paginated { data, meta } envelope', async () => {
    // GET /attendance/records paginates: attendance-records.service returns
    // { data, meta }. getClassAttendance must return the inner array.
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'rec1' }, { id: 'rec2' }, { id: 'rec3' }],
        meta: { total: 3, page: 1, limit: 25, hasMore: false },
      },
    });
    const result = await getClassAttendance('c1', '2026-01-01', '2026-01-31');
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(3);
    expect(result[0].id).toBe('rec1');
  });

  // ---- Attendance Trends ----
  //
  // /attendance/trends has NO school selector (AttendanceTrendsQueryDto declares
  // only `days`), so the endpoint answers for the caller's own school. The
  // schoolId argument is verified against the caller's profile rather than
  // silently dropped (INV-TENANCY-003).

  const trendRows = [
    { date: '2026-01-01', displayDate: 'Jan 1', attendanceRate: 0.95, present: 190, absent: 10 },
    { date: '2026-01-02', displayDate: 'Jan 2', attendanceRate: 0.92, present: 184, absent: 16 },
  ];

  it('fetchAttendanceTrends calls GET /attendance/trends for the caller own school', async () => {
    mockGet.mockImplementation((url: string) =>
      url === '/users/me/profile'
        ? Promise.resolve({ data: { school_id: 'school1', organization_id: 'school1' } })
        : Promise.resolve({ data: trendRows })
    );
    const result = await fetchAttendanceTrends('school1', 7);
    expect(mockGet).toHaveBeenCalledWith('/attendance/trends', { params: { days: 7 } });
    expect(result).toHaveLength(2);
    expect(result[0].attendanceRate).toBe(0.95);
  });

  it('fetchAttendanceTrends uses default 7 days', async () => {
    mockGet.mockImplementation((url: string) =>
      url === '/users/me/profile'
        ? Promise.resolve({ data: { school_id: 'school1' } })
        : Promise.resolve({ data: [] })
    );
    await fetchAttendanceTrends('school1');
    expect(mockGet).toHaveBeenCalledWith('/attendance/trends', { params: { days: 7 } });
  });

  it('fetchAttendanceTrends refuses a school the endpoint cannot scope to', async () => {
    mockGet.mockImplementation((url: string) =>
      url === '/users/me/profile'
        ? Promise.resolve({ data: { school_id: 'school1' } })
        : Promise.resolve({ data: trendRows })
    );
    await expect(fetchAttendanceTrends('school2', 7)).rejects.toThrow(
      /can only report on the caller's own school/
    );
    expect(mockGet).not.toHaveBeenCalledWith('/attendance/trends', expect.anything());
  });

  // ---- Class sections (attendance session dialog) ----

  it('fetchClassSectionsForAttendance unwraps the paginated envelope', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'sec1', name: 'Grade 5 A' }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const sections = await fetchClassSectionsForAttendance();
    expect(Array.isArray(sections)).toBe(true);
    expect(sections).toEqual([{ id: 'sec1', name: 'Grade 5 A' }]);
  });

  it('fetchClassSectionsForAttendance follows the cursor to exhaustion', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'sec1', name: 'A' }],
          meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'cur1' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'sec2', name: 'B' }],
          meta: { total: 2, limit: 1, hasMore: false, nextCursor: null },
        },
      });
    const sections = await fetchClassSectionsForAttendance(1);
    expect(sections.map((s) => s.id)).toEqual(['sec1', 'sec2']);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/classes/sections', {
      params: { limit: 1, after: 'cur1' },
    });
  });

  it('maps the backend course_name into the selector label', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'course-1', course_name: 'Organic Chemistry' }],
    });

    await expect(fetchCoursesForAttendance()).resolves.toEqual([
      { id: 'course-1', name: 'Organic Chemistry' },
    ]);
  });
});
