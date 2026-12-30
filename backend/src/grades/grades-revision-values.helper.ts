import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeRevisionDto } from './dto/grade-revision.dto';
import type { RevisionGrade } from './grades-revision-target.helper';
import { assertGradeMarksWithinAssessmentMax } from './grades-marks-guard.helper';
import { calculateLetterGrade, loadGradeRanges } from './grades-scale.helper';

export interface CorrectionValues {
  marks_obtained: number;
  max_marks: number;
  letter_grade: string | null;
  remarks: string | null;
}

/**
 * Full post-correction values for a CORRECT revision. Mirrors the update path
 * (buildGradeUpdateData): marks are bounded by the assessment's server max, the
 * divisor is persisted from the server, and the letter is recomputed only when
 * marks change and no letter is supplied. Unchanged fields keep their prior value.
 */
export async function computeCorrectionValues(
  prisma: PrismaService,
  tenantId: string,
  grade: RevisionGrade,
  dto: CreateGradeRevisionDto,
): Promise<CorrectionValues> {
  if (
    dto.marks_obtained === undefined &&
    dto.letter_grade === undefined &&
    dto.remarks === undefined
  ) {
    throw new BadRequestException(
      'A correction must change marks, letter grade or remarks',
    );
  }
  const marks = dto.marks_obtained ?? Number(grade.marks_obtained);
  const assessmentMax = await assertGradeMarksWithinAssessmentMax(
    prisma,
    grade.assessment_id,
    tenantId,
    marks,
  );
  const maxMarks = assessmentMax ?? grade.max_marks;
  let letter = dto.letter_grade ?? grade.letter_grade;
  if (dto.letter_grade === undefined && dto.marks_obtained !== undefined) {
    const ranges = await loadGradeRanges(
      prisma,
      tenantId,
      grade.organizationId,
    );
    const percentage = maxMarks > 0 ? (marks / maxMarks) * 100 : 0;
    letter = calculateLetterGrade(percentage, ranges);
  }
  return {
    marks_obtained: marks,
    max_marks: maxMarks,
    letter_grade: letter,
    remarks: dto.remarks ?? grade.remarks,
  };
}
