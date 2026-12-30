import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { sanitizeImportError } from '../common/errors/sanitize-import-error';
import { GradesCrudService } from './grades-crud.service';
import { assessments as Assessment } from '@prisma/client';

export interface ImportRow {
  student_id: string;
  score: number;
}

export interface ImportContext {
  assessment: Assessment;
  tenantId: string;
  userId: string;
  gradeRanges: Awaited<ReturnType<GradesCrudService['loadGradeRanges']>>;
  /**
   * HIGH (silent 0-row import): the caller's REAL roles. GradesCrudService.upsert
   * re-runs object-level authorization per row via scopeAndAuthorizeGradeWrites ->
   * GradesOwnershipService.assertCanImportMany. Omitting this made every row
   * authorize as `roles === undefined`, which is neither privileged() nor
   * isHodDeptBound(), so it fell through to
   * `class_subjects.findFirst({ teacher_id: userId })` and threw Forbidden for an
   * ADMIN / principal / exam_officer / owner / HOD caller — the import loop
   * swallowed all N throws and returned 201 { success: true, imported_count: 0 }.
   * ALWAYS populate this from the importGrades caller's roles.
   */
  roles?: string[];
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
  const { assessment, tenantId, userId, gradeRanges, roles } = ctx;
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
    roles,
  );
}

/**
 * Shape of the /grades/assessments/:id/import response.
 */
export interface ImportResult {
  success: boolean;
  imported_count: number;
  error_count: number;
  errors: Array<{ row: number; message: string }>;
}

const importLogger = new Logger('GradesAssessmentImport');

/**
 * Import an assessment's grade rows. Each row is lettered by the assessment's
 * OWN school's scale (ADR-006, CTO-GRADE-SCALE-SCOPE-001), never a sibling's.
 */
export async function importAssessmentGrades(
  gradesCrud: GradesCrudService,
  rows: ImportRow[],
  ctx: Omit<ImportContext, 'gradeRanges'>,
): Promise<ImportResult> {
  const gradeRanges = await gradesCrud.loadGradeRanges(
    ctx.tenantId,
    ctx.assessment.organization_id,
  );
  return importAssessmentGradeRows(gradesCrud, rows, { ...ctx, gradeRanges });
}

/**
 * Import every row without leaking database/provider text through the 201 body.
 * Kept here with the row validator/upsert helper so the service only owns
 * orchestration and stays below its enforced 200-line cap.
 */
export async function importAssessmentGradeRows(
  gradesCrud: GradesCrudService,
  rows: ImportRow[],
  ctx: ImportContext,
): Promise<ImportResult> {
  let imported = 0;
  const errors: Array<{ row: number; message: string }> = [];

  for (const row of rows) {
    try {
      await upsertImportedGrade(gradesCrud, row, ctx);
      imported++;
    } catch (error: unknown) {
      const rowNumber = imported + errors.length + 1;
      errors.push({
        row: rowNumber,
        message: sanitizeImportError(importLogger, error, rowNumber),
      });
    }
  }
  return buildImportResult(imported, errors, rows.length);
}

/**
 * HIGH (silent failure): the import endpoint used to hard-code `success: true`,
 * so an import in which EVERY row threw still answered 201 { success: true,
 * imported_count: 0 } and the admin saw "import succeeded" over an empty
 * gradebook. Success is now exactly "no row failed"; a submitted-but-nothing-
 * persisted import is never reported as a success.
 */
export function buildImportResult(
  imported: number,
  errors: Array<{ row: number; message: string }>,
  submitted: number,
): ImportResult {
  return {
    success: errors.length === 0 && !(submitted > 0 && imported === 0),
    imported_count: imported,
    error_count: errors.length,
    errors,
  };
}
