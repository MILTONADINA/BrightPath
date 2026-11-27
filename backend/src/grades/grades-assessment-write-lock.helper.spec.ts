import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertAssessmentsAcceptGradeWrites } from './grades-assessment-write-lock.helper';
import { updateAssessmentWithGradeFloor } from '../assessments/assessment-grade-floor-update.helper';

describe('assertAssessmentsAcceptGradeWrites', () => {
  const prismaWithMax = (maxMarks: number) =>
    ({
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          {
            id: 'assessment-1',
            status: 'draft',
            max_marks: maxMarks,
            max_marks_exact: String(maxMarks),
          },
        ]),
    }) as unknown as PrismaService;

  it('rejects marks against the maximum read after the parent lock', async () => {
    const prisma = prismaWithMax(50);
    await expect(
      assertAssessmentsAcceptGradeWrites(prisma as never, 'tenant-1', [
        { assessmentId: 'assessment-1', marksObtained: 80 },
      ]),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_OUT_OF_RANGE });
  });

  it('rejects a stale pre-lock maximum so derived grade data is recomputed', async () => {
    const prisma = prismaWithMax(50);
    await expect(
      assertAssessmentsAcceptGradeWrites(prisma as never, 'tenant-1', [
        {
          assessmentId: 'assessment-1',
          marksObtained: 40,
          expectedMaxMarks: 100,
        },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns the locked server divisor for an in-range write', async () => {
    const prisma = prismaWithMax(50);
    const result = await assertAssessmentsAcceptGradeWrites(
      prisma as never,
      'tenant-1',
      [
        {
          assessmentId: 'assessment-1',
          marksObtained: 40,
          expectedMaxMarks: 50,
        },
      ],
    );
    expect(result.get('assessment-1')).toBe(50);
  });

  it('rejects a requested assessment absent from the locked live set', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    await expect(
      assertAssessmentsAcceptGradeWrites(tx as never, 'tenant-1', [
        { assessmentId: 'deleted-assessment', marksObtained: 40 },
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('keeps released assessments immutable', async () => {
    const prisma = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          {
            id: 'assessment-1',
            status: 'released',
            max_marks: 100,
            max_marks_exact: '100',
          },
        ]),
    } as unknown as PrismaService;
    await expect(
      assertAssessmentsAcceptGradeWrites(prisma as never, 'tenant-1', [
        'assessment-1',
      ]),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('uses the locked maximum, not the pre-transaction snapshot, for cap direction', async () => {
    const prisma = {
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'assessment-1',
          name: 'Exam',
          status: 'draft',
          max_marks_exact: 150,
          class_section_id: null,
          subject_id: null,
          term_id: null,
        },
      ]),
      grades: { count: jest.fn().mockResolvedValue(1) },
      assessments: {
        updateManyAndReturn: jest.fn().mockResolvedValue([{ id: 'a1' }]),
      },
    } as unknown as PrismaService;

    await expect(
      updateAssessmentWithGradeFloor(
        prisma,
        'assessment-1',
        'tenant-1',
        100,
        120,
        { max_marks: 120 },
      ),
    ).rejects.toThrow('Cannot lower max marks below existing recorded grades');
    expect(prisma.assessments.updateManyAndReturn).not.toHaveBeenCalled();
  });
});
