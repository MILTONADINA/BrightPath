import { BadRequestException } from '@nestjs/common';
import {
  assertAssessmentHasNoGrades,
  deleteAssessmentWithoutGrades,
} from './assessment-delete-guard';

const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
const TENANT = '22222222-2222-4222-8222-222222222222';

function dbWith(gradeCount: number) {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const count = jest.fn().mockResolvedValue(gradeCount);
  const tx = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { id: ASSESSMENT, class_section_id: null, subject_id: null },
      ]),
    grades: { count },
    assessments: { updateMany },
  };
  const prisma = {
    $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
  };
  return { prisma, count, updateMany };
}

describe('assessment delete precondition (soft-delete read boundary)', () => {
  it('refuses to delete an assessment that has grades and tombstones nothing', async () => {
    const db = dbWith(3);

    await expect(
      deleteAssessmentWithoutGrades(
        db.prisma as never,
        ASSESSMENT,
        TENANT,
        () => new Error('not found'),
      ),
    ).rejects.toThrow(/Cannot delete assessment with 3 grade record/);
    expect(db.updateMany).not.toHaveBeenCalled();
  });

  it('counts every grade for the assessment, including tombstoned ones', async () => {
    const db = dbWith(1);

    await expect(
      assertAssessmentHasNoGrades(
        { grades: { count: db.count } } as never,
        ASSESSMENT,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.count).toHaveBeenCalledWith({
      where: { assessment_id: ASSESSMENT, tenant_id: TENANT },
    });
  });

  it('tombstones a grade-free assessment', async () => {
    const db = dbWith(0);

    await expect(
      deleteAssessmentWithoutGrades(
        db.prisma as never,
        ASSESSMENT,
        TENANT,
        () => new Error('not found'),
      ),
    ).resolves.toEqual({ count: 1 });
    expect(db.updateMany).toHaveBeenCalledTimes(1);
  });
});
