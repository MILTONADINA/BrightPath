import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { lockAssessmentsForGradeWrites } from './grades-assessment-write-lock.helper';
import { exactPercentage } from './grades-max-exact.helper';
import { calculateLetterGrade, loadGradeRanges } from './grades-scale.helper';

/**
 * Letter grade for a single-record write: the caller's explicit letter wins,
 * otherwise the tenant's scale (the same rule as createOrRestore). INV-DATA-007.
 */
async function resolveUpsertLetterGrade(
  tx: Prisma.TransactionClient,
  dto: CreateGradeDto,
  max: Prisma.Decimal | null,
  organizationId: string | null,
): Promise<string> {
  if (dto.letter_grade) return dto.letter_grade;
  // FR-006: Decimal arithmetic on the exact maximum; only the scale lookup gets a number.
  const percentage = exactPercentage(dto.marks_obtained, max).toNumber();
  return calculateLetterGrade(
    percentage,
    await loadGradeRanges(tx, dto.tenant_id, organizationId),
  );
}

/** Upsert one grade after locking the assessment's mutable/max-marks state. */
export async function upsertOneGrade(
  tx: Prisma.TransactionClient,
  dto: CreateGradeDto,
  userId: string,
  serverMax: number,
  /** FR-016: the school leaf resolved from the caller's authorized class. */
  organizationId: string | null = null,
) {
  const lockedMax = await lockAssessmentsForGradeWrites(tx, dto.tenant_id, [
    {
      assessmentId: dto.assessment_id,
      marksObtained: dto.marks_obtained,
      expectedMaxMarks: serverMax,
    },
  ]);
  const locked = lockedMax.get(dto.assessment_id);
  const lockedServerMax = locked?.legacy ?? serverMax;
  const lockedExact = locked?.exact ?? null;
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
    // Derived grading is recomputed from the new marks (INV-DATA-007). A restored
    // tombstone is a new, unverified record, so its verifier stamp is cleared.
    const grade = await tx.grades.update({
      where: { id: existing.id, tenant_id: dto.tenant_id },
      data: {
        marks_obtained: dto.marks_obtained,
        max_marks: lockedServerMax,
        ...(lockedExact ? { max_marks_exact: lockedExact } : {}),
        letter_grade: await resolveUpsertLetterGrade(
          tx,
          dto,
          lockedExact,
          organizationId,
        ),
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
      // FR-016 (ADR-006): the row carries the school leaf of its owning class,
      // so every later read/write can predicate tenant AND school.
      organization_id: organizationId,
      student_id: dto.student_id,
      subject_id: dto.subject_id,
      assessment_id: dto.assessment_id,
      class_section_id: dto.class_id,
      term_id: dto.term_id,
      marks_obtained: dto.marks_obtained,
      max_marks: lockedServerMax,
      ...(lockedExact ? { max_marks_exact: lockedExact } : {}),
      letter_grade: await resolveUpsertLetterGrade(
        tx,
        dto,
        lockedExact,
        organizationId,
      ),
      points: dto.points,
      remarks: dto.remarks,
      entered_by: userId,
      entered_at: new Date(),
    },
  });
  return { grade, action: 'CREATE' as const };
}
