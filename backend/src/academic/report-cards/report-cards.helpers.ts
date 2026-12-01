import { Prisma } from '@prisma/client';
import { ReportCardData } from './report-cards-pdf.service';
import {
  assertWeightsComplete,
  type AssessmentWithoutWeight,
} from '../../grades/grades-average.helper';

type DecimalInput = Prisma.Decimal | number | string | null | undefined;

export type StudentRecord = {
  first_name: string;
  last_name: string;
  admission_number: string;
  /** The learner's school (ADR-006): selects the grade scale the card uses. */
  organization_id?: string | null;
  student_enrollments?: { class_sections?: { name?: string } | null }[];
};

export type GradeRecord = {
  student_id: string;
  subject_id?: string | null;
  marks_obtained: unknown;
  percentage: DecimalInput;
  letter_grade: string | null;
  remarks: string | null;
  subjects: { name?: string } | null;
  assessments?: {
    weight?: DecimalInput;
    id?: string | null;
    name?: string | null;
  } | null;
};

export type AttendanceRecord = { student_id: string; status: string };

export type TermRecord = {
  name: string;
  start_date: Date | string | null;
  end_date: Date | string | null;
  academic_years?: { name?: string } | null;
} | null;

/** Prisma `where` for the batched attendance fetch, scoped to a roster. */
export function attendanceWhere(
  studentIds: string[],
  tenantId: string,
  term: TermRecord,
) {
  return {
    student_id: { in: studentIds },
    tenant_id: tenantId,
    ...(term?.start_date || term?.end_date
      ? {
          attendance_records: {
            date: {
              ...(term.start_date ? { gte: new Date(term.start_date) } : {}),
              ...(term.end_date ? { lte: new Date(term.end_date) } : {}),
            },
          },
        }
      : {}),
  };
}

export function groupBy<T>(
  items: T[],
  key: (item: T) => string,
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const bucket = map.get(k);
    if (bucket) bucket.push(item);
    else map.set(k, [item]);
  }
  return map;
}

/** The printed score: two decimals, half-up. Letters are derived from this. */
function roundScore(value: Prisma.Decimal): number {
  return value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toNumber();
}

/** Build the PDF input from pre-fetched per-student data. Output shape is the
 *  same {@link ReportCardData} the single-card path always produced. */
export function buildCardData(
  student: StudentRecord,
  term: TermRecord,
  grades: GradeRecord[],
  attendanceEntries: AttendanceRecord[],
  letterGrade: (percentage: number) => string,
): ReportCardData {
  const currentClass =
    student.student_enrollments?.[0]?.class_sections?.name || 'N/A';
  const gradesBySubject = groupBy(
    grades,
    (grade) => grade.subject_id ?? grade.subjects?.name ?? 'Unknown',
  );
  const subjectGrades = [...gradesBySubject.values()].map((subjectResults) => {
    let weightedPercentage = new Prisma.Decimal(0);
    let totalWeight = new Prisma.Decimal(0);
    let weightedCount = 0;
    const unweighted: AssessmentWithoutWeight[] = [];
    for (const result of subjectResults) {
      // An ungraded result (null percentage) is not a 0: it is left out of the
      // average instead of counting as 0 with full weight (INV-TRUTH-034).
      if (result.percentage === null || result.percentage === undefined) {
        continue;
      }
      const percentage = new Prisma.Decimal(result.percentage);
      // All-null weights are one equal-weight contribution each; a subject
      // that mixes weighted and unweighted assessments is refused below
      // (grades-3 / INV-TRUTH-040), never completed with an invented 1.
      // Emitting each assessment as a PDF row made subjects with more tests
      // count more heavily in the overall average (50×70 + 100×30 became 75).
      const stored = result.assessments?.weight;
      if (stored === null || stored === undefined) {
        const id = result.assessments?.id ?? null;
        if (id === null || !unweighted.some((u) => u.assessment_id === id)) {
          unweighted.push({
            assessment_id: id,
            name: result.assessments?.name ?? null,
          });
        }
      } else {
        weightedCount += 1;
      }
      const weight = new Prisma.Decimal(stored ?? 1);
      weightedPercentage = weightedPercentage.add(percentage.mul(weight));
      totalWeight = totalWeight.add(weight);
    }
    assertWeightsComplete(weightedCount, unweighted);
    // Percentage/weight columns arrive as Decimal strings. Decimal half-up
    // avoids displaying the exact 64.225 result as 64.22 due to binary floats.
    // The letter is derived from this rounded score so the card never prints a
    // score and a grade that disagree at a band boundary (INV-TRUTH-018).
    const score = totalWeight.gt(0)
      ? roundScore(weightedPercentage.div(totalWeight))
      : null;
    const remarks = subjectResults
      .map((result) => result.remarks)
      .filter((remark): remark is string => Boolean(remark))
      .join('; ');

    return {
      subject: subjectResults[0]?.subjects?.name || 'Unknown',
      score,
      // Stored letters describe individual assessment results. Recalculate the
      // collapsed subject row with the tenant scale used by this report.
      grade: score === null ? 'N/A' : letterGrade(score),
      remarks: remarks || undefined,
    };
  });
  const knownScores = subjectGrades.flatMap((grade) =>
    grade.score === null ? [] : [grade.score],
  );
  const overallTotal = knownScores.reduce(
    (sum, score) => sum.add(String(score)),
    new Prisma.Decimal(0),
  );
  const overallAverage =
    knownScores.length > 0
      ? roundScore(overallTotal.div(knownScores.length))
      : null;

  return {
    student: {
      name: `${student.first_name} ${student.last_name}`,
      admission_number: student.admission_number,
      class: currentClass,
    },
    term: term?.name || 'Term 1',
    academic_year:
      term?.academic_years?.name || new Date().getFullYear().toString(),
    grades: subjectGrades,
    overallGrade: overallAverage === null ? 'N/A' : letterGrade(overallAverage),
    attendance: {
      present: attendanceEntries.filter((a) => a.status === 'present').length,
      absent: attendanceEntries.filter((a) => a.status === 'absent').length,
      total: attendanceEntries.length,
    },
  };
}
