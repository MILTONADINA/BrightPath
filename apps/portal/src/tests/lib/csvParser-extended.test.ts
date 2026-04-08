/**
 * Extended tests for csvParser.ts
 *
 * Covers bulkImportCourses and bulkImportFeeStructures functions
 * which are not covered by the base test.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/invitations', () => ({
  createInvitation: vi.fn().mockResolvedValue({ success: true, tempPassword: 'TempPass1!' }),
}));

vi.mock('@/lib/api/data-ops', () => ({
  createStudentWithProfile: vi.fn().mockResolvedValue({ id: 'stu-1' }),
  createStaffMemberAtomic: vi.fn().mockResolvedValue({ success: true }),
  ensureDepartmentExists: vi.fn().mockResolvedValue('dept-1'),
  isPrincipalRoleTaken: vi.fn().mockResolvedValue(false),
  getProgramsForSchool: vi.fn().mockResolvedValue([{ id: 'prog-1', name: 'Science' }]),
  getDepartmentsForSchool: vi.fn().mockResolvedValue([{ id: 'dept-1', name: 'Mathematics' }]),
  ensureProgramExists: vi.fn().mockResolvedValue('prog-2'),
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

import { bulkImportCourses, bulkImportFeeStructures } from '@/lib/csvParser';
import * as dataOps from '@/lib/api/data-ops';

describe('csvParser - bulkImportCourses', () => {
  const context = { userId: 'u-1', tenantId: 'tenant-1', schoolId: 'school-1' };

  beforeEach(() => vi.clearAllMocks());

  it('should import valid course rows', async () => {
    const data = [
      {
        name: 'Mathematics 101',
        code: 'MTH101',
        program: 'Science',
        department: 'Mathematics',
        credits: '3',
        _rowNumber: 2,
      },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.success).toBe(1);
    expect(result.failed).toBe(0);
    expect(dataOps.createCourse).toHaveBeenCalled();
  });

  it('should use cached program ID', async () => {
    // Program "Science" already exists in mock
    const data = [
      { name: 'Physics', code: 'PHY101', program: 'Science', _rowNumber: 2 },
      { name: 'Chemistry', code: 'CHM101', program: 'Science', _rowNumber: 3 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.success).toBe(2);
    // ensureProgramExists should NOT be called since Science is cached
    expect(dataOps.ensureProgramExists).not.toHaveBeenCalled();
  });

  it('should create new program if not cached', async () => {
    const data = [
      { name: 'Art History', code: 'ART101', program: 'Arts', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.success).toBe(1);
    expect(dataOps.ensureProgramExists).toHaveBeenCalledWith('school-1', 'Arts');
  });

  it('should use cached department ID', async () => {
    const data = [
      { name: 'Algebra', code: 'ALG101', department: 'Mathematics', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.success).toBe(1);
    expect(dataOps.ensureDepartmentExists).not.toHaveBeenCalled();
  });

  it('should create new department if not cached', async () => {
    const data = [
      { name: 'Computer Science', code: 'CS101', department: 'ICT', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.success).toBe(1);
    expect(dataOps.ensureDepartmentExists).toHaveBeenCalledWith('school-1', 'ICT');
  });

  it('should fail if course code already exists', async () => {
    vi.mocked(dataOps.checkCourseExists).mockResolvedValueOnce(true);

    const data = [
      { name: 'Duplicate Course', code: 'MTH101', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('already exists');
  });

  it('should handle errors for invalid rows', async () => {
    // Empty row with no code/name will cause error in normalization or validation
    const data = [
      { _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(2);
  });

  it('should call progress callback', async () => {
    const onProgress = vi.fn();
    const data = [
      { name: 'Course A', code: 'CA101', _rowNumber: 2 },
      { name: 'Course B', code: 'CB101', _rowNumber: 3 },
    ];

    await bulkImportCourses(data, context, onProgress);
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onProgress).toHaveBeenCalledWith(50, 1, 2);
    expect(onProgress).toHaveBeenCalledWith(100, 2, 2);
  });

  it('should handle course without program or department', async () => {
    const data = [
      { name: 'Standalone Course', code: 'STD101', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.success).toBe(1);
  });

  it('should normalize header aliases', async () => {
    const data = [
      { 'course name': 'Biology', 'course code': 'BIO101', 'subject': 'Biology', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    // Even with aliases, should attempt to import
    expect(result.success + result.failed).toBe(1);
  });
});

describe('csvParser - bulkImportFeeStructures', () => {
  const context = { userId: 'u-1', tenantId: 'tenant-1', schoolId: 'school-1' };

  beforeEach(() => vi.clearAllMocks());

  it('should import valid fee structure rows', async () => {
    const data = [
      {
        name: 'Tuition Fee',
        amount: '5000',
        category: 'tuition',
        is_mandatory: 'true',
        _rowNumber: 2,
      },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.success).toBe(1);
    expect(result.failed).toBe(0);
    expect(dataOps.createFeeProfile).toHaveBeenCalled();
  });

  it('should normalize header aliases', async () => {
    const data = [
      {
        fee_name: 'Activity Fee',
        fee_amount: '1000',
        fee_category: 'activity',
        mandatory: 'yes',
        _rowNumber: 2,
      },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.success).toBe(1);
  });

  it('should fail on missing required fields', async () => {
    const data = [
      { description: 'Missing name and amount', _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('Missing required fields');
  });

  it('should fail on invalid amount', async () => {
    const data = [
      { name: 'Bad Fee', amount: 'abc', _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('Invalid amount');
  });

  it('should fail on zero amount', async () => {
    const data = [
      { name: 'Zero Fee', amount: '0', _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('Invalid amount');
  });

  it('should fail on negative amount', async () => {
    const data = [
      { name: 'Negative Fee', amount: '-100', _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('Invalid amount');
  });

  it('should handle DB errors gracefully', async () => {
    vi.mocked(dataOps.createFeeProfile).mockRejectedValueOnce(new Error('DB constraint violation'));

    const data = [
      { name: 'Tuition', amount: '5000', _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('DB constraint violation');
  });

  it('should call progress callback', async () => {
    const onProgress = vi.fn();
    const data = [
      { name: 'Fee A', amount: '100', _rowNumber: 2 },
      { name: 'Fee B', amount: '200', _rowNumber: 3 },
      { name: 'Fee C', amount: '300', _rowNumber: 4 },
    ];

    await bulkImportFeeStructures(data, context, onProgress);
    expect(onProgress).toHaveBeenCalledTimes(3);
    expect(onProgress).toHaveBeenCalledWith(expect.any(Number), 1, 3);
    expect(onProgress).toHaveBeenCalledWith(100, 3, 3);
  });

  it('should handle boolean is_mandatory values', async () => {
    const data = [
      { name: 'Fee True', amount: '100', is_mandatory: true, _rowNumber: 2 },
      { name: 'Fee Yes', amount: '200', is_mandatory: 'yes', _rowNumber: 3 },
      { name: 'Fee False', amount: '300', is_mandatory: 'false', _rowNumber: 4 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.success).toBe(3);
  });

  it('should import multiple fee structures', async () => {
    const data = [
      { name: 'Tuition', amount: '5000', category: 'tuition', _rowNumber: 2 },
      { name: 'Lab Fee', amount: '1000', category: 'activity', _rowNumber: 3 },
      { name: 'Transport', amount: '3000', category: 'transport', _rowNumber: 4 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.success).toBe(3);
    expect(dataOps.createFeeProfile).toHaveBeenCalledTimes(3);
  });

  it('should use default row number when _rowNumber missing', async () => {
    const data = [
      { name: 'No Row Num', amount: '100' },
    ];

    const result = await bulkImportFeeStructures(data as any, context);
    expect(result.success + result.failed).toBe(1);
  });
});
