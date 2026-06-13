import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesCrudService } from './grades-crud.service';
import { assessments as Assessment } from '@prisma/client';

interface ImportRow {
  student_id: string;
  score: number;
}

interface ImportContext {
  assessment: Assessment;
  tenantId: string;
  userId: string;
  gradeRanges: Awaited<ReturnType<GradesCrudService['loadGradeRanges']>>;
}

/**
 * R11-08: the bulk-import DTO carries a static @Min(0)/@Max(1000) on score, but
 * the real per-assessment ceiling (score <= assessment.max_marks) is data-driven
 * and can only be enforced in the service. Mirrors the single-create guard in
 * grades-crud.service.ts so the import path cannot persist a negative score or
 * one exceeding the assessment's max_marks. Throws a 400 the import loop records.
 */
export function assertScoreWithinBounds(score: number, maxMarks: number): void {
  if (score < 0 || score > maxMarks) {
    throw new DomainException(
      ErrorCode.GRADE_OUT_OF_RANGE,
      `Score ${score} must be between 0 and ${maxMarks}`,
    );
  }
}

/**
 * Validate (per-assessment ceiling) then upsert a single imported grade row.
 * Extracted to keep grades-assessments.service.ts within the god-file budget.
 */
export async function upsertImportedGrade(
  gradesCrud: GradesCrudService,
  row: ImportRow,
  ctx: ImportContext,
): Promise<void> {
  const { assessment, tenantId, userId, gradeRanges } = ctx;
  const maxMarks = Number(assessment.max_marks);
  assertScoreWithinBounds(row.score, maxMarks);
  await gradesCrud.upsert(
    {
      tenant_id: tenantId,
      student_id: row.student_id,
      subject_id: assessment.subject_id ?? '',
      assessment_id: assessment.id,
      class_id: assessment.class_section_id ?? '',
      term_id: assessment.term_id ?? '',
      marks_obtained: row.score,
      max_marks: maxMarks,
      letter_grade: gradesCrud.calculateLetterGrade(
        maxMarks > 0 ? (row.score / maxMarks) * 100 : 0,
        gradeRanges,
      ),
    },
    userId,
  );
}
