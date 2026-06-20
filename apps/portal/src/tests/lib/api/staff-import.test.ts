/**
 * Tests for lib/api/staff-import.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  getStaffImportContext,
  getDepartmentsForImport,
  getClassesForImport,
  checkDuplicateEmail,
  checkDuplicateEmployeeNumber,
  createImportProfile,
  createImportStaffRecord,
  assignClassTeacher,
  assignHOD,
} from '@/lib/api/staff-import';

describe('api/staff-import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
  });

  // ---- User Context ----

  it('getStaffImportContext calls GET /imports/staff/context', async () => {
    const ctx = { user: { id: 'u1', email: 'admin@school.com' }, profile: { tenant_id: 't1', school_id: 'sc1' } };
    mockGet.mockResolvedValue({ data: ctx });
    const result = await getStaffImportContext();
    expect(mockGet).toHaveBeenCalledWith('/imports/staff/context');
    expect(result.user.id).toBe('u1');
    expect(result.profile.tenant_id).toBe('t1');
  });

  // ---- Reference Data ----

  it('getDepartmentsForImport calls GET /imports/staff/departments', async () => {
    const depts = [{ name: 'Mathematics' }, { name: 'Science' }];
    mockGet.mockResolvedValue({ data: depts });
    const result = await getDepartmentsForImport();
    expect(mockGet).toHaveBeenCalledWith('/imports/staff/departments');
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Mathematics');
  });

  it('getDepartmentsForImport returns empty array when no data', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getDepartmentsForImport();
    expect(result).toEqual([]);
  });

  it('getClassesForImport calls GET /imports/staff/classes', async () => {
    const classes = [{ name: 'Form 1A', program: { name: 'Secondary' } }];
    mockGet.mockResolvedValue({ data: classes });
    const result = await getClassesForImport();
    expect(mockGet).toHaveBeenCalledWith('/imports/staff/classes');
    expect(result[0].name).toBe('Form 1A');
  });

  // ---- Duplicate Checks ----

  it('checkDuplicateEmail calls GET /imports/staff/check-email with email param', async () => {
    mockGet.mockResolvedValue({ data: { id: 'u1' } });
    const result = await checkDuplicateEmail('teacher@school.com');
    expect(mockGet).toHaveBeenCalledWith('/imports/staff/check-email', {
      params: { email: 'teacher@school.com' },
    });
    expect(result?.id).toBe('u1');
  });

  it('checkDuplicateEmail returns null when no duplicate', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await checkDuplicateEmail('new@school.com');
    expect(result).toBeNull();
  });

  it('checkDuplicateEmployeeNumber calls GET /imports/staff/check-employee-number', async () => {
    mockGet.mockResolvedValue({ data: { id: 'u2' } });
    const result = await checkDuplicateEmployeeNumber('EMP001');
    expect(mockGet).toHaveBeenCalledWith('/imports/staff/check-employee-number', {
      params: { employeeNumber: 'EMP001' },
    });
    expect(result?.id).toBe('u2');
  });

  // ---- Profile Creation ----

  it('createImportProfile calls POST /imports/staff/profile with profile data', async () => {
    const profile = { id: 'p1', tenant_id: 't1', full_name: 'John Doe', email: 'john@school.com', role: 'teacher', created_at: '2026-01-01' };
    mockPost.mockResolvedValue({ data: profile });
    const result = await createImportProfile({
      id: 'p1',
      full_name: 'John Doe',
      tenant_id: 't1',
      email: 'john@school.com',
    });
    expect(mockPost).toHaveBeenCalledWith('/imports/staff/profile', expect.objectContaining({ full_name: 'John Doe' }));
    expect(result.full_name).toBe('John Doe');
  });

  // ---- Staff Record Creation ----

  it('createImportStaffRecord POSTs /imports/staff/staff-record with camelCase body (no tenant_id)', async () => {
    mockPost.mockResolvedValue({ data: { id: 's1', user_id: 'p1', profile_id: 'p1' } });
    const result = await createImportStaffRecord({
      profileId: 'p1',
      employeeNumber: 'EMP001',
      department: 'Science',
      specialization: 'Physics',
      qualification: 'BSc',
      hireDate: '2025-01-15',
    });
    expect(mockPost).toHaveBeenCalledWith('/imports/staff/staff-record', {
      profileId: 'p1',
      employeeNumber: 'EMP001',
      department: 'Science',
      specialization: 'Physics',
      qualification: 'BSc',
      hireDate: '2025-01-15',
    });
    expect(result.id).toBe('s1');
    expect(result.profile_id).toBe('p1');
  });

  // ---- Assignments ----

  it('assignClassTeacher calls POST /imports/staff/assign-class-teacher', async () => {
    mockPost.mockResolvedValue({ data: { id: 'cs1' } });
    const result = await assignClassTeacher('Form 1A', 'teach1');
    expect(mockPost).toHaveBeenCalledWith('/imports/staff/assign-class-teacher', {
      className: 'Form 1A',
      teacherId: 'teach1',
    });
    expect(result?.id).toBe('cs1');
  });

  it('assignClassTeacher returns null when class not found', async () => {
    mockPost.mockResolvedValue({ data: null });
    const result = await assignClassTeacher('Nonexistent', 'teach1');
    expect(result).toBeNull();
  });

  it('assignHOD calls POST /imports/staff/assign-hod', async () => {
    mockPost.mockResolvedValue({ data: { id: 'dept1' } });
    const result = await assignHOD('Mathematics', 'hod1');
    expect(mockPost).toHaveBeenCalledWith('/imports/staff/assign-hod', {
      departmentName: 'Mathematics',
      hodId: 'hod1',
    });
    expect(result?.id).toBe('dept1');
  });
});
