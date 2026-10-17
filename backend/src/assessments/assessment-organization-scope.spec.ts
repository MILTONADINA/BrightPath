import { ForbiddenException } from '@nestjs/common';
import { assertCanMutateAssessment } from './assessment-ownership';

function prismaWith(
  roleRows: Array<{ role: string; organization_id: string | null }>,
  organizationId = 'school-b',
) {
  return {
    classes: {
      findFirst: jest.fn().mockResolvedValue({
        organization_id: organizationId,
      }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    class_subjects: { findFirst: jest.fn() },
  } as any;
}

describe('assessment organization capability scope', () => {
  const assessment = {
    class_section_id: 'class-b',
    subject_id: 'subject-maths',
  };

  it('denies ADMIN@school-A from mutating a school-B assessment', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);
    await expect(
      assertCanMutateAssessment(prisma, assessment, 'tenant-1', 'admin-1', [
        'admin',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
  });

  it('preserves ADMIN access inside the role row school', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-b' }]);
    await expect(
      assertCanMutateAssessment(prisma, assessment, 'tenant-1', 'admin-1', [
        'admin',
      ]),
    ).resolves.toBeUndefined();
    expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
  });

  it('fails closed on a classless target for a school-scoped grant', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);
    await expect(
      assertCanMutateAssessment(
        prisma,
        { class_section_id: null, subject_id: 'subject-maths' },
        'tenant-1',
        'admin-1',
        ['admin'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
  });

  it('preserves classless assessment authority for an explicit tenant-wide row', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: null }]);
    await expect(
      assertCanMutateAssessment(
        prisma,
        { class_section_id: null, subject_id: 'subject-maths' },
        'tenant-1',
        'admin-1',
        ['admin'],
      ),
    ).resolves.toBeUndefined();
  });
});
