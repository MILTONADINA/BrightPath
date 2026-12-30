import { PrismaService } from '../prisma/prisma.service';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { assertGradeMarksWithinAssessmentMax } from './grades-marks-guard.helper';
import { calculateLetterGrade, loadGradeRanges } from './grades-scale.helper';

interface ExistingGrade {
  assessment_id: string;
  marks_obtained: unknown;
  max_marks: unknown;
  /** The row's school leaf: its own scale is the only one it is lettered by. */
  organization_id: string | null;
}

/**
 * Build the Prisma `data` payload for PATCH /grades/:id.
 *
 * - Bounds marks_obtained by the assessment max (throws GRADE_OUT_OF_RANGE).
 * - Persists the SERVER-authoritative divisor (percentage is DB-generated as
 *   marks/max*100), never a raw client max_marks.
 * - Recomputes letter_grade server-side whenever marks_obtained or max_marks
 *   change and the client did not supply its own letter_grade — mirroring the
 *   create path so the DB-generated percentage and stored letter_grade never
 *   drift apart (e.g. lowering 90→40 no longer leaves a stale 'A'). When neither
 *   marks nor max change and no letter_grade is sent, the column is left
 *   untouched (undefined) to avoid spurious writes.
 */
export async function buildGradeUpdateData(
  prisma: PrismaService,
  tenantId: string,
  grade: ExistingGrade,
  updateDto: UpdateGradeDto,
): Promise<Record<string, unknown>> {
  const effectiveMarks =
    updateDto.marks_obtained ?? Number(grade.marks_obtained);
  const assessmentMax = await assertGradeMarksWithinAssessmentMax(
    prisma,
    grade.assessment_id,
    tenantId,
    Number(effectiveMarks),
  );
  const effectiveMax =
    assessmentMax ?? updateDto.max_marks ?? Number(grade.max_marks);

  const marksChanged =
    updateDto.marks_obtained !== undefined || updateDto.max_marks !== undefined;
  let letterGrade = updateDto.letter_grade;
  if (letterGrade === undefined && marksChanged) {
    const ranges = await loadGradeRanges(
      prisma,
      tenantId,
      grade.organization_id,
    );
    const percentage =
      effectiveMax > 0 ? (Number(effectiveMarks) / effectiveMax) * 100 : 0;
    letterGrade = calculateLetterGrade(percentage, ranges);
  }

  return {
    marks_obtained: updateDto.marks_obtained,
    max_marks: effectiveMax,
    letter_grade: letterGrade,
    points: updateDto.points,
    remarks: updateDto.remarks,
    updated_at: new Date(),
  };
}
