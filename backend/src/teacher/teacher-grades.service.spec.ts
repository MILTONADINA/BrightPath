import { TeacherGradesService } from './teacher-grades.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('TeacherGradesService.saveGrades — max_marks guard (R4-23)', () => {
  const assessment = {
    id: 'a1',
    tenant_id: 't1',
    term_id: 'term1',
    subject_id: 'subj1',
    class_section_id: 'cls1',
    max_marks: 100,
  };

  function makeService(txImpl: jest.Mock = jest.fn().mockResolvedValue([])) {
    const prisma = {
      assessments: { findFirst: jest.fn().mockResolvedValue(assessment) },
      grades: { upsert: jest.fn() },
      $transaction: txImpl,
    } as any;
    return { service: new TeacherGradesService(prisma), prisma };
  }

  it('rejects an entry whose marks exceed assessment.max_marks', async () => {
    const { service, prisma } = makeService();
    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 150 }],
        'teacher1',
        't1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_OUT_OF_RANGE });
    // Guard runs before any write is attempted.
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('throws a DomainException (HTTP 400 mapped) not a silent persist', async () => {
    const { service } = makeService();
    await expect(
      service.saveGrades(
        'a1',
        [{ student_id: 's1', marks: 101 }],
        'teacher1',
        't1',
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('persists when all marks are within max_marks', async () => {
    const { service, prisma } = makeService();
    const result = await service.saveGrades(
      'a1',
      [
        { student_id: 's1', marks: 90 },
        { student_id: 's2', marks: 100 },
      ],
      'teacher1',
      't1',
    );
    expect(result).toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
