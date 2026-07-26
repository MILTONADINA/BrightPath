import { ForbiddenException } from '@nestjs/common';
import { assertCanMarkClass } from './attendance-class-ownership.helper';

describe('assertCanMarkClass', () => {
  function mockPrisma(over: Record<string, unknown> = {}) {
    return {
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'sec-1', class_teacher_id: 'homeroom' }]),
      },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
      ...over,
    } as never;
  }

  it('admin/principal bypass without a teaching-assignment lookup', async () => {
    const prisma = mockPrisma();
    await assertCanMarkClass(prisma, 'u', 'c-1', 't-1', ['admin']);
    expect((prisma as any).class_sections.findMany).not.toHaveBeenCalled();
  });

  it('the class homeroom teacher may mark', async () => {
    const prisma = mockPrisma();
    await assertCanMarkClass(prisma, 'homeroom', 'c-1', 't-1', ['teacher']);
  });

  it('a subject teacher of a section may mark', async () => {
    const prisma = mockPrisma({
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'sec-1', class_teacher_id: 'other' }]),
      },
      class_subjects: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cs-1' }),
      },
    });
    await assertCanMarkClass(prisma, 'subj-teacher', 'c-1', 't-1', ['teacher']);
  });

  // R76: `hod` no longer bypasses — attendance is class-based, so a plain HOD
  // with no teaching relationship to the class is denied like any teacher.
  it('R76: a plain HOD who does NOT teach the class is FORBIDDEN', async () => {
    const prisma = mockPrisma({
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'sec-1', class_teacher_id: 'other' }]),
      },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertCanMarkClass(prisma, 'sci-hod', 'c-1', 't-1', ['hod']),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('R76: a plain HOD who DOES homeroom the class may still mark', async () => {
    const prisma = mockPrisma({
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'sec-1', class_teacher_id: 'sci-hod' }]),
      },
    });
    await assertCanMarkClass(prisma, 'sci-hod', 'c-1', 't-1', ['hod']);
  });
});
