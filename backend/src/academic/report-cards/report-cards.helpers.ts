import { Prisma } from '@prisma/client';
import { ReportCardData } from './report-cards-pdf.service';

type DecimalInput = Prisma.Decimal | number | string | null | undefined;

export type StudentRecord = {
  first_name: string;
  last_name: string;
  admission_number: string;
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
  assessments?: { weight?: DecimalInput } | null;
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
    for (const result of subjectResults) {
      const percentage = new Prisma.Decimal(result.percentage ?? 0);
      // A missing assessment weight means one equal-weight contribution.
      // Emitting each assessment as a PDF row made subjects with more tests
      // count more heavily in the overall average (50×70 + 100×30 became 75).
      const weight = new Prisma.Decimal(result.assessments?.weight ?? 1);
      weightedPercentage = weightedPercentage.add(percentage.mul(weight));
      totalWeight = totalWeight.add(weight);
    }
    const exactScore = totalWeight.gt(0)
      ? weightedPercentage.div(totalWeight)
      : new Prisma.Decimal(0);
    // Percentage/weight columns arrive as Decimal strings. Decimal half-up
    // avoids displaying the exact 64.225 result as 64.22 due to binary floats.
    const score = exactScore
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
      .toNumber();
    const remarks = subjectResults
      .map((result) => result.remarks)
      .filter((remark): remark is string => Boolean(remark))
      .join('; ');

    return {
      subject: subjectResults[0]?.subjects?.name || 'Unknown',
      score,
      // Stored letters describe individual assessment results. Recalculate the
      // collapsed subject row with the tenant scale used by this report.
      grade: letterGrade(exactScore.toNumber()),
      remarks: remarks || undefined,
    };
  });
  const overallTotal = subjectGrades.reduce(
    (sum, grade) => sum.add(String(grade.score)),
    new Prisma.Decimal(0),
  );
  const overallAverage =
    subjectGrades.length > 0
      ? overallTotal.div(subjectGrades.length).toNumber()
      : 0;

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
    overallGrade: letterGrade(overallAverage),
    attendance: {
      present: attendanceEntries.filter((a) => a.status === 'present').length,
      absent: attendanceEntries.filter((a) => a.status === 'absent').length,
      total: attendanceEntries.length,
    },
  };
}
