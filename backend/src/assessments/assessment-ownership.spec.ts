import { ForbiddenException } from '@nestjs/common';
import {
  assertCanMutateAssessment,
  isPrivilegedAssessmentRole,
} from './assessment-ownership';

// R76: the generic edit/delete ownership check dept-binds a plain HOD (parity
// with the verify/release transition + grades). isPrivilegedAssessmentRole must
// still return true for hod (it gates who may REACH verified/released at all).

describe('assessment-ownership', () => {
  const assessment = { class_section_id: 'cls-1', subject_id: 'subj-sci' };

  function mockPrisma(over: Record<string, unknown> = {}) {
    return {
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      hod_assignments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-sci' }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      staff_subject_assignments: {
        findMany: jest.fn().mockResolvedValue([{ staff_id: 'st-1' }]),
      },
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-sci' }]),
      },
      ...over,
    } as never;
  }

  it('isPrivilegedAssessmentRole still includes hod (verify/release gate)', () => {
    expect(isPrivilegedAssessmentRole(['hod'])).toBe(true);
    expect(isPrivilegedAssessmentRole(['hod_tvet'])).toBe(true);
    expect(isPrivilegedAssessmentRole(['teacher'])).toBe(false);
  });

  it('admin edits any assessment tenant-wide (no lookup)', async () => {
    const prisma = mockPrisma();
    await assertCanMutateAssessment(prisma, assessment, 't-1', 'u', ['admin']);
    expect((prisma as any).hod_assignments.findMany).not.toHaveBeenCalled();
  });

  it('R76: a plain HOD may edit an assessment in their department', async () => {
    const prisma = mockPrisma();
    await assertCanMutateAssessment(prisma, assessment, 't-1', 'sci-hod', [
      'hod',
    ]);
  });

  it('R76: FORBIDS a plain HOD editing an assessment in another department', async () => {
    const prisma = mockPrisma({
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-hist' }]),
      },
    });
    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'sci-hod', ['hod']),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a plain teacher still needs the class+subject teaching assignment', async () => {
    const prisma = mockPrisma({
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'teacher-1', [
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a teacher+HOD through a valid foreign-department teaching assignment', async () => {
    const prisma = mockPrisma({
      class_subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'assigned-foreign-class' }),
      },
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-hist' }]),
      },
    });

    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'teacher-hod', [
        'teacher',
        'hod',
      ]),
    ).resolves.toBeUndefined();
    expect((prisma as any).class_subjects.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ teacher_id: 'teacher-hod' }),
      }),
    );
  });

  it('still denies an unassigned teacher+HOD outside their headship', async () => {
    const prisma = mockPrisma({
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-hist' }]),
      },
    });
    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'teacher-hod', [
        'teacher',
        'hod',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a teacher+HOD through their headship when no teaching assignment exists', async () => {
    const prisma = mockPrisma({
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'teacher-hod', [
        'teacher',
        'hod',
      ]),
    ).resolves.toBeUndefined();
  });
});
