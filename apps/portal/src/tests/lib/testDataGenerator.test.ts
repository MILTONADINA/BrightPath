/**
 * Tests for testDataGenerator.ts
 *
 * Tests generateTestStudent, createTestStudents, createTestAssessment,
 * generateTestGrades, generateTestInvoices, cleanupTestData,
 * validatePhone, validateEmail, validateAdmissionNumber.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

const mockPost = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'u1' } },
      }),
    },
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  generateTestStudent,
  createTestStudents,
  createTestAssessment,
  generateTestGrades,
  generateTestInvoices,
  cleanupTestData,
  validatePhone,
  validateEmail,
  validateAdmissionNumber,
} from '@/lib/testDataGenerator';

describe('testDataGenerator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== generateTestStudent ==========
  describe('generateTestStudent', () => {
    it('returns a student object with all required fields', () => {
      const student = generateTestStudent(0);
      expect(student.full_name).toBeDefined();
      expect(student.email).toContain('@testschool.com');
      expect(student.phone).toMatch(/^\+2547\d{8}$/);
      expect(student.date_of_birth).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(['Male', 'Female']).toContain(student.gender);
      expect(student.admission_number).toMatch(/^STU\d{8}$/);
      expect(student.guardian_name).toBeDefined();
      expect(student.guardian_phone).toMatch(/^\+2547\d{8}$/);
      expect(student.guardian_email).toContain('@parent.com');
      expect(student.guardian_relationship).toBeDefined();
    });

    it('generates different admission numbers for different indices', () => {
      const s1 = generateTestStudent(0);
      const s2 = generateTestStudent(1);
      expect(s1.admission_number).not.toBe(s2.admission_number);
    });

    it('admission number includes current year', () => {
      const student = generateTestStudent(5);
      const year = new Date().getFullYear().toString();
      expect(student.admission_number).toContain(year);
    });
  });

  // ========== createTestStudents ==========
  describe('createTestStudents', () => {
    it('creates students successfully', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await createTestStudents(3);
      expect(result.success).toHaveLength(3);
      expect(result.failed).toHaveLength(0);
      expect(mockPost).toHaveBeenCalledTimes(3);
    });

    it('tracks failed students', async () => {
      mockPost
        .mockResolvedValueOnce({ data: {} })
        .mockRejectedValueOnce(new Error('Duplicate'))
        .mockResolvedValueOnce({ data: {} });
      const result = await createTestStudents(3);
      expect(result.success).toHaveLength(2);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].index).toBe(1);
      expect(result.failed[0].error).toBe('Duplicate');
    });

    it('calls onProgress callback', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const progress = vi.fn();
      await createTestStudents(2, progress);
      expect(progress).toHaveBeenCalledWith(1, 2);
      expect(progress).toHaveBeenCalledWith(2, 2);
    });

    it('handles non-Error thrown values in failures', async () => {
      mockPost.mockRejectedValueOnce('string error');
      const result = await createTestStudents(1);
      expect(result.failed[0].error).toBe('Unknown error');
    });
  });

  // ========== createTestAssessment ==========
  describe('createTestAssessment', () => {
    it('creates assessment via backend', async () => {
      mockPost.mockResolvedValueOnce({ data: { id: 'a1' } });
      const result = await createTestAssessment('Midterm', 'c1', 'cl1', 't1', 100);
      expect(result).toEqual({ id: 'a1' });
      expect(mockPost).toHaveBeenCalledWith('/academic/assessments', expect.objectContaining({
        name: 'Midterm',
        course_id: 'c1',
        class_id: 'cl1',
        term_id: 't1',
        total_marks: 100,
        passing_marks: 50,
      }));
    });

    it('throws when data is null', async () => {
      mockPost.mockResolvedValueOnce({ data: null });
      await expect(createTestAssessment('Test', 'c1', 'cl1', 't1')).rejects.toThrow(
        'Failed to create assessment'
      );
    });
  });

  // ========== generateTestGrades ==========
  describe('generateTestGrades', () => {
    it('generates grades for all students', async () => {
      mockPost.mockResolvedValueOnce({ data: {} });
      const count = await generateTestGrades('a1', ['s1', 's2', 's3']);
      expect(count).toBe(3);
      expect(mockPost).toHaveBeenCalledWith('/academic/grades/bulk', {
        grades: expect.arrayContaining([
          expect.objectContaining({
            assessment_id: 'a1',
            student_id: 's1',
          }),
        ]),
      });
    });

    it('scores are within total marks', async () => {
      mockPost.mockResolvedValueOnce({ data: {} });
      // Mock Math.random to test distribution
      await generateTestGrades('a1', ['s1'], 50);
      const grades = mockPost.mock.calls[0][1].grades;
      expect(grades[0].score).toBeLessThanOrEqual(50);
    });
  });

  // ========== generateTestInvoices ==========
  describe('generateTestInvoices', () => {
    it('creates invoices for each student', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const result = await generateTestInvoices(['s1', 's2'], 't1', ['fp1']);
      expect(result.success).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('tracks failures', async () => {
      mockPost
        .mockResolvedValueOnce({ data: {} })
        .mockRejectedValueOnce(new Error('fail'));
      const result = await generateTestInvoices(['s1', 's2'], 't1', ['fp1']);
      expect(result.success).toBe(1);
      expect(result.failed).toBe(1);
    });
  });

  // ========== cleanupTestData ==========
  describe('cleanupTestData', () => {
    it('throws with wrong confirmation text', async () => {
      await expect(cleanupTestData('wrong')).rejects.toThrow('Invalid confirmation text');
    });

    it('calls delete with correct confirmation', async () => {
      mockDelete.mockResolvedValueOnce({});
      const result = await cleanupTestData('DELETE ALL TEST DATA');
      expect(result).toEqual({ success: true, message: 'Test data cleaned up successfully' });
      expect(mockDelete).toHaveBeenCalledWith('/admin/test-data/cleanup', {
        data: { confirmationText: 'DELETE ALL TEST DATA' },
      });
    });
  });

  // ========== validatePhone ==========
  describe('validatePhone', () => {
    it('accepts valid Kenya phone numbers', () => {
      expect(validatePhone('+254712345678')).toBe(true);
      expect(validatePhone('+254 712 345 678')).toBe(true);
      expect(validatePhone('+254-712-345-678')).toBe(true);
    });

    it('accepts numbers starting with 1', () => {
      expect(validatePhone('+254112345678')).toBe(true);
    });

    it('rejects invalid phone numbers', () => {
      expect(validatePhone('+254812345678')).toBe(false); // starts with 8
      expect(validatePhone('0712345678')).toBe(false); // no +254
      expect(validatePhone('+25471234567')).toBe(false); // too short
    });

    it('rejects malicious input', () => {
      expect(validatePhone('<script>alert(1)</script>')).toBe(false);
      expect(validatePhone("'; DROP TABLE users;--")).toBe(false);
      expect(validatePhone('UNION SELECT *')).toBe(false);
    });
  });

  // ========== validateEmail ==========
  describe('validateEmail', () => {
    it('accepts valid emails', () => {
      expect(validateEmail('user@example.com')).toBe(true);
      expect(validateEmail('first.last@domain.co.ke')).toBe(true);
    });

    it('rejects invalid emails', () => {
      expect(validateEmail('invalid')).toBe(false);
      expect(validateEmail('@domain.com')).toBe(false);
      expect(validateEmail('user@')).toBe(false);
      expect(validateEmail('')).toBe(false);
    });
  });

  // ========== validateAdmissionNumber ==========
  describe('validateAdmissionNumber', () => {
    it('accepts valid admission numbers', () => {
      expect(validateAdmissionNumber('STU20240001')).toBe(true);
      expect(validateAdmissionNumber('STU20250099')).toBe(true);
    });

    it('rejects invalid formats', () => {
      expect(validateAdmissionNumber('STU2024001')).toBe(false); // 7 digits
      expect(validateAdmissionNumber('ABC20240001')).toBe(false); // wrong prefix
      expect(validateAdmissionNumber('stu20240001')).toBe(false); // lowercase
      expect(validateAdmissionNumber('')).toBe(false);
    });
  });
});
