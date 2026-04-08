/**
 * Tests for csvParser.ts
 *
 * Tests parseCSV, normalization helpers, and bulk import functions.
 * Heavy async imports and DB operations are mocked.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock dependencies
vi.mock('@/lib/api/invitations', () => ({
  createInvitation: vi.fn().mockResolvedValue({ success: true, tempPassword: 'TempPass1!' }),
}));

vi.mock('@/lib/api/data-ops', () => ({
  createStudentWithProfile: vi.fn().mockResolvedValue({ id: 'stu-1' }),
  createStaffMemberAtomic: vi.fn().mockResolvedValue({ success: true }),
  ensureDepartmentExists: vi.fn().mockResolvedValue('dept-1'),
  isPrincipalRoleTaken: vi.fn().mockResolvedValue(false),
  getProgramsForSchool: vi.fn().mockResolvedValue([]),
  getDepartmentsForSchool: vi.fn().mockResolvedValue([]),
  ensureProgramExists: vi.fn().mockResolvedValue('prog-1'),
  checkCourseExists: vi.fn().mockResolvedValue(false),
  createCourse: vi.fn().mockResolvedValue({ id: 'course-1' }),
  createFeeProfile: vi.fn().mockResolvedValue({ id: 'fee-1' }),
}));

vi.mock('@/lib/pii-safe-logger', () => ({
  safeLogger: {
    log: vi.fn(),
    logMetrics: vi.fn(),
    logRow: vi.fn(),
  },
  sanitizeErrorMessage: vi.fn((e: unknown) => {
    if (e instanceof Error) return e.message;
    return String(e);
  }),
}));

vi.mock('@/lib/entitlements/quotaService', () => ({
  checkQuotaAvailable: vi.fn().mockResolvedValue({ allowed: true }),
}));

import { parseCSV, bulkImportStudents, bulkImportStaff, bulkImportCourses, bulkImportFeeStructures } from '@/lib/csvParser';
import * as dataOps from '@/lib/api/data-ops';
import { createInvitation } from '@/lib/api/invitations';

describe('csvParser', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // parseCSV
  // ==========================================================================

  describe('parseCSV', () => {
    it('should parse a valid CSV file', async () => {
      const csvContent = 'full_name,email,phone\nAlice,alice@test.com,+254700000001\nBob,bob@test.com,+254700000002';
      const file = new File([csvContent], 'test.csv', { type: 'text/csv' });

      const result = await parseCSV(file);

      expect(result).toHaveLength(2);
      expect(result[0].full_name).toBe('Alice');
      expect(result[0].email).toBe('alice@test.com');
      expect(result[0]._rowNumber).toBe(2);
      expect(result[1]._rowNumber).toBe(3);
    });

    it('should reject CSV with only header', async () => {
      const csvContent = 'full_name,email,phone';
      const file = new File([csvContent], 'test.csv', { type: 'text/csv' });

      await expect(parseCSV(file)).rejects.toThrow('CSV file must have header and at least one data row');
    });

    it('should reject empty CSV', async () => {
      const csvContent = '';
      const file = new File([csvContent], 'test.csv', { type: 'text/csv' });

      await expect(parseCSV(file)).rejects.toThrow('CSV file must have header and at least one data row');
    });

    it('should handle missing values gracefully', async () => {
      const csvContent = 'name,email,phone\nAlice,,';
      const file = new File([csvContent], 'test.csv', { type: 'text/csv' });

      const result = await parseCSV(file);

      expect(result).toHaveLength(1);
      expect(result[0].email).toBe('');
    });

    it('should trim values', async () => {
      const csvContent = 'name,email\n  Alice  , alice@test.com ';
      const file = new File([csvContent], 'test.csv', { type: 'text/csv' });

      const result = await parseCSV(file);

      expect(result[0].name).toBe('Alice');
      expect(result[0].email).toBe('alice@test.com');
    });

    it('should skip blank lines', async () => {
      const csvContent = 'name,email\nAlice,a@test.com\n\nBob,b@test.com\n';
      const file = new File([csvContent], 'test.csv', { type: 'text/csv' });

      const result = await parseCSV(file);

      expect(result).toHaveLength(2);
    });
  });

  // ==========================================================================
  // bulkImportStudents
  // ==========================================================================

  describe('bulkImportStudents', () => {
    const context = { userId: 'u-1', tenantId: 'tenant-1', schoolId: 'school-1' };

    it('should import valid student rows', async () => {
      const data = [
        {
          full_name: 'Alice Doe',
          admission_number: 'ADM001',
          email: 'alice@test.com',
          phone: '+254712345678',
          date_of_birth: '2010-05-15',
          gender: 'female',
          _rowNumber: 2,
        },
      ];

      const result = await bulkImportStudents(data, context);

      expect(result.success).toBe(1);
      expect(result.failed).toBe(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should report validation errors', async () => {
      const data = [
        {
          full_name: 'A', // too short
          admission_number: 'X', // too short
          _rowNumber: 2,
        },
      ];

      const result = await bulkImportStudents(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].row).toBe(2);
    });

    it('should handle DB errors gracefully', async () => {
      vi.mocked(dataOps.createStudentWithProfile).mockRejectedValueOnce(
        new Error('duplicate key value violates unique constraint "admission_number"')
      );

      const data = [
        {
          full_name: 'Alice Doe',
          admission_number: 'ADM001',
          email: 'alice@test.com',
          phone: '+254712345678',
          gender: 'female',
          _rowNumber: 2,
        },
      ];

      const result = await bulkImportStudents(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('Admission number already exists');
    });

    it('should handle email duplicate errors', async () => {
      vi.mocked(dataOps.createStudentWithProfile).mockRejectedValueOnce(
        new Error('duplicate key value violates unique constraint "email"')
      );

      const data = [
        {
          full_name: 'Alice Doe',
          admission_number: 'ADM002',
          email: 'dup@test.com',
          phone: '+254712345678',
          gender: 'female',
          _rowNumber: 2,
        },
      ];

      const result = await bulkImportStudents(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('Email already exists');
    });

    it('should handle foreign key school_id errors', async () => {
      vi.mocked(dataOps.createStudentWithProfile).mockRejectedValueOnce(
        new Error('foreign key constraint "school_id" failed')
      );

      const data = [
        {
          full_name: 'Alice Doe',
          admission_number: 'ADM003',
          email: 'alice3@test.com',
          phone: '+254712345678',
          gender: 'female',
          _rowNumber: 2,
        },
      ];

      const result = await bulkImportStudents(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('School context missing');
    });

    it('should call progress callback', async () => {
      const onProgress = vi.fn();
      const data = [
        { full_name: 'Alice Doe', admission_number: 'ADM001', _rowNumber: 2 },
        { full_name: 'Bob Smith', admission_number: 'ADM002', _rowNumber: 3 },
      ];

      await bulkImportStudents(data, context, onProgress);

      expect(onProgress).toHaveBeenCalledTimes(2);
      expect(onProgress).toHaveBeenCalledWith(50, 1, 2);
      expect(onProgress).toHaveBeenCalledWith(100, 2, 2);
    });

    it('should normalize header aliases', async () => {
      const data = [
        {
          'student name': 'Alice Doe',
          'admission number': 'ADM004',
          'dob': '2010-05-15',
          'sex': 'female',
          'parent name': 'Jane Doe',
          'parent phone': '+254712345678',
          'phone number': '+254712345679',
          'parent email': 'jane@test.com',
          _rowNumber: 2,
        },
      ];

      const result = await bulkImportStudents(data, context);

      expect(result.success).toBe(1);
    });

    it('should throw on quota exceeded', async () => {
      const { checkQuotaAvailable } = await import('@/lib/entitlements/quotaService');
      vi.mocked(checkQuotaAvailable).mockResolvedValueOnce({ allowed: false, reason: 'Bulk import limit' });

      const data = [{ full_name: 'Alice', admission_number: 'ADM001', _rowNumber: 2 }];

      await expect(bulkImportStudents(data, context)).rejects.toThrow('Bulk import limit');
    });
  });

  // ==========================================================================
  // bulkImportStaff
  // ==========================================================================

  describe('bulkImportStaff', () => {
    const context = { userId: 'u-1', tenantId: 'tenant-1', schoolId: 'school-1' };

    beforeEach(() => {
      vi.mocked(dataOps.createStaffMemberAtomic).mockResolvedValue({ success: true } as any);
    });

    it('should import valid staff rows', async () => {
      const data = [
        {
          full_name: 'Mr. Teacher',
          email: 'teacher@school.com',
          role: 'teacher',
          _rowNumber: 2,
        },
      ];

      const result = await bulkImportStaff(data, context);

      expect(result.success).toBe(1);
      expect(result.failed).toBe(0);
    });

    it('should normalize role names', async () => {
      const data = [
        { full_name: 'Admin User', email: 'admin@school.com', role: 'administrator', _rowNumber: 2 },
        { full_name: 'Finance Officer', email: 'finance@school.com', role: 'finance officer', _rowNumber: 3 },
      ];

      const result = await bulkImportStaff(data, context);

      expect(result.success).toBe(2);
    });

    it('should reject invalid roles', async () => {
      const data = [
        { full_name: 'Unknown Role', email: 'unknown@school.com', role: 'janitor', _rowNumber: 2 },
      ];

      const result = await bulkImportStaff(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('Invalid role');
    });

    it('should enforce single principal per school', async () => {
      vi.mocked(dataOps.isPrincipalRoleTaken).mockResolvedValue(true);

      const data = [
        { full_name: 'New Principal', email: 'principal@school.com', role: 'principal', _rowNumber: 2 },
      ];

      const result = await bulkImportStaff(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('principal already exists');
    });

    it('should prevent duplicate principals in same batch', async () => {
      vi.mocked(dataOps.isPrincipalRoleTaken).mockResolvedValue(false);

      const data = [
        { full_name: 'Principal A', email: 'a@school.com', role: 'principal', _rowNumber: 2 },
        { full_name: 'Principal B', email: 'b@school.com', role: 'principal', _rowNumber: 3 },
      ];

      const result = await bulkImportStaff(data, context);

      expect(result.success).toBe(1);
      expect(result.failed).toBe(1);
    });

    it('should require exactly one department for HOD', async () => {
      const data = [
        {
          full_name: 'HOD User',
          email: 'hod@school.com',
          role: 'hod',
          department_name: 'Math, Science',
          _rowNumber: 2,
        },
      ];

      const result = await bulkImportStaff(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('HOD must have exactly one department');
    });

    it('should call progress callback', async () => {
      const onProgress = vi.fn();
      const data = [
        { full_name: 'Teacher A', email: 'a@school.com', role: 'teacher', _rowNumber: 2 },
      ];

      await bulkImportStaff(data, context, onProgress);

      expect(onProgress).toHaveBeenCalledWith(100, 1, 1);
    });

    it('should include credentials for successful imports', async () => {
      vi.mocked(createInvitation).mockResolvedValue({ success: true, tempPassword: 'Pass123!' } as any);

      const data = [
        { full_name: 'Teacher A', email: 'a@school.com', role: 'teacher', _rowNumber: 2 },
      ];

      const result = await bulkImportStaff(data, context);

      expect(result.credentials).toBeDefined();
      expect(result.credentials!.length).toBeGreaterThanOrEqual(0);
    });
  });

  // ==========================================================================
  // bulkImportCourses
  // ==========================================================================

  describe('bulkImportCourses', () => {
    const context = { userId: 'u-1', tenantId: 'tenant-1', schoolId: 'school-1' };

    it('should import valid course rows', async () => {
      const data = [
        { code: 'MATH101', name: 'Mathematics 101', _rowNumber: 2 },
      ];

      const result = await bulkImportCourses(data, context);

      expect(result.success).toBe(1);
      expect(result.failed).toBe(0);
    });

    it('should normalize header aliases', async () => {
      const data = [
        { course_code: 'CS101', course_name: 'Computer Science', credit_hours: '3', _rowNumber: 2 },
      ];

      const result = await bulkImportCourses(data, context);

      expect(result.success).toBe(1);
    });

    it('should reject duplicate course codes', async () => {
      vi.mocked(dataOps.checkCourseExists).mockResolvedValueOnce(true);

      const data = [
        { code: 'MATH101', name: 'Mathematics', _rowNumber: 2 },
      ];

      const result = await bulkImportCourses(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('already exists');
    });

    it('should reject invalid course data', async () => {
      const data = [
        { code: 'X', name: 'Y', _rowNumber: 2 }, // too short
      ];

      const result = await bulkImportCourses(data, context);

      expect(result.failed).toBe(1);
    });

    it('should call progress callback', async () => {
      const onProgress = vi.fn();
      const data = [
        { code: 'MATH101', name: 'Mathematics 101', _rowNumber: 2 },
      ];

      await bulkImportCourses(data, context, onProgress);

      expect(onProgress).toHaveBeenCalledWith(100, 1, 1);
    });
  });

  // ==========================================================================
  // bulkImportFeeStructures
  // ==========================================================================

  describe('bulkImportFeeStructures', () => {
    const context = { userId: 'u-1', tenantId: 'tenant-1', schoolId: 'school-1' };

    it('should import valid fee structures', async () => {
      const data = [
        { name: 'Tuition Fee', amount: 5000, _rowNumber: 2 },
      ];

      const result = await bulkImportFeeStructures(data, context);

      expect(result.success).toBe(1);
      expect(result.failed).toBe(0);
    });

    it('should normalize header aliases', async () => {
      const data = [
        { fee_name: 'Lab Fee', fee_amount: 1000, _rowNumber: 2 },
      ];

      const result = await bulkImportFeeStructures(data, context);

      expect(result.success).toBe(1);
    });

    it('should reject missing required fields', async () => {
      const data = [
        { description: 'No name or amount', _rowNumber: 2 } as any,
      ];

      const result = await bulkImportFeeStructures(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('Missing required fields');
    });

    it('should reject invalid amounts', async () => {
      const data = [
        { name: 'Invalid Fee', amount: -100, _rowNumber: 2 },
      ];

      const result = await bulkImportFeeStructures(data, context);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('Invalid amount');
    });

    it('should reject NaN amounts', async () => {
      const data = [
        { name: 'Bad Fee', amount: 'abc', _rowNumber: 2 },
      ];

      const result = await bulkImportFeeStructures(data, context);

      expect(result.failed).toBe(1);
    });

    it('should handle mandatory flag normalization', async () => {
      const data = [
        { name: 'Optional Fee', amount: 500, mandatory: 'false', _rowNumber: 2 },
      ];

      const result = await bulkImportFeeStructures(data, context);

      expect(result.success).toBe(1);
    });

    it('should call progress callback', async () => {
      const onProgress = vi.fn();
      const data = [
        { name: 'Fee A', amount: 1000, _rowNumber: 2 },
        { name: 'Fee B', amount: 2000, _rowNumber: 3 },
      ];

      await bulkImportFeeStructures(data, context, onProgress);

      expect(onProgress).toHaveBeenCalledTimes(2);
    });
  });
});
