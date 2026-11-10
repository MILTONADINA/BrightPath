import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { assertAssessmentsAcceptGradeWrites } from './grades-assessment-write-lock.helper';
import { assertUpsertBaseCurrent } from './grades-upsert-base-version.helper';
import { calculateLetterGrade, loadGradeRanges } from './grades-scale.helper';

/**
 * Letter grade for a single-record write: the caller's explicit letter wins,
 * otherwise the tenant's scale (the same rule as createOrRestore). INV-DATA-007.
 */
async function resolveUpsertLetterGrade(
  tx: Prisma.TransactionClient,
  dto: CreateGradeDto,
  max: number,
): Promise<string> {
  if (dto.letter_grade) return dto.letter_grade;
  const percentage = max > 0 ? (dto.marks_obtained / max) * 100 : 0;
  return calculateLetterGrade(
    percentage,
    await loadGradeRanges(tx, dto.tenant_id),
  );
}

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
  // Full composite key inside the tenant (INV-TENANCY-023): a write for another
  // subject or term in the same assessment is a different record, never an update.
  const existing = await tx.grades.findFirst({
    where: {
      student_id: dto.student_id,
      subject_id: dto.subject_id,
      assessment_id: dto.assessment_id,
      term_id: dto.term_id,
      tenant_id: dto.tenant_id,
    },
  });
  // Lock states first: a withdrawn or verified grade keeps its GRADE_LOCKED answer
  // whatever base the caller sent. Then the draft compare-and-set: a save that
  // names the version it read is refused when that row changed or vanished, and a
  // save with no base is refused when a live row already holds the slot.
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
  }
  assertUpsertBaseCurrent(dto, existing);
  if (existing) {
    // Derived grading is recomputed from the new marks (INV-DATA-007). A restored
    // tombstone is a new, unverified record, so its verifier stamp is cleared.
    const grade = await tx.grades.update({
      where: { id: existing.id },
      data: {
        marks_obtained: dto.marks_obtained,
        max_marks: lockedServerMax,
        letter_grade: await resolveUpsertLetterGrade(tx, dto, lockedServerMax),
        points: dto.points ?? null,
        remarks: dto.remarks,
        updated_at: new Date(),
        entered_by: userId,
        deleted_at: null,
        verified_by: null,
        verified_at: null,
      },
    });
    return { grade, action: 'UPDATE' as const };
  }
  const grade = await tx.grades.create({
    data: {
      tenant_id: dto.tenant_id,
      student_id: dto.student_id,
      subject_id: dto.subject_id,
      assessment_id: dto.assessment_id,
      class_section_id: dto.class_id,
      term_id: dto.term_id,
      marks_obtained: dto.marks_obtained,
      max_marks: lockedServerMax,
      letter_grade: await resolveUpsertLetterGrade(tx, dto, lockedServerMax),
      points: dto.points,
      remarks: dto.remarks,
      entered_by: userId,
      entered_at: new Date(),
    },
  });
  return { grade, action: 'CREATE' as const };
}
