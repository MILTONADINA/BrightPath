import { formatDbDate } from '@/lib/db-calendar-date';
import type { Assessment } from '@/lib/api/grades';

type JsonDecimal = number | string;
type UnknownRecord = Record<string, unknown>;

interface CanonicalStudent {
  admission_number?: string | null;
  first_name?: string | null;
  last_name?: string | null;
}

interface CanonicalGradeRow extends UnknownRecord {
  marks_obtained: JsonDecimal;
  max_marks: JsonDecimal;
  percentage?: JsonDecimal | null;
  letter_grade?: string | null;
  remarks?: string | null;
  entered_at?: string | null;
  students?: CanonicalStudent | null;
  subjects?: { name?: string | null; code?: string | null } | null;
  assessments?: Assessment | null;
}

function fail(index: number, detail: string): never {
  throw new Error(`Invalid grade export row ${index + 1}: ${detail}`);
}

function record(value: unknown, index: number): CanonicalGradeRow {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(index, 'expected an object');
  return value as CanonicalGradeRow;
}

function finite(value: unknown, index: number, field: string): number {
  if ((typeof value !== 'number' && typeof value !== 'string') || value === '') {
    return fail(index, `${field} is missing`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fail(index, `${field} is not numeric`);
  return parsed;
}

function positive(value: unknown, index: number, field: string): number {
  const parsed = finite(value, index, field);
  if (parsed <= 0) return fail(index, `${field} must be greater than zero`);
  return parsed;
}

function student(row: CanonicalGradeRow, index: number): CanonicalStudent {
  if (!row.students || typeof row.students !== 'object') return fail(index, 'students relation is missing');
  return row.students;
}

function studentName(value: CanonicalStudent): string {
  return [value.first_name, value.last_name].filter(Boolean).join(' ') || 'N/A';
}

function percentage(score: number, maxMarks: number): string {
  return ((score / maxMarks) * 100).toFixed(2);
}

function assessmentSubject(value: Assessment): { name: string; code: string } {
  if (value.subjects) {
    return { name: value.subjects.name ?? 'N/A', code: value.subjects.code ?? 'N/A' };
  }
  const course = value.courses;
  return {
    name: course?.name ?? course?.course_name ?? 'N/A',
    code: course?.code ?? course?.course_code ?? 'N/A',
  };
}

export function mapAssessmentGradeExportRows(rows: unknown[], assessment: Assessment) {
  positive(assessment.max_marks, 0, 'assessment.max_marks');
  return rows.map((value, index) => {
    const row = record(value, index);
    const learner = student(row, index);
    const score = finite(row.marks_obtained, index, 'marks_obtained');
    const maxMarks = positive(row.max_marks, index, 'max_marks');
    return {
      'No.': index + 1,
      'Admission Number': learner.admission_number || 'N/A',
      'Student Name': studentName(learner),
      Score: score,
      'Total Marks': maxMarks,
      Percentage: percentage(score, maxMarks),
      Grade: row.letter_grade || '',
      Remarks: row.remarks || '',
    };
  });
}

export function mapStudentGradeExportRows(rows: unknown[]) {
  return rows.map((value, index) => {
    const row = record(value, index);
    if (!row.subjects?.name) fail(index, 'subjects relation is missing');
    if (!row.assessments?.name || !row.assessments.type) fail(index, 'assessments relation is missing');
    const score = finite(row.marks_obtained, index, 'marks_obtained');
    const maxMarks = positive(row.max_marks, index, 'max_marks');
    return {
      Course: row.subjects.name,
      'Course Code': row.subjects.code || 'N/A',
      Assessment: row.assessments.name,
      Type: row.assessments.type,
      Score: score,
      'Total Marks': maxMarks,
      Percentage: percentage(score, maxMarks),
      Grade: row.letter_grade || '',
      Remarks: row.remarks || '',
      Term: row.assessments.terms?.name || 'N/A',
      Date: row.assessments.date
        ? formatDbDate(row.assessments.date, 'yyyy-MM-dd')
        : 'N/A',
    };
  });
}

export function mapGradeExportRows(rows: unknown[]) {
  return rows.map((value, index) => {
    const row = record(value, index);
    const learner = student(row, index);
    if (!row.assessments?.name || !row.assessments.type) fail(index, 'assessments relation is missing');
    const score = finite(row.marks_obtained, index, 'marks_obtained');
    const maxMarks = positive(row.max_marks, index, 'max_marks');
    const subject = assessmentSubject(row.assessments);
    return {
      'No.': index + 1,
      'Admission Number': learner.admission_number || 'N/A',
      'Student Name': studentName(learner),
      Course: subject.name,
      'Course Code': subject.code,
      Assessment: row.assessments.name,
      'Assessment Type': row.assessments.type,
      Score: score,
      'Total Marks': maxMarks,
      Percentage: percentage(score, maxMarks),
      Grade: row.letter_grade || '',
      Remarks: row.remarks || '',
      Term: row.assessments.terms?.name || 'N/A',
      'Submitted Date': row.entered_at ? formatDbDate(row.entered_at, 'yyyy-MM-dd') : 'N/A',
    };
  });
}
