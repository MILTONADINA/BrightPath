import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  getCurrentClass,
  getStudentEnrollmentHistory,
  getCurrentEnrollment,
  createEnrollment,
  transferStudent,
  markStudentRepeating,
  exitStudent,
  getClassEnrollmentHistory,
  getCurrentClassEnrollments,
} from '@/lib/enrollmentHistory';

const MOCK_ENROLLMENT = {
  id: 'enroll-1',
  student_id: 'student-1',
  class_id: 'class-1',
  tenant_id: 'tenant-1',
  enrolled_at: '2024-01-15',
  is_repeat: false,
  is_transfer: false,
  created_at: '2024-01-15T00:00:00Z',
  updated_at: '2024-01-15T00:00:00Z',
};

describe('enrollmentHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ------------------------------------------------------------------ getCurrentClass
  describe('getCurrentClass', () => {
    it('returns class_id from backend', async () => {
      mockGet.mockResolvedValue({ data: { class_id: 'class-5a' } });
      const result = await getCurrentClass('student-1');
      expect(result).toBe('class-5a');
    });

    it('calls the correct endpoint', async () => {
      mockGet.mockResolvedValue({ data: { class_id: 'class-5a' } });
      await getCurrentClass('student-abc');
      expect(mockGet).toHaveBeenCalledWith('/academic/enrollment/current-class/student-abc');
    });

    it('returns null when class_id is null', async () => {
      mockGet.mockResolvedValue({ data: { class_id: null } });
      const result = await getCurrentClass('student-1');
      expect(result).toBeNull();
    });

    it('returns null on error', async () => {
      mockGet.mockRejectedValue(new Error('network error'));
      const result = await getCurrentClass('student-1');
      expect(result).toBeNull();
    });
  });

  // ------------------------------------------------------------------ getStudentEnrollmentHistory
  describe('getStudentEnrollmentHistory', () => {
    it('returns enrollment history array', async () => {
      mockGet.mockResolvedValue({ data: [MOCK_ENROLLMENT] });
      const result = await getStudentEnrollmentHistory('student-1');
      expect(result).toEqual([MOCK_ENROLLMENT]);
    });

    it('calls the correct endpoint', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await getStudentEnrollmentHistory('student-xyz');
      expect(mockGet).toHaveBeenCalledWith('/academic/enrollment/history/student/student-xyz');
    });

    it('returns empty array when data is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getStudentEnrollmentHistory('student-1');
      expect(result).toEqual([]);
    });
  });

  // ------------------------------------------------------------------ getCurrentEnrollment
  describe('getCurrentEnrollment', () => {
    it('returns current enrollment', async () => {
      mockGet.mockResolvedValue({ data: MOCK_ENROLLMENT });
      const result = await getCurrentEnrollment('student-1');
      expect(result).toEqual(MOCK_ENROLLMENT);
    });

    it('calls the correct endpoint', async () => {
      mockGet.mockResolvedValue({ data: MOCK_ENROLLMENT });
      await getCurrentEnrollment('student-abc');
      expect(mockGet).toHaveBeenCalledWith('/academic/enrollment/current/student-abc');
    });

    it('returns null on error', async () => {
      mockGet.mockRejectedValue(new Error('not found'));
      const result = await getCurrentEnrollment('student-1');
      expect(result).toBeNull();
    });

    it('returns null when data is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getCurrentEnrollment('student-1');
      expect(result).toBeNull();
    });
  });

  // ------------------------------------------------------------------ createEnrollment
  describe('createEnrollment', () => {
    it('returns success true with enrollment data', async () => {
      mockPost.mockResolvedValue({ data: MOCK_ENROLLMENT });
      const result = await createEnrollment({
        student_id: 'student-1',
        class_id: 'class-1',
      });
      expect(result.success).toBe(true);
      expect(result.enrollment).toEqual(MOCK_ENROLLMENT);
    });

    it('posts to the correct endpoint', async () => {
      mockPost.mockResolvedValue({ data: MOCK_ENROLLMENT });
      const enrollData = { student_id: 's-1', class_id: 'c-1' };
      await createEnrollment(enrollData);
      expect(mockPost).toHaveBeenCalledWith('/academic/enrollment', enrollData);
    });

    it('returns success false with error message on failure', async () => {
      mockPost.mockRejectedValue(new Error('conflict'));
      const result = await createEnrollment({ student_id: 's-1', class_id: 'c-1' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('conflict');
    });

    it('handles optional fields: is_repeat, is_transfer, house', async () => {
      mockPost.mockResolvedValue({ data: MOCK_ENROLLMENT });
      const result = await createEnrollment({
        student_id: 's-1',
        class_id: 'c-1',
        is_repeat: true,
        is_transfer: false,
        house: 'Red',
      });
      expect(result.success).toBe(true);
    });
  });

  // ------------------------------------------------------------------ transferStudent
  describe('transferStudent', () => {
    it('returns success true on successful transfer', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await transferStudent({
        student_id: 's-1',
        from_class_id: 'class-old',
        to_class_id: 'class-new',
        exit_reason: 'Academic transfer',
      });
      expect(result.success).toBe(true);
    });

    it('posts to /academic/enrollment/transfer', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const transferData = {
        student_id: 's-1',
        from_class_id: 'class-a',
        to_class_id: 'class-b',
        exit_reason: 'Transfer',
      };
      await transferStudent(transferData);
      expect(mockPost).toHaveBeenCalledWith('/academic/enrollment/transfer', transferData);
    });

    it('returns success false with error message on failure', async () => {
      mockPost.mockRejectedValue(new Error('student not found'));
      const result = await transferStudent({
        student_id: 's-1',
        from_class_id: 'c-a',
        to_class_id: 'c-b',
        exit_reason: 'Transfer',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe('student not found');
    });
  });

  // ------------------------------------------------------------------ markStudentRepeating
  describe('markStudentRepeating', () => {
    it('returns success true on success', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await markStudentRepeating('student-1', 'class-1', 'Failed exams');
      expect(result.success).toBe(true);
    });

    it('posts to /academic/enrollment/repeat with correct body', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await markStudentRepeating('s-1', 'c-1', 'Low grades');
      expect(mockPost).toHaveBeenCalledWith('/academic/enrollment/repeat', {
        student_id: 's-1',
        class_id: 'c-1',
        exit_reason: 'Low grades',
      });
    });

    it('returns success false with error message on failure', async () => {
      mockPost.mockRejectedValue(new Error('already repeating'));
      const result = await markStudentRepeating('s-1', 'c-1', 'reason');
      expect(result.success).toBe(false);
      expect(result.error).toBe('already repeating');
    });
  });

  // ------------------------------------------------------------------ exitStudent
  describe('exitStudent', () => {
    it('returns success true on success', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await exitStudent('student-1', 'class-1', 'Graduated', '2024-11-30');
      expect(result.success).toBe(true);
    });

    it('posts to /academic/enrollment/exit with correct body', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await exitStudent('s-1', 'c-1', 'Graduated', '2024-11-30');
      expect(mockPost).toHaveBeenCalledWith('/academic/enrollment/exit', {
        student_id: 's-1',
        class_id: 'c-1',
        exit_reason: 'Graduated',
        exit_date: '2024-11-30',
      });
    });

    it('works without exitDate (undefined)', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await exitStudent('s-1', 'c-1', 'Withdrawn');
      expect(result.success).toBe(true);
    });

    it('returns success false with error on failure', async () => {
      mockPost.mockRejectedValue(new Error('not enrolled'));
      const result = await exitStudent('s-1', 'c-1', 'Exit');
      expect(result.success).toBe(false);
      expect(result.error).toBe('not enrolled');
    });
  });

  // ------------------------------------------------------------------ getClassEnrollmentHistory
  describe('getClassEnrollmentHistory', () => {
    it('returns class enrollment history', async () => {
      mockGet.mockResolvedValue({ data: [MOCK_ENROLLMENT] });
      const result = await getClassEnrollmentHistory('class-1');
      expect(result).toEqual([MOCK_ENROLLMENT]);
    });

    it('calls the correct endpoint', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await getClassEnrollmentHistory('class-xyz');
      expect(mockGet).toHaveBeenCalledWith('/academic/enrollment/history/class/class-xyz');
    });

    it('returns empty array when data is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getClassEnrollmentHistory('class-1');
      expect(result).toEqual([]);
    });
  });

  // ------------------------------------------------------------------ getCurrentClassEnrollments
  describe('getCurrentClassEnrollments', () => {
    it('returns currently enrolled students', async () => {
      mockGet.mockResolvedValue({ data: [MOCK_ENROLLMENT] });
      const result = await getCurrentClassEnrollments('class-1');
      expect(result).toEqual([MOCK_ENROLLMENT]);
    });

    it('calls the correct endpoint', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await getCurrentClassEnrollments('class-abc');
      expect(mockGet).toHaveBeenCalledWith('/academic/enrollment/current-class-enrollments/class-abc');
    });

    it('returns empty array when data is null', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await getCurrentClassEnrollments('class-1');
      expect(result).toEqual([]);
    });
  });
});
