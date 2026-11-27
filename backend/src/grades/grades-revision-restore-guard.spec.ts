import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { upsertOneGrade } from './grade-upsert-one.helper';
import { GradesUpsertService } from './grades-upsert.service';
import type { CreateGradeDto } from './dto/create-grade.dto';

// A WITHDRAWN grade is a tombstone (deleted_at set) carrying withdrawn_at, which
// only an APPROVED WITHDRAW revision sets. An ordinary upsert must not restore
// it: that would overwrite the approved record with no revision. A GDPR-erased
// tombstone (deleted_at set, withdrawn_at null) keeps its existing resurrect
// behaviour (see grades.service.spec.ts).
const PUBLISHED_AT = new Date('2026-10-01T10:00:00Z');
const dto = {
  tenant_id: 't1',
  student_id: 's1',
  subject_id: 'sub1',
  assessment_id: 'a1',
  class_id: 'c1',
  term_id: 'term1',
  marks_obtained: 55,
  max_marks: 100,
  letter_grade: 'C',
  remarks: 'entered again',
} as CreateGradeDto;

function txWith(existing: Record<string, unknown> | null) {
  return {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { id: 'a1', status: 'draft', max_marks: 100, max_marks_exact: '100' },
      ]),
    grades: {
      findFirst: jest.fn().mockResolvedValue(existing),
      update: jest.fn().mockResolvedValue({ id: 'g1' }),
      create: jest.fn().mockResolvedValue({ id: 'new' }),
    },
  };
}

describe('grade restore guard (withdrawn grades cannot be restored by upsert)', () => {
  describe('upsertOneGrade', () => {
    it('refuses to restore and overwrite a withdrawn published grade (GRADE_LOCKED)', async () => {
      const tx = txWith({
        id: 'g1',
        verified_at: PUBLISHED_AT,
        deleted_at: new Date(),
        withdrawn_at: new Date(),
      });
      const err = await upsertOneGrade(tx as never, dto, 'teacher1', 100).catch(
        (e: unknown) => e,
      );
      expect(err).toBeInstanceOf(DomainException);
      expect((err as DomainException).code).toBe(ErrorCode.GRADE_LOCKED);
      expect(tx.grades.update).not.toHaveBeenCalled();
    });

    it('still refuses a live published grade (GRADE_LOCKED)', async () => {
      const tx = txWith({
        id: 'g1',
        verified_at: PUBLISHED_AT,
        deleted_at: null,
        withdrawn_at: null,
      });
      await expect(
        upsertOneGrade(tx as never, dto, 'teacher1', 100),
      ).rejects.toMatchObject({ code: ErrorCode.GRADE_LOCKED });
      expect(tx.grades.update).not.toHaveBeenCalled();
    });

    it('restores a GDPR-style tombstone with a stale verified_at (behaviour preserved)', async () => {
      const tx = txWith({
        id: 'g1',
        verified_at: PUBLISHED_AT,
        deleted_at: new Date(),
        withdrawn_at: null,
      });
      await upsertOneGrade(tx as never, dto, 'teacher1', 100);
      expect(tx.grades.update).toHaveBeenCalledTimes(1);
      expect(tx.grades.update.mock.calls[0][0].data.deleted_at).toBeNull();
    });
  });

  describe('createOrRestore', () => {
    function serviceWith(tx: ReturnType<typeof txWith>) {
      const prisma = {
        $transaction: jest.fn(async (fn: (c: unknown) => unknown) => fn(tx)),
      };
      return new GradesUpsertService(prisma as never, {} as never);
    }
    const createData = {
      tenant_id: 't1',
      student_id: 's1',
      subject_id: 'sub1',
      assessment_id: 'a1',
      term_id: 'term1',
      marks_obtained: 55,
      max_marks: 100,
      entered_by: 'teacher1',
    } as Prisma.gradesUncheckedCreateInput;

    it('refuses to restore a withdrawn tombstone (GRADE_LOCKED)', async () => {
      const tx = txWith({ id: 'g1', withdrawn_at: new Date() });
      await expect(
        serviceWith(tx).createOrRestore(createData),
      ).rejects.toMatchObject({ code: ErrorCode.GRADE_LOCKED });
      expect(tx.grades.update).not.toHaveBeenCalled();
    });

    it('restores a non-withdrawn tombstone (behaviour preserved)', async () => {
      const tx = txWith({ id: 'g1', withdrawn_at: null });
      await serviceWith(tx).createOrRestore(createData);
      expect(tx.grades.update).toHaveBeenCalledTimes(1);
      expect(tx.grades.update.mock.calls[0][0].data.verified_at).toBeNull();
    });
  });
});
