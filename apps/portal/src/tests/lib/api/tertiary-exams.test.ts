/**
 * Tests for tertiary-exams.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  fetchExamPeriods,
  createExamPeriod,
  fetchExamRegistrations,
  registerForExam,
  fetchTertiaryExamTimetable,
  createExamTimetableEntry,
  fetchExamVenues,
  createExamVenue,
  fetchExamInvigilators,
  assignInvigilator,
} from '@/lib/api/tertiary-exams';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);

describe('Tertiary Exams API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // EXAM PERIODS
  // ============================================================================

  describe('fetchExamPeriods', () => {
    it('fetches exam periods without semester filter', async () => {
      const periods = [{ id: 'ep1', name: 'Final Exams Semester 1 2026' }];
      mockGet.mockResolvedValue({ data: periods });
      const result = await fetchExamPeriods();
      expect(mockGet).toHaveBeenCalledWith('/university/exams/periods', { params: undefined });
      expect(result[0].name).toBe('Final Exams Semester 1 2026');
    });

    it('fetches exam periods filtered by semesterId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchExamPeriods('sem-1');
      expect(mockGet).toHaveBeenCalledWith('/university/exams/periods', {
        params: { semesterId: 'sem-1' },
      });
    });
  });

  describe('createExamPeriod', () => {
    it('creates a new exam period', async () => {
      const input = {
        semester_id: 'sem-1',
        name: 'Final Exams',
        start_date: '2026-05-01',
        end_date: '2026-05-15',
      };
      const created = { id: 'ep1', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createExamPeriod(input);
      expect(mockPost).toHaveBeenCalledWith('/university/exams/periods', input);
      expect(result.id).toBe('ep1');
    });
  });

  // ============================================================================
  // EXAM REGISTRATIONS
  // ============================================================================

  describe('fetchExamRegistrations', () => {
    it('fetches registrations with both filters', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'er1' }] });
      await fetchExamRegistrations('ep-1', 'stu-1');
      expect(mockGet).toHaveBeenCalledWith('/university/exams/registrations', {
        params: { examPeriodId: 'ep-1', studentId: 'stu-1' },
      });
    });

    it('fetches all registrations without filters', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchExamRegistrations();
      expect(mockGet).toHaveBeenCalledWith('/university/exams/registrations', {
        params: { examPeriodId: undefined, studentId: undefined },
      });
    });
  });

  describe('registerForExam', () => {
    it('registers a student for an exam', async () => {
      const input = { exam_period_id: 'ep-1', course_registration_id: 'cr-1' };
      const created = { id: 'er1', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await registerForExam(input);
      expect(mockPost).toHaveBeenCalledWith('/university/exams/registrations', input);
      expect(result.id).toBe('er1');
    });
  });

  // ============================================================================
  // EXAM TIMETABLE
  // ============================================================================

  describe('fetchTertiaryExamTimetable', () => {
    it('fetches timetable without period filter', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tt1' }] });
      const result = await fetchTertiaryExamTimetable();
      expect(mockGet).toHaveBeenCalledWith('/university/exams/timetable', { params: undefined });
      expect(result[0].id).toBe('tt1');
    });

    it('fetches timetable filtered by exam period', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchTertiaryExamTimetable('ep-1');
      expect(mockGet).toHaveBeenCalledWith('/university/exams/timetable', {
        params: { examPeriodId: 'ep-1' },
      });
    });
  });

  describe('createExamTimetableEntry', () => {
    it('creates a timetable entry', async () => {
      const input = {
        exam_period_id: 'ep-1',
        course_offering_id: 'co-1',
        exam_date: '2026-05-10',
        start_time: '09:00',
        end_time: '12:00',
      };
      const created = { id: 'tt1', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createExamTimetableEntry(input);
      expect(mockPost).toHaveBeenCalledWith('/university/exams/timetable', input);
      expect(result.id).toBe('tt1');
    });
  });

  // ============================================================================
  // EXAM VENUES
  // ============================================================================

  describe('fetchExamVenues', () => {
    it('fetches all exam venues', async () => {
      const venues = [
        { id: 'v1', venue_name: 'Main Hall', capacity: 200 },
        { id: 'v2', venue_name: 'Lecture Theatre B', capacity: 150 },
      ];
      mockGet.mockResolvedValue({ data: venues });
      const result = await fetchExamVenues();
      expect(mockGet).toHaveBeenCalledWith('/university/exams/venues');
      expect(result).toHaveLength(2);
      expect(result[0].venue_name).toBe('Main Hall');
    });
  });

  describe('createExamVenue', () => {
    it('creates a new exam venue', async () => {
      const input = { venue_name: 'Lab Room 1', capacity: 50, location: 'Science Block', is_active: true };
      const created = { id: 'v1', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await createExamVenue(input);
      expect(mockPost).toHaveBeenCalledWith('/university/exams/venues', input);
      expect(result.venue_name).toBe('Lab Room 1');
      expect(result.capacity).toBe(50);
    });
  });

  // ============================================================================
  // INVIGILATORS
  // ============================================================================

  describe('fetchExamInvigilators', () => {
    it('fetches all invigilators', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'inv1', staff_id: 's1' }] });
      const result = await fetchExamInvigilators();
      expect(mockGet).toHaveBeenCalledWith('/university/exams/invigilators', { params: undefined });
      expect(result[0].staff_id).toBe('s1');
    });

    it('fetches invigilators for specific timetable entry', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchExamInvigilators('tt-1');
      expect(mockGet).toHaveBeenCalledWith('/university/exams/invigilators', {
        params: { timetableId: 'tt-1' },
      });
    });
  });

  describe('assignInvigilator', () => {
    it('assigns an invigilator to a timetable slot', async () => {
      const input = {
        tertiary_exam_timetable_id: 'tt-1',
        staff_id: 's1',
        exam_venue_id: 'v1',
      };
      const created = { id: 'inv1', ...input };
      mockPost.mockResolvedValue({ data: created });
      const result = await assignInvigilator(input);
      expect(mockPost).toHaveBeenCalledWith('/university/exams/invigilators', input);
      expect(result.id).toBe('inv1');
    });

    it('assigns invigilator without optional venue', async () => {
      const input = { tertiary_exam_timetable_id: 'tt-1', staff_id: 's2' };
      mockPost.mockResolvedValue({ data: { id: 'inv2', ...input } });
      const result = await assignInvigilator(input);
      expect(mockPost).toHaveBeenCalledWith('/university/exams/invigilators', input);
      expect(result.id).toBe('inv2');
    });
  });

  // ============================================================================
  // Error propagation
  // ============================================================================

  describe('error propagation', () => {
    it('propagates a 404 from an implemented exam read instead of fabricating empty data', async () => {
      const notFound = Object.assign(new Error('Not Found'), {
        isAxiosError: true,
        response: { status: 404 },
      });
      mockGet.mockRejectedValue(notFound);
      await expect(fetchExamPeriods()).rejects.toThrow('Not Found');
      await expect(fetchTertiaryExamTimetable()).rejects.toThrow('Not Found');
    });

    it('propagates API errors from fetch', async () => {
      mockGet.mockRejectedValue(new Error('Forbidden'));
      await expect(fetchExamPeriods()).rejects.toThrow('Forbidden');
    });

    it('propagates API errors from create', async () => {
      mockPost.mockRejectedValue(new Error('Conflict'));
      await expect(createExamVenue({ venue_name: 'Hall', capacity: 100 })).rejects.toThrow('Conflict');
    });
  });
});
