import { ForbiddenException } from '@nestjs/common';
import { updateScopedAssignment } from './assignment-write.helper';

const DEPARTMENT_BY_SUBJECT: Record<string, string> = {
  science: 'science',
  mathematics: 'mathematics',
};

function hodPrisma() {
  const row = {
    id: 'assignment-1',
    class_id: 'class-a',
    subject_id: 'science',
    created_by: 'teacher-1',
    max_score: null,
    classes: { organization_id: 'school-a' },
  };
  return {
    lms_assignments: {
      findFirst: jest.fn().mockResolvedValue(row),
      update: jest.fn().mockResolvedValue({ id: 'assignment-1' }),
    },
    classes: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-a' }),
    },
    courses: { findFirst: jest.fn() },
    terms: { findFirst: jest.fn() },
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
      findFirst: jest.fn((args: { where: { id: string } }) =>
        Promise.resolve({
          id: args.where.id,
          department_id: DEPARTMENT_BY_SUBJECT[args.where.id],
        }),
      ),
    },
    assignment_submissions: { count: jest.fn().mockResolvedValue(0) },
  } as any;
}

describe('updateScopedAssignment destination re-authorization (INV-VERIFY-013)', () => {
  it('denies a subject-only PATCH into a subject the HOD does not head', async () => {
    const prisma = hodPrisma();
    await expect(
      updateScopedAssignment(
        prisma,
        'assignment-1',
        'tenant-1',
        { subject_id: 'mathematics' } as any,
        'hod-1',
        ['hod'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.lms_assignments.update).not.toHaveBeenCalled();
  });

  it('denies a subject-only PATCH that clears the subject', async () => {
    const prisma = hodPrisma();
    await expect(
      updateScopedAssignment(
        prisma,
        'assignment-1',
        'tenant-1',
        { subject_id: null } as any,
        'hod-1',
        ['hod'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.lms_assignments.update).not.toHaveBeenCalled();
  });

  it('allows a subject-only PATCH inside the headed department', async () => {
    const prisma = hodPrisma();
    prisma.subjects.findFirst.mockImplementation(
      (args: { where: { id: string } }) =>
        Promise.resolve({ id: args.where.id, department_id: 'science' }),
    );
    await updateScopedAssignment(
      prisma,
      'assignment-1',
      'tenant-1',
      { subject_id: 'physics' } as any,
      'hod-1',
      ['hod'],
    );
    expect(prisma.lms_assignments.update).toHaveBeenCalledTimes(1);
  });

  it('does not re-authorize a PATCH that moves neither class nor subject', async () => {
    const prisma = hodPrisma();
    await updateScopedAssignment(
      prisma,
      'assignment-1',
      'tenant-1',
      { title: 'Renamed' } as any,
      'hod-1',
      ['hod'],
    );
    expect(prisma.lms_assignments.update).toHaveBeenCalledTimes(1);
  });
});
