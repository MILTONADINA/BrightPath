import { ReportCardData } from './report-cards-pdf.service';

export type StudentRecord = {
  first_name: string;
  last_name: string;
  admission_number: string;
  student_enrollments?: { class_sections?: { name?: string } | null }[];
};

export type GradeRecord = {
  student_id: string;
  marks_obtained: unknown;
  percentage: unknown;
  letter_grade: string | null;
  remarks: string | null;
  subjects: { name?: string } | null;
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

  return {
    student: {
      name: `${student.first_name} ${student.last_name}`,
      admission_number: student.admission_number,
      class: currentClass,
    },
    term: term?.name || 'Term 1',
    academic_year:
      term?.academic_years?.name || new Date().getFullYear().toString(),
    grades: grades.map((g) => ({
      subject: g.subjects?.name || 'Unknown',
      score: Number(g.marks_obtained),
      grade: g.letter_grade || letterGrade(Number(g.percentage || 0)),
      remarks: g.remarks || undefined,
    })),
    attendance: {
      present: attendanceEntries.filter((a) => a.status === 'present').length,
      absent: attendanceEntries.filter((a) => a.status === 'absent').length,
      total: attendanceEntries.length,
    },
  };
}
