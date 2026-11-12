/**
 * Tests for csvParser.ts — bulk import functions
 *
 * Covers bulkImportStudents, bulkImportStaff, bulkImportCourses,
 * bulkImportFeeStructures, parseCSV, and normalization functions.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/data-ops', () => ({
  createStudentWithProfile: vi.fn().mockResolvedValue({ id: 'new-student' }),
  createStaffMemberAtomic: vi.fn().mockResolvedValue({ success: true }),
  ensureDepartmentExists: vi.fn().mockResolvedValue('dept-1'),
  findDepartmentByName: vi.fn().mockResolvedValue({ id: 'dept-1', name: 'Math' }),
  getProgramsForSchool: vi.fn().mockResolvedValue([]),
  getDepartmentsForSchool: vi.fn().mockResolvedValue([]),
  ensureProgramExists: vi.fn().mockResolvedValue('prog-1'),
  checkCourseExists: vi.fn().mockResolvedValue(false),
  createCourse: vi.fn().mockResolvedValue({ id: 'course-1' }),
  createFeeProfile: vi.fn().mockResolvedValue({ id: 'fee-1' }),
}));

vi.mock('@/lib/entitlements/quotaService', () => ({
  checkQuotaAvailable: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock('@/lib/pii-safe-logger', () => ({
  safeLogger: {
    log: vi.fn(),
    logMetrics: vi.fn(),
    logRow: vi.fn(),
  },
  sanitizeErrorMessage: vi.fn((err: unknown) =>
    err instanceof Error ? err.message : String(err)
  ),
}));

import {
  bulkImportStudents,
  bulkImportStaff,
  bulkImportCourses,
  bulkImportFeeStructures,
  studentCSVSchema,
  type ImportContext,
} from '@/lib/csvParser';

import * as dataOps from '@/lib/api/data-ops';
import { checkQuotaAvailable } from '@/lib/entitlements/quotaService';

const context: ImportContext & { tenantDay: string } = {
  userId: 'user-1',
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  tenantDay: '2031-07-09',
};

describe('bulkImportStudents', () => {
  beforeEach(() => vi.clearAllMocks());

  it('leaves a missing admission day for the tenant-aware import boundary', () => {
    const parsed = studentCSVSchema.parse({ full_name: 'Jane Doe', admission_number: 'ADM-100' });
    expect(parsed.admission_date).toBeNull();
  });

  it('imports the academic student record without creating an unlinked auth invitation', async () => {
    const data = [
      {
        full_name: 'John Doe',
        admission_number: 'ADM001',
        email: 'john@test.com',
        phone: '+254700000001',
        gender: 'male',
        _rowNumber: 2,
      },
    ];

    const result = await bulkImportStudents(data, context);
    expect(result.success).toBe(1);
    expect(result.failed).toBe(0);
    expect(dataOps.createStudentWithProfile).toHaveBeenCalledTimes(1);
    expect(dataOps.createStudentWithProfile).toHaveBeenCalledWith(
      expect.objectContaining({ p_admission_date: '2031-07-09' }),
    );
  });

  it('imports a phone-only student without creating an unredeemable invitation', async () => {
    const data = [
      {
        full_name: 'Phone Only Student',
        admission_number: 'ADM002',
        phone: '+254700000002',
        gender: 'male',
        _rowNumber: 2,
      },
    ];

    const result = await bulkImportStudents(data, context);

    expect(result.success).toBe(1);
    expect(result.failed).toBe(0);
  });

  it('reports progress callback', async () => {
    const data = [
      { full_name: 'A Student', admission_number: 'ADM001', _rowNumber: 2 },
      { full_name: 'B Student', admission_number: 'ADM002', _rowNumber: 3 },
    ];

    const onProgress = vi.fn();
    await bulkImportStudents(data, context, onProgress);
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onProgress).toHaveBeenCalledWith(50, 1, 2);
    expect(onProgress).toHaveBeenCalledWith(100, 2, 2);
  });

  it('handles validation errors gracefully', async () => {
    const data = [
      { full_name: 'A', admission_number: 'A1', _rowNumber: 2 }, // name too short = 2 chars, adm too short
    ];

    const result = await bulkImportStudents(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(2);
    expect(result.errors[0].error).toContain('full_name: Name must be at least 2 characters');
    expect(dataOps.createStudentWithProfile).not.toHaveBeenCalled();
  });

  it('handles quota rejection', async () => {
    vi.mocked(checkQuotaAvailable).mockResolvedValueOnce({ allowed: false, unlimited: false, reason: 'Quota exceeded' });

    const data = [{ full_name: 'Test Student', admission_number: 'ADM001', _rowNumber: 2 }];

    await expect(bulkImportStudents(data, context)).rejects.toThrow('Quota exceeded');
  });

  it('handles student quota rejection', async () => {
    vi.mocked(checkQuotaAvailable)
      .mockResolvedValueOnce({ allowed: true, unlimited: false }) // bulk_imports passes
      .mockResolvedValueOnce({ allowed: false, unlimited: false, reason: 'Student limit reached' }); // max_students fails

    const data = [{ full_name: 'Test Student', admission_number: 'ADM001', _rowNumber: 2 }];

    await expect(bulkImportStudents(data, context)).rejects.toThrow('Student limit reached');
  });

  it('handles DB errors and records them in errors array', async () => {
    vi.mocked(dataOps.createStudentWithProfile).mockRejectedValueOnce(
      new Error('Database connection failed')
    );

    const data = [{
      full_name: 'Test Student',
      admission_number: 'ADM001',
      email: 'test@example.com',
      phone: '+254700000001',
      gender: 'male',
      _rowNumber: 2,
    }];

    const result = await bulkImportStudents(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(2);
  });
});

describe('bulkImportStaff', () => {
  beforeEach(() => vi.clearAllMocks());

  it('imports valid staff successfully', async () => {
    const data = [
      {
        full_name: 'Teacher One',
        email: 'teacher@test.com',
        role: 'teacher',
        hire_date: '2025-01-15',
        _rowNumber: 2,
      },
    ];

    const result = await bulkImportStaff(data, context);
    expect(result.success).toBe(1);
    expect(result.failed).toBe(0);
    expect(dataOps.createStaffMemberAtomic).toHaveBeenCalledTimes(1);
  });

  it('rejects staff without email before DB or invitation creation', async () => {
    const data = [
      {
        full_name: 'Phone Only Teacher',
        email: '',
        phone: '+254700000003',
        role: 'teacher',
        _rowNumber: 2,
      },
    ];

    const result = await bulkImportStaff(data, context);

    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('valid email is required');
    expect(dataOps.createStaffMemberAtomic).not.toHaveBeenCalled();
  });

  it('normalizes role names', async () => {
    const data = [
      { full_name: 'Admin User', email: 'admin@test.com', role: 'administrator', hire_date: '2025-01-15', _rowNumber: 2 },
    ];

    const result = await bulkImportStaff(data, context);
    expect(result.success).toBe(1);
    expect(dataOps.createStaffMemberAtomic).toHaveBeenCalledWith(
      expect.objectContaining({ p_role: 'admin' })
    );
  });

  it('rejects invalid roles', async () => {
    const data = [
      { full_name: 'Invalid Role', email: 'bad@test.com', role: 'janitor', hire_date: '2025-01-15', _rowNumber: 2 },
    ];

    const result = await bulkImportStaff(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('Invalid staff role');
  });

  it('handles HOD with multiple departments', async () => {
    const data = [
      { full_name: 'HOD User', email: 'hod@test.com', role: 'hod', department_name: 'Math, Science', hire_date: '2025-01-15', _rowNumber: 2 },
    ];

    const result = await bulkImportStaff(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('exactly one department');
  });

  it('preflights invalid rows before any department lookup or staff write', async () => {
    const data = [
      {
        full_name: 'Invalid Teacher',
        email: 'not-an-email',
        role: 'teacher',
        department_name: 'New Department',
        hire_date: '2025-01-15',
        _rowNumber: 2,
      },
    ];

    const result = await bulkImportStaff(data, context);

    expect(result.failed).toBe(1);
    expect(dataOps.findDepartmentByName).not.toHaveBeenCalled();
    expect(dataOps.ensureDepartmentExists).not.toHaveBeenCalled();
    expect(dataOps.createStaffMemberAtomic).not.toHaveBeenCalled();
  });

  it('rejects an impossible hire date instead of replacing it with today', async () => {
    const result = await bulkImportStaff(
      [
        {
          full_name: 'Time Traveller',
          email: 'time@test.com',
          role: 'teacher',
          hire_date: '2025-02-31',
          _rowNumber: 2,
        },
      ],
      context,
    );

    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('Hire date must be valid');
    expect(dataOps.createStaffMemberAtomic).not.toHaveBeenCalled();
  });

  it('fails the whole preflight when an existing department cannot be resolved', async () => {
    vi.mocked(dataOps.findDepartmentByName).mockResolvedValueOnce(null);
    const data = [
      {
        full_name: 'Department Teacher',
        email: 'teacher.department@test.com',
        role: 'teacher',
        department_name: 'Missing Department',
        hire_date: '2025-01-15',
        _rowNumber: 2,
      },
      {
        full_name: 'Otherwise Valid',
        email: 'valid@test.com',
        role: 'teacher',
        hire_date: '2025-01-15',
        _rowNumber: 3,
      },
    ];

    const result = await bulkImportStaff(data, context);

    expect(result.failed).toBe(1);
    expect(result.success).toBe(0);
    expect(result.errors[0].error).toContain('Department not found');
    expect(dataOps.createStaffMemberAtomic).not.toHaveBeenCalled();
  });

  it('does not create an incompatible second invitation after POST /staff', async () => {
    const data = [
      { full_name: 'Staff Member', email: 'staff@test.com', role: 'teacher', hire_date: '2025-01-15', _rowNumber: 2 },
    ];

    const result = await bulkImportStaff(data, context);
    expect(result).not.toHaveProperty('invitations');
    expect(result).not.toHaveProperty('credentials');
  });
});

describe('bulkImportCourses', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reports the invalid course field and row without writing any course', async () => {
    const result = await bulkImportCourses([{ code: 'X', name: 'Valid Course', _rowNumber: 9 }], context);
    expect(result.success).toBe(0);
    expect(result.failed).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(9);
    expect(result.errors[0].error).toContain('code: Course code must be at least 2 characters');
    expect(dataOps.createCourse).not.toHaveBeenCalled();
    expect(dataOps.ensureProgramExists).not.toHaveBeenCalled();
  });

  it('imports valid courses', async () => {
    const data = [
      { code: 'MAT101', name: 'Calculus I', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.success).toBe(1);
    expect(dataOps.createCourse).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'MAT101', name: 'Calculus I' })
    );
  });

  it('uppercases course codes', async () => {
    const data = [
      { code: 'eng101', name: 'English Literature', _rowNumber: 2 },
    ];

    await bulkImportCourses(data, context);
    expect(dataOps.createCourse).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'ENG101' })
    );
  });

  it('rejects duplicate course codes', async () => {
    vi.mocked(dataOps.checkCourseExists).mockResolvedValueOnce(true);

    const data = [
      { code: 'MAT101', name: 'Math Duplicate', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('already exists');
  });

  it('normalizes course headers', async () => {
    const data = [
      { course_code: 'PHY101', course_name: 'Physics I', _rowNumber: 2 },
    ];

    const result = await bulkImportCourses(data, context);
    expect(result.success).toBe(1);
  });

  it('creates programs and departments when referenced', async () => {
    const data = [
      { code: 'CS101', name: 'Intro CS', program: 'Computer Science', department: 'Engineering', _rowNumber: 2 },
    ];

    await bulkImportCourses(data, context);
    expect(dataOps.ensureProgramExists).toHaveBeenCalledWith('school-1', 'Computer Science');
    expect(dataOps.ensureDepartmentExists).toHaveBeenCalledWith('school-1', 'Engineering');
  });
});

describe('bulkImportFeeStructures', () => {
  beforeEach(() => vi.clearAllMocks());

  it('imports valid fee structures', async () => {
    const data = [
      { name: 'Tuition Fee', amount: 5000, _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.success).toBe(1);
    // CreateFeeProfileDto.amount is @IsExactMoney: the CSV cell reaches the
    // request body as an exact decimal STRING, never a JS number.
    expect(dataOps.createFeeProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        name: 'Tuition Fee',
        amount: '5000.00',
        is_mandatory: true,
      })
    );
    const { amount } = (dataOps.createFeeProfile as unknown as {
      mock: { calls: Array<[{ amount: unknown }]> };
    }).mock.calls[0][0];
    expect(typeof amount).toBe('string');
  });

  it('carries a fractional cell exactly and fails a row it cannot represent', async () => {
    const ok = await bulkImportFeeStructures(
      [{ name: 'Lab Fee', amount: '1234.5', _rowNumber: 2 }],
      context
    );
    expect(ok.success).toBe(1);
    expect(dataOps.createFeeProfile).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '1234.50' })
    );

    const bad = await bulkImportFeeStructures(
      [{ name: 'Odd Fee', amount: '10.005', _rowNumber: 3 }],
      context
    );
    expect(bad.failed).toBe(1);
    expect(bad.errors[0].error).toContain('Invalid amount');
  });

  it('rejects missing required fields', async () => {
    const data = [
      { name: '', amount: 0, _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('Missing required fields');
  });

  it('rejects invalid amount', async () => {
    const data = [
      { name: 'Bad Fee', amount: -100, _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.failed).toBe(1);
    expect(result.errors[0].error).toContain('Invalid amount');
  });

  it('normalizes fee structure headers', async () => {
    const data = [
      { fee_name: 'Boarding Fee', fee_amount: 3000, mandatory: 'yes', _rowNumber: 2 },
    ];

    const result = await bulkImportFeeStructures(data, context);
    expect(result.success).toBe(1);
    expect(dataOps.createFeeProfile).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Boarding Fee', amount: '3000.00', is_mandatory: true })
    );
  });

  it('reports progress', async () => {
    const data = [
      { name: 'Fee A', amount: 100, _rowNumber: 2 },
      { name: 'Fee B', amount: 200, _rowNumber: 3 },
    ];

    const onProgress = vi.fn();
    await bulkImportFeeStructures(data, context, onProgress);
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onProgress).toHaveBeenCalledWith(50, 1, 2);
    expect(onProgress).toHaveBeenCalledWith(100, 2, 2);
  });
});
