import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertStudentGradeAccess,
  gradeReadScopeWhere,
} from './grades-read-authorization.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const TENANT = 'tenant-1';
const STUDENT = 'student-b';

function prismaMock() {
  return staffedAt(
    {
      students: { findFirst: jest.fn() },
      user_roles: { findMany: jest.fn() },
      guardians: { findFirst: jest.fn() },
      staff: { findFirst: jest.fn() },
      student_enrollments: { findFirst: jest.fn() },
      class_subjects: { findMany: jest.fn() },
      class_sections: { findMany: jest.fn() },
      timetable_entries: { findMany: jest.fn() },
    },
    'school-a',
    'school-b',
  );
}

describe('grade read organization and relationship authorization', () => {
  it('denies ADMIN@A reading a school-B student', async () => {
    const prisma = prismaMock();
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      profile_id: 'student-profile',
      organization_id: 'school-b',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
    ]);

    await expect(
      assertStudentGradeAccess(
        prisma as unknown as PrismaService,
        TENANT,
        STUDENT,
        { userId: 'admin-a', roles: ['admin'] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  it('preserves a tenant-wide leadership read of the same student', async () => {
    const prisma = prismaMock();
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      profile_id: 'student-profile',
      organization_id: 'school-b',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);

    await expect(
      assertStudentGradeAccess(
        prisma as unknown as PrismaService,
        TENANT,
        STUDENT,
        { userId: 'tenant-admin', roles: ['admin'] },
      ),
    ).resolves.toBeUndefined();
  });

  it('denies a same-school teacher with no class or subject relationship', async () => {
    const prisma = prismaMock();
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      profile_id: 'student-profile',
      organization_id: 'school-b',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-teacher' });
    prisma.student_enrollments.findFirst.mockResolvedValue(null);

    await expect(
      assertStudentGradeAccess(
        prisma as unknown as PrismaService,
        TENANT,
        STUDENT,
        { userId: 'teacher-b', roles: ['teacher'] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves a server-observed class-subject teacher relationship', async () => {
    const prisma = prismaMock();
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      profile_id: 'student-profile',
      organization_id: 'school-b',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-teacher' });
    prisma.student_enrollments.findFirst.mockResolvedValue({
      id: 'enrollment',
    });

    await expect(
      assertStudentGradeAccess(
        prisma as unknown as PrismaService,
        TENANT,
        STUDENT,
        { userId: 'teacher-b', roles: ['teacher'] },
      ),
    ).resolves.toBeUndefined();
  });

  it('preserves a linked parent read', async () => {
    const prisma = prismaMock();
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      profile_id: 'student-profile',
      organization_id: 'school-b',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent', organization_id: 'school-b' },
    ]);
    prisma.guardians.findFirst.mockResolvedValue({ id: 'guardian' });

    await expect(
      assertStudentGradeAccess(
        prisma as unknown as PrismaService,
        TENANT,
        STUDENT,
        { userId: 'parent-b', roles: ['parent'] },
      ),
    ).resolves.toBeUndefined();
  });

  it('keeps leadership and teaching scopes paired to their own role rows', async () => {
    const prisma = prismaMock();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    prisma.class_subjects.findMany.mockResolvedValue([
      { class_section_id: 'section-b', subject_id: 'subject-b' },
    ]);
    prisma.staff.findFirst.mockResolvedValue(null);

    const where = await gradeReadScopeWhere(
      prisma as unknown as PrismaService,
      TENANT,
      { userId: 'mixed-user', roles: ['admin', 'teacher'] },
    );

    expect(where).toEqual({
      tenant_id: TENANT,
      OR: [
        {
          // FR-016: the leadership scope is predicated on the grade ROW's own
          // school leaf, not on the related student's.
          organization_id: { in: ['school-a'] },
        },
        { class_section_id: 'section-b', subject_id: 'subject-b' },
      ],
    });
    expect(prisma.class_subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          teacher_id: 'mixed-user',
          class_sections: {
            classes: { organization_id: { in: ['school-b'] } },
          },
        }),
      }),
    );
  });
});
