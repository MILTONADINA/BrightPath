/**
 * Tests for lib/api/scheduling.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchTimetables,
  fetchActiveTimetable,
  fetchTimetableById,
  createTimetable,
  updateTimetable,
  activateTimetable,
  getTimetableStats,
  fetchTimetableEntries,
  createTimetableEntry,
  createScheduleEntry,
  deleteTimetableEntry,
  clearTimetable,
  getTeacherSchedule,
  getClassSchedule,
  fetchScheduleClasses,
  fetchScheduleSubjects,
  fetchScheduleTeachers,
  fetchTransportRoutes,
  fetchTransportVehicles,
  fetchTransportAssignments,
} from '@/lib/api/scheduling';

describe('api/scheduling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
    mockDelete.mockResolvedValue({});
  });

  // ---- Timetables ----

  it('fetchTimetables calls GET /timetables with optional params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'tt1', name: 'Main' }] });
    const result = await fetchTimetables('ay1', true);
    expect(mockGet).toHaveBeenCalledWith('/timetables', {
      params: { academicYearId: 'ay1', isActive: true },
    });
    expect(result[0].id).toBe('tt1');
  });

  it('fetchActiveTimetable calls GET /timetables/active', async () => {
    mockGet.mockResolvedValue({ data: { id: 'tt1', is_active: true } });
    const result = await fetchActiveTimetable();
    expect(mockGet).toHaveBeenCalledWith('/timetables/active');
    expect(result?.id).toBe('tt1');
  });

  it('fetchActiveTimetable returns null when none active', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchActiveTimetable();
    expect(result).toBeNull();
  });

  it('fetchTimetableById calls GET /timetables/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'tt1', name: 'Term 1' } });
    const result = await fetchTimetableById('tt1');
    expect(mockGet).toHaveBeenCalledWith('/timetables/tt1');
    expect(result.name).toBe('Term 1');
  });

  it('createTimetable calls POST /timetables', async () => {
    const timetable = {
      id: 'tt1',
      name: 'New Timetable',
      organization_id: 'org1',
      academic_year_id: 'ay1',
      type: 'regular',
      effective_from: '2026-01-01',
      is_active: false,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
      tenant_id: 't1',
    };
    mockPost.mockResolvedValue({ data: timetable });
    const result = await createTimetable({
      name: 'New Timetable',
      organization_id: 'org1',
      academic_year_id: 'ay1',
      type: 'regular',
      effective_from: '2026-01-01',
      is_active: false,
    });
    expect(mockPost).toHaveBeenCalledWith('/timetables', expect.any(Object));
    expect(result.id).toBe('tt1');
  });

  it('updateTimetable calls PATCH /timetables/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'tt1', name: 'Updated' } });
    const result = await updateTimetable('tt1', { name: 'Updated' });
    expect(mockPatch).toHaveBeenCalledWith('/timetables/tt1', {
      name: 'Updated',
    });
    expect(result.name).toBe('Updated');
  });

  it('activateTimetable calls POST /timetables/:id/activate', async () => {
    mockPost.mockResolvedValue({ data: { id: 'tt1', is_active: true } });
    const result = await activateTimetable('tt1');
    expect(mockPost).toHaveBeenCalledWith('/timetables/tt1/activate');
    expect(result.is_active).toBe(true);
  });

  it('getTimetableStats calls GET /timetables/stats', async () => {
    mockGet.mockResolvedValue({
      data: {
        totalTimetables: 3,
        hasActive: true,
        activeTimetableName: 'Term 1',
        totalEntries: 120,
      },
    });
    const result = await getTimetableStats();
    expect(mockGet).toHaveBeenCalledWith('/timetables/stats');
    expect(result.totalTimetables).toBe(3);
  });

  // ---- Timetable Entries ----

  it('fetchTimetableEntries calls GET /timetables/entries with params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'e1' }] });
    const result = await fetchTimetableEntries(
      'tt1',
      'cs1',
      'teach1',
      'Monday',
    );
    expect(mockGet).toHaveBeenCalledWith('/timetables/entries', {
      params: {
        timetableId: 'tt1',
        classSectionId: 'cs1',
        teacherId: 'teach1',
        dayOfWeek: 'Monday',
        limit: 100,
      },
    });
    expect(result[0].id).toBe('e1');
  });

  it('createTimetableEntry calls POST /timetables/entries', async () => {
    mockPost.mockResolvedValue({ data: { id: 'e1', day_of_week: 'Monday' } });
    const result = await createTimetableEntry({
      timetable_id: 'tt1',
      class_section_id: 'cs1',
      subject_id: 'sub1',
      day_of_week: 'Monday',
      period_number: 1,
      start_time: '08:00',
      end_time: '09:00',
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
      tenant_id: 't1',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/timetables/entries',
      expect.any(Object),
    );
    expect(result.id).toBe('e1');
  });

  // R39-04: ScheduleCreator's Add-Entry posts `class_id`, but the backend
  // CreateTimetableEntryDto whitelists `class_section_id` (NOT `class_id`) under
  // forbidNonWhitelisted and requires the NOT-NULL period_number. createScheduleEntry
  // must map class_id -> class_section_id and keep period_number, never leaking
  // the raw class_id (which would 400 every create). Fails against the pre-fix map.
  it('createScheduleEntry maps class_id -> class_section_id and keeps period_number (no class_id leaked)', async () => {
    mockPost.mockResolvedValue({ data: { id: 'e1' } });
    await createScheduleEntry({
      timetable_id: '11111111-1111-4111-8111-111111111111',
      class_id: '22222222-2222-4222-8222-222222222222',
      subject_id: '33333333-3333-4333-8333-333333333333',
      teacher_id: null,
      day_of_week: 'monday',
      period_number: 3,
      start_time: '08:00',
      end_time: '08:40',
      room: 'Lab 1',
    });
    expect(mockPost).toHaveBeenCalledTimes(1);
    const [url, body] = mockPost.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ];
    expect(url).toBe('/timetables/entries');
    expect(body.class_section_id).toBe('22222222-2222-4222-8222-222222222222');
    expect(body.period_number).toBe(3);
    expect(body).not.toHaveProperty('class_id');
  });

  it('deleteTimetableEntry calls DELETE /timetables/entries/:id', async () => {
    await deleteTimetableEntry('e1');
    expect(mockDelete).toHaveBeenCalledWith('/timetables/entries/e1');
  });

  it('clearTimetable calls POST /timetables/:id/clear', async () => {
    mockPost.mockResolvedValue({});
    await clearTimetable('tt1');
    expect(mockPost).toHaveBeenCalledWith('/timetables/tt1/clear');
  });

  // ---- Schedule Views ----

  it('getTeacherSchedule calls GET /timetables/teacher/:id/schedule', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'e1', day_of_week: 'Tuesday' }] });
    const result = await getTeacherSchedule('teach1');
    expect(mockGet).toHaveBeenCalledWith('/timetables/teacher/teach1/schedule');
    expect(result[0].day_of_week).toBe('Tuesday');
  });

  it('getClassSchedule calls GET /timetables/class/:id/schedule', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'e1', period_number: 2 }] });
    const result = await getClassSchedule('cs1');
    expect(mockGet).toHaveBeenCalledWith('/timetables/class/cs1/schedule');
    expect(result[0].period_number).toBe(2);
  });

  // ---- Support Data ----

  it('fetchScheduleClasses unwraps the paginated class-sections envelope', async () => {
    mockGet.mockResolvedValue({
      data: { data: [{ id: 'c1', name: 'Form 1A' }], meta: { hasMore: false } },
    });
    const result = await fetchScheduleClasses();
    expect(mockGet).toHaveBeenCalledWith('/classes/sections', {
      params: { limit: 100 },
    });
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Form 1A');
  });

  it('fetchScheduleSubjects calls GET /academic/subjects', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 's1', name: 'Mathematics' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
        categoryCounts: [],
      },
    });
    const result = await fetchScheduleSubjects();
    expect(mockGet).toHaveBeenCalledWith('/academic/subjects', {
      params: { page: 1, limit: 100 },
    });
    expect(result[0].name).toBe('Mathematics');
  });

  it('fetchScheduleTeachers calls GET /staff filtering teaching staff', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'st1', user_id: 'u1' }] });
    const result = await fetchScheduleTeachers();
    expect(mockGet).toHaveBeenCalledWith('/staff', {
      params: { isTeachingStaff: true, page: 1, limit: 100 },
    });
    expect(result[0].id).toBe('st1');
  });

  it('fetchScheduleTeachers unwraps the paginated { data } envelope', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'st2', user_id: 'u2' }],
        meta: { hasMore: false },
      },
    });
    const result = await fetchScheduleTeachers();
    expect(result[0].id).toBe('st2');
  });

  // ---- Transport ----

  it('fetchTransportRoutes calls GET /transport/routes', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'r1', name: 'Route A', is_active: true }],
        meta: { hasMore: false, nextCursor: null },
      },
    });
    const result = await fetchTransportRoutes();
    expect(mockGet).toHaveBeenCalledWith('/transport/routes', {
      params: { limit: 100 },
    });
    expect(result[0].name).toBe('Route A');
  });

  it('fetchTransportVehicles calls GET /transport/vehicles', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'v1', registration_number: 'KBC 123' }],
    });
    const result = await fetchTransportVehicles();
    expect(mockGet).toHaveBeenCalledWith('/transport/vehicles', { params: { page: '1', limit: '100' } });
    expect(result[0].registration_number).toBe('KBC 123');
  });

  it('fetchTransportVehicles fetches the second page when the first is full', async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({ id: `v${i}` }));
    mockGet
      .mockResolvedValueOnce({ data: full })
      .mockResolvedValueOnce({ data: [{ id: 'v100' }] });
    const result = await fetchTransportVehicles();
    expect(mockGet).toHaveBeenNthCalledWith(2, '/transport/vehicles', { params: { page: '2', limit: '100' } });
    expect(result).toHaveLength(101);
  });

  it('fetchTransportAssignments calls GET /transport/assignments', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'ta1', student_id: 's1', route_id: 'r1' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await fetchTransportAssignments();
    expect(mockGet).toHaveBeenCalledWith('/transport/assignments', {
      params: { page: 1, limit: 100 },
    });
    expect(result[0].student_id).toBe('s1');
  });
});
