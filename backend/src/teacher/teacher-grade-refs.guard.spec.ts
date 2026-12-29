import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { assertClassSubjectAccess } from './teacher-grade-refs.guard';
import { staffedAt } from './teaching-assignee.spec-helper';

function prismaMock() {
  return staffedAt(
    {
      classes: { findFirst: jest.fn() },
      user_roles: { findMany: jest.fn() },
      class_subjects: { findMany: jest.fn() },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      timetable_entries: { findMany: jest.fn().mockResolvedValue([]) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    },
    'school-a',
    'school-b',
  );
}

describe('assessment-class grade write authorization', () => {
  const ownership = {} as GradesOwnershipService;

  it('joins parent classes.id to class_sections.class_id for a teacher', async () => {
    const prisma = prismaMock();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: 'school-a' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-a' },
    ]);
    prisma.class_subjects.findMany.mockResolvedValue([
      {
        class_section_id: 'section-uuid',
        subject_id: 'subject-uuid',
        class_sections: {
          classes: { organization_id: 'school-a' },
          id: 'section-uuid',
          class_id: 'parent-class-uuid',
        },
        subjects: { id: 'subject-uuid' },
      },
    ]);

    await expect(
      assertClassSubjectAccess(
        prisma as unknown as PrismaService,
        ownership,
        'parent-class-uuid',
        'subject-uuid',
        'tenant-1',
        'teacher-1',
        ['teacher'],
      ),
    ).resolves.toBeUndefined();

    expect(prisma.class_subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          teacher_id: 'teacher-1',
        }),
      }),
    );
  });

  it('preserves an admin role effective in the assessment school', async () => {
    const prisma = prismaMock();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: 'school-b' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-b' },
    ]);

    await expect(
      assertClassSubjectAccess(
        prisma as unknown as PrismaService,
        ownership,
        'class-b',
        'subject-b',
        'tenant-1',
        'admin-b',
        ['admin'],
      ),
    ).resolves.toBeUndefined();
    expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
  });

  it('denies an admin role sourced only from another school', async () => {
    const prisma = prismaMock();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: 'school-b' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
    ]);

    await expect(
      assertClassSubjectAccess(
        prisma as unknown as PrismaService,
        ownership,
        'class-b',
        'subject-b',
        'tenant-1',
        'admin-a',
        ['admin'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
