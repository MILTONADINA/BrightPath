/**
 * Narrow the untyped student grade-result rows to the fields the student
 * grades view renders. The original row is kept as `raw` so exports receive
 * exactly what the API returned.
 */
type Row = Record<string, unknown>;

export interface StudentGradeRow {
  raw: Row;
  id: string;
  marks_obtained?: number | string;
  max_marks?: number | string;
  letter_grade?: string;
  remarks?: string;
  subjects?: { name?: string };
  assessments?: { name?: string; type?: string; status?: string; terms?: { name?: string } };
}

const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const numOrStr = (value: unknown) =>
  typeof value === "number" || typeof value === "string" ? value : undefined;
const obj = (value: unknown): Row | undefined =>
  value && typeof value === "object" ? (value as Row) : undefined;

export function toStudentGradeRow(row: Row): StudentGradeRow {
  const subject = obj(row.subjects);
  const assessment = obj(row.assessments);
  const term = obj(assessment?.terms);
  return {
    raw: row,
    id: str(row.id) ?? "",
    marks_obtained: numOrStr(row.marks_obtained),
    max_marks: numOrStr(row.max_marks),
    letter_grade: str(row.letter_grade),
    remarks: str(row.remarks),
    subjects: subject ? { name: str(subject.name) } : undefined,
    assessments: assessment
      ? {
          name: str(assessment.name),
          type: str(assessment.type),
          status: str(assessment.status),
          terms: term ? { name: str(term.name) } : undefined,
        }
      : undefined,
  };
}
