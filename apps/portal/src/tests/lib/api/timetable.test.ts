/**
 * Tests for timetable.ts API service layer
 *
 * Mocks backendApi and tests each exported function and utility.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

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
  dayNumberToName,
  dayNameToNumber,
  fetchTimetableEntries,
  fetchClassTimetable,
  fetchTeacherTimetable,
  fetchStudentTimetable,
  createTimetableEntry,
  updateTimetableEntry,
  deleteTimetableEntry,
  bulkCreateTimetableEntries,
  clearClassTimetable,
  checkTimetableConflict,
  getTimetableStats,
  fetchAvailableSubjects,
  fetchAvailableClasses,
  getStaffIdFromUserId,
  fetchTeacherSubjects,
  getActiveTimetableId,
  assignTeacherToSubject,
  getStudentClassSectionId,
  checkSlotConflicts,
  fetchAvailableSlots,
  STANDARD_PERIODS,
  DAYS_OF_WEEK,
  PERIOD_OPTIONS,
} from '@/lib/api/timetable';

describe('Timetable API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============ Utility Functions ============

  describe('dayNumberToName', () => {
    it('converts 0 to sunday', () => {
      expect(dayNumberToName(0)).toBe('sunday');
    });

    it('converts 1 to monday', () => {
      expect(dayNumberToName(1)).toBe('monday');
    });

    it('converts 5 to friday', () => {
      expect(dayNumberToName(5)).toBe('friday');
    });

    it('wraps numbers greater than 6', () => {
      expect(dayNumberToName(7)).toBe('sunday');
      expect(dayNumberToName(8)).toBe('monday');
    });
  });

  describe('dayNameToNumber', () => {
    it('converts monday to 1', () => {
      expect(dayNameToNumber('monday')).toBe(1);
    });

    it('converts sunday to 7', () => {
      expect(dayNameToNumber('sunday')).toBe(7);
    });

    it('handles uppercase', () => {
      expect(dayNameToNumber('Friday')).toBe(5);
    });

    it('returns -1 for invalid day name', () => {
      expect(dayNameToNumber('invalid')).toBe(-1);
    });
  });

  // ============ Constants ============

  describe('constants', () => {
    it('STANDARD_PERIODS has 10 periods', () => {
      expect(STANDARD_PERIODS).toHaveLength(10);
      expect(STANDARD_PERIODS[0]).toEqual({ start: '08:00', end: '08:40', name: 'Period 1' });
    });

    it('DAYS_OF_WEEK has 7 days', () => {
      expect(DAYS_OF_WEEK).toHaveLength(7);
      expect(DAYS_OF_WEEK[0]).toEqual({ value: 'monday', label: 'Monday' });
    });

    it('PERIOD_OPTIONS has 10 entries', () => {
      expect(PERIOD_OPTIONS).toHaveLength(10);
      expect(PERIOD_OPTIONS[0].start_time).toBe('08:00');
    });
  });

  // ============ Fetch Functions ============

  describe('fetchTimetableEntries', () => {
    it('calls GET /timetables/entries with no filters', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      const result = await fetchTimetableEntries();
      expect(mockGet).toHaveBeenCalledWith('/timetables/entries', { params: { limit: 100 } });
      expect(result).toEqual([]);
    });

    it('passes classId and teacherId params', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'e1' }] });
      await fetchTimetableEntries({ classId: 'c1', teacherId: 't1' });
      // Source maps classId -> classSectionId to match backend DTO whitelist.
      expect(mockGet).toHaveBeenCalledWith('/timetables/entries', {
        params: { classSectionId: 'c1', teacherId: 't1', limit: 100 },
      });
    });

    it('converts numeric dayOfWeek to name', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchTimetableEntries({ dayOfWeek: 1 });
      expect(mockGet).toHaveBeenCalledWith('/timetables/entries', {
        params: { dayOfWeek: 'monday', limit: 100 },
      });
    });

    it('passes string dayOfWeek as-is', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchTimetableEntries({ dayOfWeek: 'tuesday' });
      expect(mockGet).toHaveBeenCalledWith('/timetables/entries', {
        params: { dayOfWeek: 'tuesday', limit: 100 },
      });
    });
  });

  describe('fetchClassTimetable', () => {
    it('calls GET /timetables/class/:classId/schedule', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 'e1' }] });
      const result = await fetchClassTimetable('c1');
      expect(mockGet).toHaveBeenCalledWith('/timetables/class/c1/schedule');
      expect(result).toEqual([{ id: 'e1' }]);
    });
  });

  describe('fetchTeacherTimetable', () => {
    it('calls GET /timetables/teacher/:userId/schedule', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchTeacherTimetable('u1');
      expect(mockGet).toHaveBeenCalledWith('/timetables/teacher/u1/schedule');
    });
  });

  describe('fetchStudentTimetable', () => {
    it('calls GET /timetables/student/:studentId', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchStudentTimetable('st1');
      expect(mockGet).toHaveBeenCalledWith('/timetables/student/st1');
    });
  });

  // ============ Mutation Functions ============

  describe('createTimetableEntry', () => {
    it('calls POST /timetables/entries with string day_of_week', async () => {
      const entry = { timetable_id: 't1', subject_id: 's1', teacher_id: 'te1', room: 'R1', day_of_week: 'monday', period_number: 1, start_time: '08:00', end_time: '08:40' };
      mockPost.mockResolvedValueOnce({ data: { id: 'e1', ...entry } });
      const result = await createTimetableEntry(entry);
      expect(mockPost).toHaveBeenCalledWith('/timetables/entries', expect.objectContaining({ day_of_week: 'monday' }));
      expect(result.id).toBe('e1');
    });
  });

  describe('updateTimetableEntry', () => {
    it('calls PATCH /timetables/entries/:id', async () => {
      mockPatch.mockResolvedValueOnce({ data: { id: 'e1', room: 'R2' } });
      const result = await updateTimetableEntry('e1', { room: 'R2' });
      expect(mockPatch).toHaveBeenCalledWith('/timetables/entries/e1', expect.objectContaining({ room: 'R2' }));
      expect(result.room).toBe('R2');
    });

    // Regression: only UpdateTimetableEntryDto-whitelisted keys may be sent —
    // timetable_id/class_section_id/period_number 400 under forbidNonWhitelisted,
    // which broke EVERY slot edit when the full form body was spread.
    it('strips non-whitelisted fields (timetable_id/class_section_id/period_number)', async () => {
      mockPatch.mockResolvedValueOnce({ data: { id: 'e1' } });
      await updateTimetableEntry('e1', {
        subject_id: 's1',
        teacher_id: 't1',
        timetable_id: 'tt1',
        class_section_id: 'cs1',
        period_number: 3,
      } as never);
      const body = mockPatch.mock.calls[0][1] as Record<string, unknown>;
      expect(body).toEqual({ subject_id: 's1', teacher_id: 't1' });
      expect(body.timetable_id).toBeUndefined();
      expect(body.class_section_id).toBeUndefined();
      expect(body.period_number).toBeUndefined();
    });
  });

  describe('deleteTimetableEntry', () => {
    it('calls DELETE /timetables/entries/:id', async () => {
      mockDelete.mockResolvedValueOnce({});
      await deleteTimetableEntry('e1');
      expect(mockDelete).toHaveBeenCalledWith('/timetables/entries/e1');
    });
  });

  describe('bulkCreateTimetableEntries', () => {
    it('calls POST /timetable/entries/bulk with processed entries', async () => {
      const entries = [
        { timetable_id: 't1', subject_id: 's1', teacher_id: 'te1', room: null, day_of_week: 'monday', period_number: 1, start_time: '08:00', end_time: '08:40' },
      ];
      mockPost.mockResolvedValueOnce({ data: [{ id: 'e1' }] });
      const result = await bulkCreateTimetableEntries(entries);
      expect(mockPost).toHaveBeenCalledWith('/timetables/entries/bulk', expect.any(Array));
      expect(result).toEqual([{ id: 'e1' }]);
    });
  });

  describe('clearClassTimetable', () => {
    it('calls DELETE /timetables/class/:classId/clear', async () => {
      mockDelete.mockResolvedValueOnce({});
      await clearClassTimetable('c1');
      expect(mockDelete).toHaveBeenCalledWith('/timetables/class/c1/clear');
    });
  });

  describe('checkTimetableConflict', () => {
    it('returns hasConflict boolean', async () => {
      mockPost.mockResolvedValueOnce({ data: { hasConflict: true } });
      const result = await checkTimetableConflict({
        classId: 'c1', dayOfWeek: 'monday', startTime: '08:00', endTime: '08:40',
      });
      expect(mockPost).toHaveBeenCalledWith('/timetables/check-conflict', expect.any(Object));
      expect(result).toBe(true);
    });

    it('returns false when no conflict', async () => {
      mockPost.mockResolvedValueOnce({ data: { hasConflict: false } });
      const result = await checkTimetableConflict({
        teacherId: 't1', dayOfWeek: 'friday', startTime: '10:00', endTime: '10:40',
      });
      expect(result).toBe(false);
    });
  });

  describe('getTimetableStats', () => {
    it('calls GET /timetables/stats with optional classId', async () => {
      const stats = { totalEntries: 30, byDay: { monday: 6 }, uniqueSubjects: 8 };
      mockGet.mockResolvedValueOnce({ data: stats });
      const result = await getTimetableStats('c1');
      expect(mockGet).toHaveBeenCalledWith('/timetables/stats', { params: { classId: 'c1' } });
      expect(result).toEqual(stats);
    });

    it('passes undefined params when no classId', async () => {
      mockGet.mockResolvedValueOnce({ data: { totalEntries: 0, byDay: {}, uniqueSubjects: 0 } });
      await getTimetableStats();
      expect(mockGet).toHaveBeenCalledWith('/timetables/stats', { params: undefined });
    });
  });

  // ============ Teacher Course/Subject Assignment ============

  describe('fetchAvailableSubjects', () => {
    it('calls GET /academic/subjects', async () => {
      mockGet.mockResolvedValueOnce({
        data: {
          data: [{ id: 's1', name: 'Math' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
          categoryCounts: [],
        },
      });
      const result = await fetchAvailableSubjects('t1');
      expect(mockGet).toHaveBeenCalledWith('/academic/subjects', {
        params: { page: 1, limit: 100 },
      });
      expect(result).toEqual([{ id: 's1', name: 'Math' }]);
    });
  });

  describe('fetchAvailableClasses', () => {
    it('unwraps the paginated /classes envelope', async () => {
      mockGet.mockResolvedValueOnce({
        data: { data: [{ id: 'c1', name: 'Class 1A' }], meta: { hasMore: false } },
      });
      const result = await fetchAvailableClasses('t1');
      expect(mockGet).toHaveBeenCalledWith('/classes');
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([{ id: 'c1', name: 'Class 1A' }]);
    });
  });

  describe('getStaffIdFromUserId', () => {
    it('returns staff id', async () => {
      mockGet.mockResolvedValueOnce({ data: { id: 'staff1' } });
      const result = await getStaffIdFromUserId('u1');
      expect(mockGet).toHaveBeenCalledWith('/staff/by-user/u1');
      expect(result).toBe('staff1');
    });

    it('returns undefined when no staff record', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      const result = await getStaffIdFromUserId('u1');
      expect(result).toBeUndefined();
    });
  });

  describe('fetchTeacherSubjects', () => {
    it('calls GET /teacher/subjects (caller-scoped)', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ id: 's1', name: 'Math' }] });
      const result = await fetchTeacherSubjects('u1');
      expect(mockGet).toHaveBeenCalledWith('/teacher/subjects');
      expect(result).toEqual([{ id: 's1', name: 'Math' }]);
    });
  });

  describe('getActiveTimetableId', () => {
    it('returns timetable id', async () => {
      mockGet.mockResolvedValueOnce({ data: { id: 'tt1' } });
      const result = await getActiveTimetableId('t1');
      expect(mockGet).toHaveBeenCalledWith('/timetables/active');
      expect(result).toBe('tt1');
    });

    it('returns undefined when no active timetable', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      const result = await getActiveTimetableId('t1');
      expect(result).toBeUndefined();
    });
  });

  describe('assignTeacherToSubject', () => {
    it('calls POST /timetable/assign-teacher', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'e1' } });
      const result = await assignTeacherToSubject('u1', 's1', 'c1', 't1', 'tt1');
      expect(mockPost).toHaveBeenCalledWith('/timetables/assign-teacher', {
        userId: 'u1', subjectId: 's1', classId: 'c1', timetableId: 'tt1',
      });
      expect(result).toEqual({ id: 'e1' });
    });
  });

  // ============ Student Enrollment Lookup ============

  describe('getStudentClassSectionId', () => {
    it('returns class_section_id', async () => {
      mockGet.mockResolvedValueOnce({ data: { class_section_id: 'cs1' } });
      const result = await getStudentClassSectionId('st1');
      expect(mockGet).toHaveBeenCalledWith('/students/st1/class-section');
      expect(result).toBe('cs1');
    });

    it('returns null when no data', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      const result = await getStudentClassSectionId('st1');
      expect(result).toBeNull();
    });
  });

  // ============ Conflict Detection ============

  describe('checkSlotConflicts', () => {
    it('calls POST /timetable/check-slot-conflicts', async () => {
      mockPost.mockResolvedValueOnce({ data: ['Teacher conflict'] });
      const result = await checkSlotConflicts({
        tenantId: 't1', class_section_id: 'cs1', day_of_week: 'monday',
        start_time: '08:00', end_time: '08:40',
      });
      expect(mockPost).toHaveBeenCalledWith('/timetables/check-slot-conflicts', expect.any(Object));
      expect(result).toEqual(['Teacher conflict']);
    });
  });

  // ============ Available Slots ============

  describe('fetchAvailableSlots', () => {
    it('converts numeric dayOfWeek and calls GET', async () => {
      mockGet.mockResolvedValueOnce({ data: [{ start: '08:00', end: '08:40', name: 'Period 1' }] });
      const result = await fetchAvailableSlots('t1', 'c1', 'te1', 1);
      expect(mockGet).toHaveBeenCalledWith('/timetables/available-slots', {
        params: { classId: 'c1', teacherId: 'te1', dayOfWeek: 'monday' },
      });
      expect(result).toHaveLength(1);
    });

    it('lowercases string dayOfWeek', async () => {
      mockGet.mockResolvedValueOnce({ data: [] });
      await fetchAvailableSlots('t1', 'c1', 'te1', 'Friday');
      expect(mockGet).toHaveBeenCalledWith('/timetables/available-slots', {
        params: expect.objectContaining({ dayOfWeek: 'friday' }),
      });
    });
  });
});
