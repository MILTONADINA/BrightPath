import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveSubmissionsInclude } from './assignment-submissions-scope.helper';

describe('resolveSubmissionsInclude teacher scope', () => {
  const prisma = {
    lms_assignments: { findFirst: jest.fn() },
    class_subjects: { findFirst: jest.fn() },
    classes: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          ['admin', 'teacher', 'class_teacher', 'principal', 'hod'].map(
            (role) => ({ role, organization_id: null }),
          ),
        ),
    },
    students: { findFirst: jest.fn() },
  } as unknown as PrismaService;

  beforeEach(() => jest.clearAllMocks());

  it('denies a plain teacher who neither owns nor teaches the tagged assignment', async () => {
    (prisma.lms_assignments.findFirst as jest.Mock).mockResolvedValue({
      created_by: 'teacher-owner-tag',
      class_id: 'class-other-tag',
      subject_id: 'subject-other-tag',
    });
    (prisma.class_subjects.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      resolveSubmissionsInclude(
        prisma,
        'tenant-a-tag',
        'assignment-other-tag',
        'teacher-attacker-tag',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.class_subjects.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-a-tag',
        subject_id: 'subject-other-tag',
        teacher_id: 'teacher-attacker-tag',
        class_sections: { class_id: 'class-other-tag' },
      },
      select: { id: true },
    });
  });

  it('INV-SEC-027: an empty user id is still authorized against the assignment, not demoted to the student branch', async () => {
    (prisma.lms_assignments.findFirst as jest.Mock).mockResolvedValue({
      created_by: 'teacher-owner-tag',
      class_id: 'class-other-tag',
      subject_id: 'subject-other-tag',
    });
    (prisma.class_subjects.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      resolveSubmissionsInclude(
        prisma,
        'tenant-a-tag',
        'assignment-other-tag',
        '',
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('preserves full submissions for the teacher who created the assignment', async () => {
    (prisma.lms_assignments.findFirst as jest.Mock).mockResolvedValue({
      created_by: 'teacher-owner-tag',
      class_id: 'class-owned-tag',
      subject_id: 'subject-owned-tag',
    });

    await expect(
      resolveSubmissionsInclude(
        prisma,
        'tenant-a-tag',
        'assignment-owned-tag',
        'teacher-owner-tag',
        ['teacher'],
      ),
    ).resolves.toBe(true);
    expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
  });

  it('preserves full submissions for an assigned subject teacher', async () => {
    (prisma.lms_assignments.findFirst as jest.Mock).mockResolvedValue({
      created_by: 'another-teacher-tag',
      class_id: 'class-taught-tag',
      subject_id: 'subject-taught-tag',
    });
    (prisma.class_subjects.findFirst as jest.Mock).mockResolvedValue({
      id: 'teaching-assignment-tag',
    });

    await expect(
      resolveSubmissionsInclude(
        prisma,
        'tenant-a-tag',
        'assignment-taught-tag',
        'teacher-assigned-tag',
        ['teacher'],
      ),
    ).resolves.toBe(true);
  });

  it('preserves the tenant-wide inclusion for a privileged grader', async () => {
    (prisma.lms_assignments.findFirst as jest.Mock).mockResolvedValue({
      created_by: 'another-teacher-tag',
      class_id: 'class-any-tag',
      subject_id: 'subject-any-tag',
    });
    await expect(
      resolveSubmissionsInclude(
        prisma,
        'tenant-a-tag',
        'assignment-any-tag',
        'principal-tag',
        ['principal'],
      ),
    ).resolves.toBe(true);
    expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'assignment-any-tag',
        tenant_id: 'tenant-a-tag',
      },
      select: { created_by: true, class_id: true, subject_id: true },
    });
  });
});
