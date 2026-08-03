// Pure helpers for generate-student-report. Extracted so the schema-correct
// role resolution and student-name projection are unit-testable without the
// network/serve() shell.
import { isReportPrivileged } from "../generate-pdf-report/report-projection.ts";

export interface UserRoleRow {
  role: string | null | undefined;
}

// Roles live in the canonical `user_roles` table (the `profiles` table has NO
// `role` column). Pick the caller's most privileged role so the downstream
// isReportPrivileged() gate reflects their highest authority; fall back to the
// first held role, then null (fail-closed).
export function selectCallerRole(
  callerRoles: UserRoleRow[] | null | undefined,
): string | null {
  const rows = callerRoles ?? [];
  const privileged = rows.find((r) => isReportPrivileged(r.role));
  if (privileged?.role) return privileged.role;
  return rows[0]?.role ?? null;
}

export interface StudentNameSource {
  first_name?: string | null;
  last_name?: string | null;
  profile?: { full_name?: string | null } | null;
}

// Name lives on the students row itself (first_name/last_name). The embedded
// `profiles` row only carries full_name/email (no first_name/last_name columns
// — embedding them PostgREST-42703'd and 404'd the whole report). Build from
// the student columns and fall back to the profile's full_name.
export function buildStudentName(student: StudentNameSource): string {
  const fromStudent = `${student.first_name || ""} ${student.last_name || ""}`
    .trim();
  return fromStudent || student.profile?.full_name || "";
}

export interface GradeRemarkSource {
  remarks?: string | null;
  entered_at?: string | null;
  subject?: { name?: string | null } | null;
  assessment?: { name?: string | null } | null;
}

export interface StudentRemark {
  subject: string;
  assessment: string;
  remark: string;
  date: string | null;
}

export interface AcademicGradeSource {
  marks_obtained?: string | number | null;
  percentage?: string | number | null;
  max_marks?: string | number | null;
  subject?: { name?: string | null } | null;
}

export interface AcademicAverageSummary {
  overallAverage: number;
  subjects: Array<{
    subject: string;
    average: number;
    gradeCount: number;
  }>;
}

export function calculateAcademicAverages(
  grades: AcademicGradeSource[] | null | undefined,
): AcademicAverageSummary {
  const subjectScores = new Map<string, number[]>();
  const allScores: number[] = [];

  const finiteNumber = (value: string | number | null | undefined) => {
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  for (const grade of grades ?? []) {
    const storedPercentage = finiteNumber(grade.percentage);
    const marks = finiteNumber(grade.marks_obtained);
    const maxMarks = finiteNumber(grade.max_marks);
    const score = storedPercentage ??
      (marks !== null && maxMarks !== null && maxMarks > 0
        ? (marks / maxMarks) * 100
        : null);
    if (score === null) continue;

    const subject = grade.subject?.name || "Unknown";
    const scores = subjectScores.get(subject) ?? [];
    scores.push(score);
    subjectScores.set(subject, scores);
    allScores.push(score);
  }

  const average = (scores: number[]) =>
    scores.length === 0
      ? 0
      : scores.reduce((sum, score) => sum + score, 0) / scores.length;

  return {
    overallAverage: average(allScores),
    subjects: [...subjectScores.entries()].map(([subject, scores]) => ({
      subject,
      average: average(scores),
      gradeCount: scores.length,
    })),
  };
}

// There is NO `student_remarks` table — the old query PGRST205-failed silently
// and left the report's remarks permanently empty. Teacher remarks actually
// live on the `grades.remarks` column (already fetched with the grades). Project
// the grades that carry a non-empty remark into the report's remarks list — most
// recent first (by entered_at), capped at `limit`.
export function buildRemarks(
  grades: GradeRemarkSource[] | null | undefined,
  limit = 5,
): StudentRemark[] {
  return (grades ?? [])
    .filter((g) => typeof g.remarks === "string" && g.remarks.trim() !== "")
    .sort((a, b) => (b.entered_at ?? "").localeCompare(a.entered_at ?? ""))
    .slice(0, limit)
    .map((g) => ({
      subject: g.subject?.name ?? "Unknown",
      assessment: g.assessment?.name ?? "",
      remark: (g.remarks ?? "").trim(),
      date: g.entered_at ?? null,
    }));
}
