import { ForbiddenException } from '@nestjs/common';
import {
  assertCanMutateAssessment,
  isPrivilegedAssessmentRole,
} from './assessment-ownership';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

// R76: the generic edit/delete ownership check dept-binds a plain HOD (parity
// with the verify/release transition + grades). isPrivilegedAssessmentRole must
// still return true for hod (it gates who may REACH verified/released at all).

describe('assessment-ownership', () => {
  const assessment = { class_section_id: 'cls-1', subject_id: 'subj-sci' };

  const teachingAssignment = {
    class_section_id: 'section-1',
    subject_id: 'subj-sci',
    class_sections: {
      id: 'section-1',
      class_id: 'cls-1',
      name: 'A',
      class_teacher_id: null,
      grade_levels: null,
      programs: null,
      classes: {
        organization_id: 'school-1',
        class_teacher_id: null,
      },
      _count: { student_enrollments: 0 },
    },
    subjects: {
      id: 'subj-sci',
      name: 'Science',
      code: 'SCI',
      category: null,
    },
  };

  function mockPrisma(over: Record<string, unknown> = {}) {
    return staffedAt(
      {
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ organization_id: 'school-1' }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue(
              [
                'admin',
                'teacher',
                'class_teacher',
                'hod',
                'hod_tvet',
                'principal',
                'exam_officer',
              ].map((role) => ({ role, organization_id: null })),
            ),
        },
        class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
        tenants: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ timezone: 'Africa/Nairobi' }),
        },
        hod_assignments: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'headship-1',
              department_id: 'dept-sci',
              created_at: new Date('2026-08-01T00:00:00.000Z'),
            },
          ]),
        },
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        departments: { findMany: jest.fn().mockResolvedValue([]) },
        trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
        subjects: {
          findFirst: jest.fn().mockResolvedValue({
            department_id: 'dept-sci',
          }),
        },
        ...over,
      },
      'school-1',
    ) as never;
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
    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'sci-hod', ['hod']),
    ).resolves.toBeUndefined();
  });

  it('R76: FORBIDS a plain HOD editing an assessment in another department', async () => {
    const prisma = mockPrisma({
      subjects: {
        findFirst: jest.fn().mockResolvedValue({
          department_id: 'dept-hist',
        }),
      },
    });
    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'sci-hod', ['hod']),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a plain teacher still needs the class+subject teaching assignment', async () => {
    const prisma = mockPrisma({
      class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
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
        findMany: jest.fn().mockResolvedValue([teachingAssignment]),
      },
    });

    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'teacher-hod', [
        'teacher',
        'hod',
      ]),
    ).resolves.toBeUndefined();
    expect((prisma as any).class_subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ teacher_id: 'teacher-hod' }),
      }),
    );
  });

  it('still denies an unassigned teacher+HOD outside their headship', async () => {
    const prisma = mockPrisma({
      class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({
          department_id: 'dept-hist',
        }),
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
      class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
    });
    await expect(
      assertCanMutateAssessment(prisma, assessment, 't-1', 'teacher-hod', [
        'teacher',
        'hod',
      ]),
    ).resolves.toBeUndefined();
  });
});
