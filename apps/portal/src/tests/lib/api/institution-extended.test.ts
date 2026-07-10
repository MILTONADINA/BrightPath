/**
 * Tests for institution.ts API service
 *
 * Covers all institution-type-specific API functions:
 * Pre-Primary, Primary School, Junior Secondary, and Secondary School
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  fetchDevelopmentalMilestones,
  fetchChildMilestoneProgress,
  recordMilestoneProgress,
  fetchDailyActivityReports,
  createDailyActivityReport,
  recordFeedingLog,
  recordNapLog,
  fetchToiletTrainingLogs,
  recordToiletTrainingLog,
  fetchHomeworkAssignments,
  createHomeworkAssignment,
  fetchReadingLevels,
  recordReadingAssessment,
  fetchStudentPrefects,
} from '@/lib/api/institution';

describe('Institution API Service', () => {
  beforeEach(() => vi.clearAllMocks());

  // ========== Pre-Primary / Kindergarten ==========

  describe('fetchDevelopmentalMilestones', () => {
    it('should fetch milestones without filter', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'm1', name: 'Walking' }] });
      const result = await fetchDevelopmentalMilestones();
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/milestones', { params: undefined });
      expect(result[0].name).toBe('Walking');
    });

    it('should fetch milestones with domain filter', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDevelopmentalMilestones('cognitive');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/milestones', {
        params: { domain: 'cognitive' },
      });
    });
  });

  describe('fetchChildMilestoneProgress', () => {
    it('should fetch child milestone progress', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'mp1', status: 'developing' }] });
      const result = await fetchChildMilestoneProgress('s1');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/students/s1/milestones');
      expect(result[0].status).toBe('developing');
    });
  });

  describe('recordMilestoneProgress', () => {
    it('should record milestone progress', async () => {
      const input = {
        student_id: 's1',
        milestone_id: 'm1',
        status: 'achieved' as const,
        observed_date: '2026-04-01',
        notes: 'Great progress',
      };
      mockPost.mockResolvedValue({ data: { id: 'mp1', ...input } });
      const result = await recordMilestoneProgress(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/milestones/progress', input);
      expect(result.status).toBe('achieved');
    });
  });

  describe('fetchDailyActivityReports', () => {
    it('should fetch reports with params', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'dar1', mood: 'happy' }] });
      const result = await fetchDailyActivityReports('s1', '2026-04-01');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-reports', {
        params: { studentId: 's1', date: '2026-04-01' },
      });
      expect(result[0].mood).toBe('happy');
    });

    it('should fetch without params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchDailyActivityReports();
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-reports', {
        params: { studentId: undefined, date: undefined },
      });
    });
  });

  describe('createDailyActivityReport', () => {
    it('should create activity report', async () => {
      const input = {
        student_id: 's1',
        report_date: '2026-04-01',
        mood: 'happy' as const,
        activities_summary: 'Played blocks',
        sent_to_parent: false,
        created_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: 'dar1', ...input } });
      const result = await createDailyActivityReport(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/activity-reports', input);
      expect(result.mood).toBe('happy');
    });
  });

  describe('recordFeedingLog', () => {
    it('should record feeding log', async () => {
      const input = {
        student_id: 's1',
        log_date: '2026-04-01',
        meal_type: 'lunch' as const,
        amount_eaten: 'most' as const,
        food_items: 'Rice and beans',
        recorded_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: 'fl1', ...input } });
      const result = await recordFeedingLog(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/feeding-logs', input);
      expect(result.meal_type).toBe('lunch');
    });
  });

  describe('recordNapLog', () => {
    it('should record nap log', async () => {
      const input = {
        student_id: 's1',
        log_date: '2026-04-01',
        start_time: '13:00',
        end_time: '14:30',
        quality: 'peaceful' as const,
        recorded_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: 'nl1', ...input } });
      const result = await recordNapLog(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/nap-logs', input);
      expect(result.quality).toBe('peaceful');
    });
  });

  describe('fetchToiletTrainingLogs', () => {
    it('should fetch toilet logs with date range', async () => {
      // Backend sends the raw toilet_training_logs row (`type`/`prompted`); the
      // helper maps it onto the UI-facing event_type/initiated_by contract.
      mockGet.mockResolvedValue({ data: [{ id: 'ttl1', type: 'success', prompted: false }] });
      const result = await fetchToiletTrainingLogs('s1', '2026-04-01', '2026-04-30');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/students/s1/toilet-logs', {
        params: { startDate: '2026-04-01', endDate: '2026-04-30' },
      });
      expect(result[0].event_type).toBe('success');
      expect(result[0].initiated_by).toBe('child');
    });

    it('should fetch without date range', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchToiletTrainingLogs('s1');
      expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/students/s1/toilet-logs', {
        params: { startDate: undefined, endDate: undefined },
      });
    });
  });

  describe('recordToiletTrainingLog', () => {
    it('should record toilet training log aligned to RecordToiletLogDto', async () => {
      // DTO-aligned body: ISO-8601 log_time (@IsDateString), required `type`
      // alongside `event_type`, and NO recorded_by (recorder is derived
      // server-side from the JWT, rejected by forbidNonWhitelisted otherwise).
      const input = {
        student_id: 's1',
        log_date: '2026-04-01',
        log_time: '2026-04-01T10:30:00.000Z',
        type: 'success',
        event_type: 'success' as const,
        initiated_by: 'child' as const,
      };
      mockPost.mockResolvedValue({ data: { id: 'ttl1', recorded_by: 'teacher1', ...input } });
      const result = await recordToiletTrainingLog(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/pre-primary/toilet-logs', input);
      // The forbidden recorded_by key must never be in the outgoing body.
      expect(mockPost.mock.calls[0][1]).not.toHaveProperty('recorded_by');
      expect(result.event_type).toBe('success');
    });
  });

  // ========== Primary School ==========

  describe('fetchHomeworkAssignments', () => {
    it('should fetch homework with filters', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'hw1', title: 'Math HW' }] });
      const result = await fetchHomeworkAssignments('c1', 'active');
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/homework', {
        params: { classId: 'c1', status: 'active' },
      });
      expect(result[0].title).toBe('Math HW');
    });

    it('should fetch without filters', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchHomeworkAssignments();
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/homework', {
        params: { classId: undefined, status: undefined },
      });
    });
  });

  describe('createHomeworkAssignment', () => {
    it('should create homework', async () => {
      const input = {
        class_id: 'c1',
        subject_id: 's1',
        title: 'Math Review',
        assigned_date: '2026-04-01',
        due_date: '2026-04-08',
        estimated_minutes: 45,
        status: 'active' as const,
        assigned_by: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: 'hw1', ...input } });
      const result = await createHomeworkAssignment(input);
      expect(mockPost).toHaveBeenCalledWith('/institution/primary/homework', input);
      expect(result.title).toBe('Math Review');
    });
  });

  describe('fetchReadingLevels', () => {
    it('should fetch reading levels with classId', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'rl1', reading_level: 'Level 3' }] });
      const result = await fetchReadingLevels('c1');
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/reading-levels', {
        params: { classId: 'c1' },
      });
      expect(result[0].reading_level).toBe('Level 3');
    });

    it('should fetch without classId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchReadingLevels();
      expect(mockGet).toHaveBeenCalledWith('/institution/primary/reading-levels', {
        params: undefined,
      });
    });
  });

  describe('recordReadingAssessment', () => {
    it('should record reading assessment', async () => {
      const input = {
        student_id: 's1',
        assessment_date: '2026-04-01',
        reading_level: 'Level 4',
        fluency_wpm: 85,
        accuracy_percent: 92,
        assessor_id: 'teacher1',
      };
      mockPost.mockResolvedValue({ data: { id: 'rl1', ...input } });
      const result = await recordReadingAssessment(input);
      // assessor_id is derived server-side and stripped from the body so the
      // backend whitelist (forbidNonWhitelisted) accepts the request.
      const { assessor_id: _assessor_id, ...body } = input;
      expect(mockPost).toHaveBeenCalledWith('/institution/primary/reading-levels', body);
      expect(result.fluency_wpm).toBe(85);
    });
  });

  describe('fetchStudentPrefects (no backend route — degrades to empty)', () => {
    it('returns an empty roster without firing a request, with tenant + academic year', async () => {
      const result = await fetchStudentPrefects('tenant-1', 'ay1');
      expect(result).toEqual([]);
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('returns an empty roster with no args', async () => {
      const result = await fetchStudentPrefects();
      expect(result).toEqual([]);
      expect(mockGet).not.toHaveBeenCalled();
    });
  });
});
