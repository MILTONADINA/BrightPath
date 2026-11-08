import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { assertAssessmentsAcceptGradeWrites } from './grades-assessment-write-lock.helper';

/** Upsert one grade after locking the assessment's mutable/max-marks state. */
export async function upsertOneGrade(
  tx: Prisma.TransactionClient,
  dto: CreateGradeDto,
  userId: string,
  serverMax: number,
) {
  const lockedMax = await assertAssessmentsAcceptGradeWrites(
    tx,
    dto.tenant_id,
    [
      {
        assessmentId: dto.assessment_id,
        marksObtained: dto.marks_obtained,
        expectedMaxMarks: serverMax,
      },
    ],
  );
  const lockedServerMax = lockedMax.get(dto.assessment_id) ?? serverMax;
  const existing = await tx.grades.findFirst({
    where: {
      student_id: dto.student_id,
      assessment_id: dto.assessment_id,
      tenant_id: dto.tenant_id,
    },
  });
  if (existing) {
    // A withdrawn grade returns only through an approved revision (the DB
    // trigger grades_withdrawal_lock enforces the same rule on every write path).
    if (existing.withdrawn_at) {
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        `Grade ${existing.id} was withdrawn and cannot be restored by an upsert`,
        { gradeId: existing.id },
      );
    }
    if (existing.verified_at && !existing.deleted_at) {
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        `Grade ${existing.id} is verified and cannot be modified`,
        { gradeId: existing.id },
      );
    }
    return tx.grades.update({
      where: { id: existing.id },
      data: {
        marks_obtained: dto.marks_obtained,
        max_marks: lockedServerMax,
        letter_grade: dto.letter_grade,
        remarks: dto.remarks,
        updated_at: new Date(),
        entered_by: userId,
        deleted_at: null,
      },
    });
  }
  return tx.grades.create({
    data: {
      tenant_id: dto.tenant_id,
      student_id: dto.student_id,
      subject_id: dto.subject_id,
      assessment_id: dto.assessment_id,
      class_section_id: dto.class_id,
      term_id: dto.term_id,
      marks_obtained: dto.marks_obtained,
      max_marks: lockedServerMax,
      letter_grade: dto.letter_grade,
      points: dto.points,
      remarks: dto.remarks,
      entered_by: userId,
      entered_at: new Date(),
    },
  });
}
