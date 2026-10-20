import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { updateAssessmentWithGradeFloor } from './assessment-grade-floor-update.helper';

const ID = '11111111-1111-4111-8111-111111111111';
const TENANT = '22222222-2222-4222-8222-222222222222';

function prismaWith(tx: Record<string, unknown>): PrismaService {
  const prisma = {
    $transaction: (
      run: (client: Prisma.TransactionClient) => Promise<unknown>,
    ) => run(tx as Prisma.TransactionClient),
  };
  return prisma as PrismaService;
}

describe('updateAssessmentWithGradeFloor conflicts', () => {
  it('conflicts when the live parent row vanished before the edit lock', async () => {
    const updateManyAndReturn = jest.fn();
    const prisma = prismaWith({
      $queryRaw: jest.fn().mockResolvedValue([]),
      assessments: { updateManyAndReturn },
    });

    await expect(
      updateAssessmentWithGradeFloor(
        prisma,
        ID,
        TENANT,
        100,
        100,
        {},
        undefined,
        {
          name: 'Exam',
        },
      ),
    ).rejects.toThrow('deleted concurrently');
    expect(updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('conflicts when the new natural key belongs to another live assessment', async () => {
    const updateManyAndReturn = jest.fn();
    const prisma = prismaWith({
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: ID,
          name: 'Old',
          subject_id: null,
          class_section_id: null,
          term_id: null,
          max_marks: 100,
        },
      ]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      assessments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'other' }),
        updateManyAndReturn,
      },
    });

    const result = updateAssessmentWithGradeFloor(
      prisma,
      ID,
      TENANT,
      100,
      100,
      {},
      undefined,
      { name: 'Taken' },
    );
    await expect(result).rejects.toBeInstanceOf(ConflictException);
    await expect(result).rejects.toThrow('already uses this name');
    expect(updateManyAndReturn).not.toHaveBeenCalled();
  });
});
