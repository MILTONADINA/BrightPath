import { ForbiddenException } from '@nestjs/common';
import { assertCanGradeAssignment } from './assignment-grade-authz';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

function hodPrisma(subjectDepartment: string) {
  return staffedAt(
    {
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-a' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'hod', organization_id: 'school-a' }]),
      },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      hod_assignments: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'headship-1', department_id: 'science', created_at: null },
          ]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ department_id: subjectDepartment }),
      },
    },
    'school-a',
  ) as any;
}

const assignment = {
  created_by: 'teacher-1',
  class_id: 'class-a',
  subject_id: 'mathematics',
};

describe('INV-AUTHZ-007 assignment relationship policy', () => {
  it('denies a Science HOD grading a Mathematics-department assignment', async () => {
    await expect(
      assertCanGradeAssignment(hodPrisma('mathematics'), {
        tenantId: 'tenant-1',
        assignment,
        userId: 'hod-1',
        roles: ['hod'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves HOD grading inside the headed department', async () => {
    await expect(
      assertCanGradeAssignment(hodPrisma('science'), {
        tenantId: 'tenant-1',
        assignment,
        userId: 'hod-1',
        roles: ['hod'],
      }),
    ).resolves.toBeUndefined();
  });

  it('preserves the independent teacher relationship for teacher-plus-HOD', async () => {
    const prisma = hodPrisma('mathematics');
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-a' },
      { role: 'hod', organization_id: 'school-a' },
    ]);
    prisma.class_subjects.findFirst.mockResolvedValue({ id: 'teaching-1' });

    await expect(
      assertCanGradeAssignment(prisma, {
        tenantId: 'tenant-1',
        assignment,
        userId: 'teacher-hod-1',
        roles: ['teacher', 'hod'],
      }),
    ).resolves.toBeUndefined();
    expect(prisma.hod_assignments.findMany).not.toHaveBeenCalled();
  });
});
